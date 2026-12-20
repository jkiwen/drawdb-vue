import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Diagram } from "../models/diagram.ts";
import type { Table } from "../models/table.ts";
import type { ErwinDocument } from "./erwin-model.ts";
import { readErwinDocument } from "./erwin-model.ts";
import {
  mergeSnapshots,
  parseTypeSpec,
  snapshotFromColumnRows,
  snapshotFromDescribeText,
  snapshotOfDiagram,
  snapshotOfErwinDocument,
} from "./schema.ts";

function typeOf(raw: string): Record<string, unknown> {
  const spec = parseTypeSpec(raw);
  const out: Record<string, unknown> = { type: spec.type };
  if (spec.length !== undefined) out.length = spec.length;
  if (spec.precision !== undefined) out.precision = spec.precision;
  if (spec.scale !== undefined) out.scale = spec.scale;
  return out;
}

describe("parseTypeSpec", () => {
  it("drops the byte/char length semantics Oracle adds", () => {
    assert.deepEqual(typeOf("VARCHAR2(3 BYTE)"), { type: "VARCHAR2", length: 3 });
    assert.deepEqual(typeOf("CHAR(1 CHAR)"), { type: "CHAR", length: 1 });
  });

  it("reads a numeric precision and scale, and uppercases a lower-case type", () => {
    assert.deepEqual(typeOf("NUMBER(10,2)"), { type: "NUMBER", precision: 10, scale: 2 });
    assert.deepEqual(typeOf("varchar(32)"), { type: "VARCHAR", length: 32 });
    assert.deepEqual(typeOf("DATE"), { type: "DATE" });
    assert.deepEqual(typeOf("INT UNSIGNED"), { type: "INT" });
  });
});

function documentOf(): ErwinDocument {
  return {
    version: "7.3.1822",
    entities: [
      {
        id: "E1",
        name: "订单",
        physicalName: "ORDERS",
        comment: "the orders",
        attributes: [
          { id: "A1", name: "订单号", physicalName: "ORDER_ID", physicalType: { name: "NUMBER", precision: 10 }, notNull: true },
          { id: "A2", name: "金额", physicalName: "AMOUNT", physicalType: { name: "NUMBER", precision: 12, scale: 2 } },
          { id: "A3", name: "备注", physicalName: "NOTE", physicalType: { name: "VARCHAR2", length: 200 } },
        ],
      },
      {
        id: "E2",
        name: "订单行",
        physicalName: "ORDER_LINES",
        attributes: [
          { id: "B1", name: "行号", physicalName: "LINE_NO", physicalType: { name: "NUMBER", precision: 10 }, notNull: true },
          { id: "B2", name: "订单号", physicalName: "ORDER_ID", physicalType: { name: "NUMBER", precision: 10 }, notNull: true },
        ],
      },
    ],
    domains: [],
    keyGroups: [
      { id: "K1", name: "PK_ORDERS", kind: "primary", type: "PK", constraintName: "PK_ORDERS", members: [{ attributeId: "A1" }] },
      { id: "K2", name: "UK_ORDERS", kind: "unique", type: "AK", members: [{ attributeId: "A2" }, { attributeId: "A3" }] },
      { id: "K3", name: "PK_ORDER_LINES", kind: "primary", type: "PK", members: [{ attributeId: "B1" }, { attributeId: "B2" }] },
      { id: "K4", name: "FK_ORDER_LINES", kind: "foreign", type: "FK", members: [{ attributeId: "B2" }] },
    ],
    relationships: [
      { id: "R1", name: "R/1", physicalName: "ORDER_LINES_FK", parentEntityId: "E1", childEntityId: "E2", keyGroupId: "K4" },
    ],
    skipped: [],
  };
}

describe("snapshotOfErwinDocument", () => {
  it("projects entities, columns and keys onto one table shape", () => {
    const snapshot = snapshotOfErwinDocument(documentOf(), { source: "test.xml", dialect: "oraclesql" });
    assert.equal(snapshot.source, "test.xml");
    assert.deepEqual(snapshot.tables.map((table) => table.name), ["ORDERS", "ORDER_LINES"]);

    const orders = snapshot.tables[0]!;
    assert.equal(orders.logicalName, "订单");
    assert.equal(orders.comment, "the orders");
    assert.deepEqual(orders.columns[0], {
      name: "ORDER_ID",
      type: "NUMBER",
      precision: 10,
      nullable: false,
      ordinal: 1,
    });
    assert.equal(orders.columns[2]!.length, 200);
    assert.equal(orders.columns[2]!.nullable, undefined);
    assert.deepEqual(orders.primaryKey, { name: "PK_ORDERS", columns: ["ORDER_ID"] });
    assert.deepEqual(orders.uniqueKeys, [{ name: "UK_ORDERS", columns: ["AMOUNT", "NOTE"] }]);
  });

  it("resolves a foreign key through its relationship and the parent primary key", () => {
    const snapshot = snapshotOfErwinDocument(documentOf());
    const lines = snapshot.tables[1]!;
    assert.deepEqual(lines.primaryKey, { name: "PK_ORDER_LINES", columns: ["LINE_NO", "ORDER_ID"] });
    assert.deepEqual(lines.foreignKeys, [
      { name: "ORDER_LINES_FK", columns: ["ORDER_ID"], referencedTable: "ORDERS", referencedColumns: ["ORDER_ID"] },
    ]);
  });

  it("does not attach a key group to an entity that owns none of its members", () => {
    const document = documentOf();
    // A composite key spanning an attribute of each entity belongs to neither.
    document.keyGroups.push({
      id: "K9",
      name: "CROSS",
      kind: "primary",
      type: "PK",
      members: [{ attributeId: "A2" }, { attributeId: "B2" }],
    });
    const snapshot = snapshotOfErwinDocument(document);
    assert.deepEqual(snapshot.tables[0]!.primaryKey?.columns, ["ORDER_ID"]);
    assert.deepEqual(snapshot.tables[1]!.primaryKey?.columns, ["LINE_NO", "ORDER_ID"]);
  });
});

describe("snapshotFromColumnRows", () => {
  const rows = [
    { TABLE_NAME: "SYSSV_APR_SERVER", COLUMN_ID: 2, COLUMN_NAME: "OKTIME", DATA_TYPE: "VARCHAR2", DATA_LENGTH: 14, DATA_PRECISION: null, DATA_SCALE: null, NULLABLE: "Y" },
    { TABLE_NAME: "SYSSV_APR_SERVER", COLUMN_ID: 1, COLUMN_NAME: "SERVERNO", DATA_TYPE: "VARCHAR2", DATA_LENGTH: 3, DATA_PRECISION: null, DATA_SCALE: null, NULLABLE: "N", PK: "Y" },
    { TABLE_NAME: "SQLTEST", COLUMN_ID: 1, COLUMN_NAME: "ID", DATA_TYPE: "NUMBER", DATA_LENGTH: 22, DATA_PRECISION: null, DATA_SCALE: 0, NULLABLE: "N" },
  ];

  it("groups rows by table, orders them, and marks the primary key", () => {
    const snapshot = snapshotFromColumnRows(rows, { source: "DEVELOP", dialect: "oraclesql" });
    assert.deepEqual(snapshot.tables.map((table) => table.name), ["SQLTEST", "SYSSV_APR_SERVER"]);
    const server = snapshot.tables[1]!;
    assert.deepEqual(server.columns.map((column) => column.name), ["SERVERNO", "OKTIME"]);
    assert.equal(server.columns[0]!.type, "VARCHAR2");
    assert.equal(server.columns[0]!.length, 3);
    assert.equal(server.columns[0]!.nullable, false);
    assert.equal(server.columns[1]!.nullable, true);
    assert.deepEqual(server.primaryKey, { columns: ["SERVERNO"] });
  });

  it("accepts camelCase keys and ignores rows without a table", () => {
    const snapshot = snapshotFromColumnRows(
      [
        { tableName: "t", columnName: "c", dataType: "number", dataPrecision: 10, dataScale: 0, nullable: "no" },
        { columnName: "orphan", dataType: "INT" },
      ],
      { dialect: "oraclesql" },
    );
    assert.equal(snapshot.tables.length, 1);
    assert.deepEqual(snapshot.tables[0]!.columns[0], { name: "c", type: "NUMBER", precision: 10, scale: 0, nullable: false });
  });
});

describe("snapshotOfErwinDocument: a domain-typed attribute", () => {
  it("takes the physical type of its domain when it states none", () => {
    const document = readErwinDocument(
      `<ERwin FileVersion="7.3.1822"><Domain id="{D}" name="金额"><DomainProps><Name>金额</Name>` +
        `<Physical_Data_Type>NUMBER(14,2)</Physical_Data_Type></DomainProps></Domain>` +
        `<Entity id="{E}" name="订单"><EntityProps><Name>订单</Name><Physical_Name>S_ORDER</Physical_Name></EntityProps>` +
        `<Attribute id="{A}" name="金额"><AttributeProps><Name>金额</Name><Physical_Name>AMOUNT</Physical_Name>` +
        `<Parent_Domain_Ref>{D}</Parent_Domain_Ref></AttributeProps></Attribute></Entity></ERwin>`,
    );
    const snapshot = snapshotOfErwinDocument(document);
    assert.deepEqual(snapshot.tables[0]!.columns, [{ name: "AMOUNT", type: "NUMBER", precision: 14, scale: 2, ordinal: 1 }]);
  });
});

describe("snapshotOfErwinDocument: a key stated without an order-ref array", () => {
  it("takes the members in declaration order", () => {
    const document = readErwinDocument(
      `<ERwin FileVersion="7.3.1822"><Entity id="{E}" name="T">` +
        `<Attribute id="{A1}"><AttributeProps><Physical_Name>A1</Physical_Name><Physical_Data_Type>INTEGER</Physical_Data_Type></AttributeProps></Attribute>` +
        `<Attribute id="{A2}"><AttributeProps><Physical_Name>A2</Physical_Name><Physical_Data_Type>INTEGER</Physical_Data_Type></AttributeProps></Attribute>` +
        `<Key_Group id="{K}"><Key_GroupProps><Key_Group_Type>PK</Key_Group_Type><Key_Group_Members_Order_Ref_Array>` +
        `<Key_Group_Member><Key_Group_MemberProps><Attribute_Ref>{A2}</Attribute_Ref></Key_Group_MemberProps></Key_Group_Member>` +
        `<Key_Group_Member><Key_Group_MemberProps><Attribute_Ref>{A1}</Attribute_Ref></Key_Group_MemberProps></Key_Group_Member>` +
        `</Key_Group_Members_Order_Ref_Array></Key_GroupProps></Key_Group></Entity></ERwin>`,
    );
    assert.deepEqual(document.keyGroups[0]?.members.map((member) => member.attributeId), ["{A2}", "{A1}"]);
  });
});

describe("snapshotOfErwinDocument: an unexpanded physical-name macro", () => {
  it("falls back to the logical name of the entity and of its columns", () => {
    const document = readErwinDocument(
      `<ERwin FileVersion="7.3.1822"><Entity id="{E}" name="消息日志">` +
        `<EntityProps><Name>消息日志</Name><Physical_Name>%EntityName()</Physical_Name></EntityProps>` +
        `<Attribute id="{A}"><AttributeProps><Name>日志号</Name><Physical_Name>%AttributeName()</Physical_Name>` +
        `<Physical_Data_Type>INTEGER</Physical_Data_Type></AttributeProps></Attribute></Entity></ERwin>`,
    );
    const snapshot = snapshotOfErwinDocument(document);
    assert.equal(snapshot.tables[0]!.name, "消息日志");
    assert.equal(snapshot.tables[0]!.columns[0]!.name, "日志号");
  });
});

describe("snapshotFromDescribeText", () => {
  const text = [
    "| Column | Type | Nullable | Default | Comment |",
    "| --- | --- | --- | --- | --- |",
    "| SERVERNO (PK) | VARCHAR2(3 BYTE) | NO |  |  |",
    "| OKTIME | VARCHAR2(14 BYTE) | YES |  |  |",
  ].join("\n");

  it("reads the markdown table the DBX describe tool answers with", () => {
    const snapshot = snapshotFromDescribeText(text, { table: "SYSSV_APR_SERVER", source: "dbx" });
    assert.equal(snapshot.tables.length, 1);
    const table = snapshot.tables[0]!;
    assert.deepEqual(table.columns.map((column) => column.name), ["SERVERNO", "OKTIME"]);
    assert.deepEqual(table.columns[0], { name: "SERVERNO", type: "VARCHAR2", length: 3, nullable: false, ordinal: 1 });
    assert.deepEqual(table.primaryKey, { columns: ["SERVERNO"] });
  });
});

function tableOf(id: string, name: string): Table {
  return {
    id,
    name,
    logical: { id: `L${id}`, name: `${name} logical`, attributes: [] },
    x: 0,
    y: 0,
    fields: [
      { id: `${id}-1`, name: "ID", fieldType: { type: "NUMBER", precision: 10 }, fieldTypeSource: "imported", notNull: true },
      { id: `${id}-2`, name: "NAME", fieldType: { type: "VARCHAR2", length: 32 }, fieldTypeSource: "imported" },
    ],
    primaryKey: { id: "k1", logicalName: "id", name: "PK", columns: [{ fieldId: `${id}-1` }] },
  };
}

describe("snapshotOfDiagram", () => {
  it("projects the imported diagram, including a foreign key through its relationship", () => {
    const parent = tableOf("1", "ORDERS");
    const child = tableOf("2", "ORDER_LINES");
    child.fields[0] = { ...child.fields[0]!, name: "LINE_ID" };
    child.foreignKeys = [{ id: "fk1", logicalName: "order", name: "FK_ORDER", relationshipId: "r1" }];
    // Only the tables and the relationship feed the projection; the rest of the
    // diagram shape (notes, areas, types…) is irrelevant here.
    const diagram = {
      database: "oraclesql",
      tables: [parent, child],
      relationships: [
        { id: "r1", startTableId: "2", startFieldId: "2-1", endTableId: "1", endFieldId: "1-1", name: "has" },
      ],
    } as unknown as Diagram;
    const snapshot = snapshotOfDiagram(diagram, { source: "diagram" });
    assert.equal(snapshot.tables.length, 2);
    assert.deepEqual(snapshot.tables[0]!.primaryKey?.columns, ["ID"]);
    assert.equal(snapshot.tables[0]!.columns[1]!.length, 32);
    assert.deepEqual(snapshot.tables[1]!.foreignKeys, [
      { name: "FK_ORDER", columns: ["LINE_ID"], referencedTable: "ORDERS", referencedColumns: ["ID"] },
    ]);
  });

  it("retains non-blank SQLite comment whitespace and normalizes other sources", () => {
    const rawTable = "  first table line  \r\n\tsecond table line\t ";
    const rawField = "\tfirst field line  \n  second field line\t ";
    const commentedTable = (database: Diagram["database"], tableComment: string, fieldComment: string) => {
      const table = tableOf("1", "COMMENTED");
      table.comment = tableComment;
      table.fields[0] = { ...table.fields[0]!, comment: fieldComment };
      const diagram = { database, tables: [table], relationships: [] } as unknown as Diagram;
      return snapshotOfDiagram(diagram).tables[0]!;
    };

    const sqlite = commentedTable("sqlite", rawTable, rawField);
    assert.equal(sqlite.comment, rawTable);
    assert.equal(sqlite.columns[0]!.comment, rawField);

    for (const database of ["postgres", "mysql", "mariadb", "mssql", "oraclesql", "generic"] as const) {
      const normalized = commentedTable(database, rawTable, rawField);
      assert.equal(normalized.comment, rawTable.trim(), `${database}: table comment`);
      assert.equal(normalized.columns[0]!.comment, rawField.trim(), `${database}: field comment`);
    }

    const blank = commentedTable("sqlite", " \t\r\n ", "\t \n");
    assert.equal(blank.comment, undefined);
    assert.equal(blank.columns[0]!.comment, undefined);

    const fallbackTable = tableOf("1", "FALLBACK");
    fallbackTable.comment = " \t";
    fallbackTable.logical!.description = "  logical summary  ";
    const fallback = snapshotOfDiagram({
      database: "sqlite",
      tables: [fallbackTable],
      relationships: [],
    } as unknown as Diagram);
    assert.equal(fallback.tables[0]!.comment, "logical summary");

    const document = documentOf();
    document.entities[0]!.comment = "  erwin table summary  \n";
    document.entities[0]!.attributes[0]!.comment = "\t erwin column summary \t";
    const erwin = snapshotOfErwinDocument(document).tables.find((table) => table.name === "ORDERS");
    assert.equal(erwin?.comment, "erwin table summary");
    assert.equal(erwin?.columns.find((column) => column.name === "ORDER_ID")?.comment, "erwin column summary");
  });
});

describe("mergeSnapshots", () => {
  it("adds the extra tables and replaces a table of the same name", () => {
    const base = snapshotOfErwinDocument(documentOf(), { source: "model" });
    const extra = snapshotFromDescribeText(
      ["| Column | Type | Nullable |", "| --- | --- | --- |", "| NOTE | VARCHAR2(300 BYTE) | YES |"].join("\n"),
      { table: "ORDERS" },
    );
    const merged = mergeSnapshots(base, extra);
    assert.equal(merged.tables.length, 2);
    const orders = merged.tables.find((table) => table.name === "ORDERS");
    assert.deepEqual(orders?.columns.map((column) => column.name), ["NOTE"]);
    assert.equal(merged.source, "model");
  });
});
