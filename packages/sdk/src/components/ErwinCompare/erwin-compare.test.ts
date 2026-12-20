import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { exportSQL, importErwinXml } from "@drawdb/core";
import type { DatabaseType } from "@drawdb/core";
import {
  compareErwinAndDatabase,
  ErwinCompareError,
} from "./erwin-compare.ts";

const here = dirname(fileURLToPath(import.meta.url));
const baseline = readFileSync(join(here, "../../../../../fixtures/erwin/erwin7-baseline.xml"), "utf8");

function errorCode(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    assert.ok(error instanceof ErwinCompareError);
    return error.code;
  }
  assert.fail("expected an ErwinCompareError");
}

describe("the erwin-to-database comparison input", () => {
  it("compares an erwin file with exported DDL without a phantom foreign-key drift", () => {
    const ddl = exportSQL({ ...importErwinXml(baseline).diagram, database: "postgres" });
    const result = compareErwinAndDatabase({ xml: baseline, databaseText: ddl, mode: "ddl", dialect: "postgres" });
    assert.equal(result.comparison.matchedTables, 2);
    assert.deepEqual(result.report.entities, 2);
    assert.deepEqual(result.comparison.drifts, []);
    assert.equal(result.comparison.summary.clean, true);
    assert.match(result.formatted, /no drift/);
  });

  it("imports its own exported DDL without drift in every supported dialect", () => {
    const dialects: DatabaseType[] = [
      "postgres", "mysql", "mariadb", "mssql", "sqlite", "oraclesql", "generic",
    ];
    for (const dialect of dialects) {
      const diagram = { ...importErwinXml(baseline).diagram, database: dialect };
      const result = compareErwinAndDatabase({
        xml: baseline,
        databaseText: exportSQL(diagram),
        mode: "ddl",
        dialect,
      });
      assert.deepEqual(
        result.comparison.drifts.map((drift) => `${dialect}:${drift.table}.${drift.column ?? ""}:${drift.kind}`),
        [],
        dialect,
      );
      assert.equal(result.comparison.summary.clean, true, dialect);
      assert.match(result.formatted, /no drift/, dialect);
    }
  });

  it("reports a physical length drift against DDL", () => {
    const ddl = exportSQL({ ...importErwinXml(baseline).diagram, database: "postgres" }).replace("VARCHAR(160)", "VARCHAR(120)");
    const result = compareErwinAndDatabase({ xml: baseline, databaseText: ddl, mode: "ddl", dialect: "postgres" });
    assert.equal(result.comparison.summary.clean, false);
    assert.ok(result.comparison.drifts.some((drift) => drift.kind === "column.length_mismatch" && drift.table === "customers" && drift.column === "email_address"));
    assert.match(result.formatted, /## customers[\s\S]*email_address/);
  });

  it("compares a DBX describe-table snapshot for the named table", () => {
    const description = [
      "| COLUMN | TYPE | NULLABLE | DEFAULT | COMMENT |",
      "| --- | --- | --- | --- | --- |",
      "| customer_id (PK) | INT | N | | Surrogate key |",
      "| email_address | VARCHAR(160) | N | | |",
    ].join("\n");
    const result = compareErwinAndDatabase({ xml: baseline, databaseText: description, mode: "describe", tableName: "customers", dialect: "mssql" });
    assert.equal(result.comparison.database.tables, 1);
    assert.equal(result.comparison.database.source, "database description");
    assert.deepEqual(result.comparison.modelOnlyTables, ["sales_orders"]);
    assert.deepEqual(result.comparison.drifts.map((drift) => [drift.kind, drift.table]), [
      ["table.missing_in_database", "sales_orders"],
    ]);
  });

  it("explains missing, malformed, or table-less inputs with stable codes", () => {
    assert.equal(errorCode(() => compareErwinAndDatabase({ xml: "", databaseText: "x", mode: "ddl" })), "empty");
    assert.equal(errorCode(() => compareErwinAndDatabase({ xml: baseline, databaseText: " ", mode: "ddl" })), "empty");
    assert.equal(errorCode(() => compareErwinAndDatabase({ xml: "<not-erwin>", databaseText: "CREATE TABLE t (id INT);", mode: "ddl" })), "model");
    assert.equal(errorCode(() => compareErwinAndDatabase({ xml: baseline, databaseText: "not a description", mode: "describe", tableName: "customers" })), "database");
    assert.equal(errorCode(() => compareErwinAndDatabase({ xml: baseline, databaseText: "| COLUMN | TYPE |\n|---|---|\n| id | INT |", mode: "describe", tableName: " " })), "table_required");
    assert.equal(errorCode(() => compareErwinAndDatabase({ xml: baseline, databaseText: "SELECT 1;", mode: "ddl" })), "database");
  });
});
