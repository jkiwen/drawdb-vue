import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canonicalType, compareSchemaSnapshots, formatSchemaComparison } from "./compare.ts";
import type { SchemaSnapshot } from "./schema.ts";

function snapshot(source: string, tables: SchemaSnapshot["tables"]): SchemaSnapshot {
  return { source, dialect: "oraclesql", tables };
}

const MODEL = snapshot("model", [
  {
    name: "ORDERS",
    logicalName: "订单",
    columns: [
      { name: "ORDER_ID", type: "NUMBER", precision: 10, nullable: false },
      { name: "AMOUNT", type: "NUMBER", precision: 12, scale: 2, nullable: true },
      { name: "NOTE", type: "VARCHAR2", length: 200, nullable: true },
    ],
    primaryKey: { name: "PK_ORDERS", columns: ["ORDER_ID"] },
    foreignKeys: [{ name: "FK_ORDERS_CUSTOMER", columns: ["CUSTOMER_ID"], referencedTable: "CUSTOMERS", referencedColumns: ["ID"] }],
  },
  { name: "CUSTOMERS", columns: [{ name: "ID", type: "NUMBER", precision: 10, nullable: false }], primaryKey: { columns: ["ID"] } },
]);

function databaseLikeModel(): SchemaSnapshot {
  return snapshot("database", [
    {
      name: "ORDERS",
      columns: [
        { name: "ORDER_ID", type: "NUMBER", precision: 10, nullable: false },
        { name: "AMOUNT", type: "NUMBER", precision: 12, scale: 2, nullable: true },
        { name: "NOTE", type: "VARCHAR2", length: 200, nullable: true },
      ],
      primaryKey: { columns: ["ORDER_ID"] },
      foreignKeys: [{ columns: ["CUSTOMER_ID"], referencedTable: "CUSTOMERS", referencedColumns: ["ID"] }],
    },
    { name: "CUSTOMERS", columns: [{ name: "ID", type: "NUMBER", precision: 10, nullable: false }], primaryKey: { columns: ["ID"] } },
  ]);
}

describe("compareSchemaSnapshots", () => {
  it("is clean when the two sides agree", () => {
    const comparison = compareSchemaSnapshots(MODEL, databaseLikeModel());
    assert.equal(comparison.summary.clean, true);
    assert.equal(comparison.matchedTables, 2);
    assert.equal(comparison.drifts.length, 0);
  });

  it("reports a table the database does not have and one only the database has", () => {
    const database = snapshot("database", [{ name: "AUDIT_LOG", columns: [{ name: "ID", type: "NUMBER" }] }]);
    const comparison = compareSchemaSnapshots(MODEL, database);
    assert.deepEqual(comparison.modelOnlyTables, ["ORDERS", "CUSTOMERS"]);
    assert.deepEqual(comparison.databaseOnlyTables, ["AUDIT_LOG"]);
    assert.equal(comparison.summary.errors, 2);
    assert.equal(comparison.summary.infos, 1);
    assert.deepEqual(
      comparison.drifts.map((drift) => drift.kind),
      ["table.missing_in_database", "table.missing_in_database", "table.missing_in_model"],
    );
  });

  it("reports a column on each side that the other lacks", () => {
    const database = databaseLikeModel();
    const orders = database.tables[0]!;
    orders.columns = orders.columns.filter((column) => column.name !== "NOTE");
    orders.columns.push({ name: "EXTRA", type: "VARCHAR2", length: 10 });
    const comparison = compareSchemaSnapshots(MODEL, database);
    const kinds = comparison.drifts.map((drift) => `${drift.kind}:${drift.column}`);
    assert.deepEqual(kinds, ["column.missing_in_database:NOTE", "column.missing_in_model:EXTRA"]);
    assert.equal(comparison.drifts[0]!.severity, "error");
    assert.equal(comparison.drifts[1]!.severity, "warning");
  });

  it("treats a missing scale as zero and a different base type as an error", () => {
    const database = databaseLikeModel();
    const orders = database.tables[0]!;
    orders.columns[0] = { ...orders.columns[0]!, scale: 0 };
    const same = compareSchemaSnapshots(MODEL, database);
    assert.equal(same.drifts.filter((drift) => drift.kind === "column.scale_mismatch").length, 0);

    orders.columns[0] = { name: "ORDER_ID", type: "VARCHAR2", length: 10, nullable: false };
    const different = compareSchemaSnapshots(MODEL, database);
    const typeDrift = different.drifts.find((drift) => drift.kind === "column.type_mismatch");
    assert.equal(typeDrift?.column, "ORDER_ID");
    assert.equal(typeDrift?.severity, "error");
    assert.equal(typeDrift?.expected, "NUMBER(10) NOT NULL");
    assert.equal(typeDrift?.actual, "VARCHAR2(10) NOT NULL");
  });

  it("reports a length and a nullability difference as warnings", () => {
    const database = databaseLikeModel();
    const orders = database.tables[0]!;
    orders.columns[1] = { ...orders.columns[1]!, scale: 4 };
    orders.columns[2] = { ...orders.columns[2]!, length: 100, nullable: false };
    const comparison = compareSchemaSnapshots(MODEL, database);
    const byKind = new Map(comparison.drifts.map((drift) => [drift.kind, drift]));
    assert.equal(byKind.get("column.scale_mismatch")?.severity, "warning");
    assert.equal(byKind.get("column.length_mismatch")?.severity, "warning");
    assert.equal(byKind.get("column.nullability_mismatch")?.severity, "warning");
  });

  it("does not compare a property a side did not state", () => {
    const model = snapshot("model", [{ name: "T", columns: [{ name: "C", type: "VARCHAR2", length: 10 }] }]);
    const database = snapshot("database", [{ name: "T", columns: [{ name: "C", type: "VARCHAR2", length: 10, nullable: true }] }]);
    assert.equal(compareSchemaSnapshots(model, database).drifts.length, 0);
  });

  it("applies type aliases the project declares", () => {
    const model = snapshot("model", [{ name: "T", columns: [{ name: "C", type: "INTEGER" }] }]);
    const database = snapshot("database", [{ name: "T", columns: [{ name: "C", type: "NUMBER", precision: 10 }] }]);
    assert.equal(compareSchemaSnapshots(model, database).drifts[0]?.kind, "column.type_mismatch");
    assert.equal(compareSchemaSnapshots(model, database, { typeAliases: { INTEGER: "NUMBER" } }).drifts.length, 0);
    assert.equal(canonicalType(" number ( 10 ) "), "NUMBER ( 10 )");
  });

  it("folds case by default and honors caseSensitive", () => {
    const model = snapshot("model", [{ name: "orders", columns: [{ name: "id", type: "NUMBER" }] }]);
    const database = snapshot("database", [{ name: "ORDERS", columns: [{ name: "ID", type: "NUMBER" }] }]);
    assert.equal(compareSchemaSnapshots(model, database).matchedTables, 1);
    const strict = compareSchemaSnapshots(model, database, { caseSensitive: true });
    assert.equal(strict.matchedTables, 0);
    assert.equal(strict.drifts.length, 2);
  });

  it("ignores the tables a pattern names, on both sides", () => {
    const model = snapshot("model", [{ name: "T", columns: [] }, { name: "BIN$x", columns: [] }]);
    const database = snapshot("database", [{ name: "T", columns: [] }, { name: "BIN$y", columns: [] }]);
    const comparison = compareSchemaSnapshots(model, database, { ignoreTablePatterns: ["^BIN\\$"] });
    assert.equal(comparison.drifts.length, 0);
    assert.equal(comparison.model.tables, 2);
  });

  it("reports primary and foreign key drift, and can skip keys entirely", () => {
    const database = databaseLikeModel();
    const orders = database.tables[0]!;
    delete orders.primaryKey;
    delete orders.foreignKeys;
    const comparison = compareSchemaSnapshots(MODEL, database);
    assert.deepEqual(
      comparison.drifts.map((drift) => drift.kind),
      ["primary_key.missing", "foreign_key.missing"],
    );
    assert.equal(comparison.drifts[0]!.detail.includes("model declares a primary key"), true);

    const withoutKeys = compareSchemaSnapshots(MODEL, database, { checkKeys: false });
    assert.equal(withoutKeys.drifts.length, 0);
  });

  it("compares a composite primary key by its columns", () => {
    const model = snapshot("model", [
      { name: "LINES", columns: [{ name: "A", type: "NUMBER" }, { name: "B", type: "NUMBER" }], primaryKey: { columns: ["A", "B"] } },
    ]);
    const database = snapshot("database", [
      { name: "LINES", columns: [{ name: "A", type: "NUMBER" }, { name: "B", type: "NUMBER" }], primaryKey: { columns: ["B", "A"] } },
    ]);
    const comparison = compareSchemaSnapshots(model, database);
    assert.equal(comparison.drifts[0]?.kind, "primary_key.mismatch");
    assert.equal(comparison.drifts[0]?.expected, "A,B");
    assert.equal(comparison.drifts[0]?.actual, "B,A");
  });
});

describe("formatSchemaComparison", () => {
  it("names the sources, the counts and each drift with both values", () => {
    const database = databaseLikeModel();
    database.tables[0]!.columns[0] = { name: "ORDER_ID", type: "VARCHAR2", length: 8, nullable: false };
    const text = formatSchemaComparison(compareSchemaSnapshots(MODEL, database));
    assert.match(text, /model: {4}model \(2 tables\)/);
    assert.match(text, /database: database \(2 tables\)/);
    assert.match(text, /matched: {2}2 tables, 1 differences \(1 errors, 0 warnings, 0 infos\)/);
    assert.match(text, /## ORDERS/);
    assert.match(text, /column\.type_mismatch — ORDER_ID/);
    assert.match(text, /model: {4}NUMBER\(10\) NOT NULL/);
    assert.match(text, /database: VARCHAR2\(8\) NOT NULL/);
  });

  it("says so when nothing drifted", () => {
    const text = formatSchemaComparison(compareSchemaSnapshots(MODEL, databaseLikeModel()));
    assert.match(text, /no drift/);
  });
});
