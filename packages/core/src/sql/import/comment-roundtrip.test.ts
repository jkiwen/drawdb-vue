import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createEmptyDiagram, type DatabaseType } from "../../models/diagram.ts";
import { exportSQL } from "../../export/index.ts";
import { snapshotOfDiagram } from "../../erwin/schema.ts";
import { importSQL } from "./index.ts";
import { bridgeGenericComments } from "./generic-comments.ts";

const dialects: DatabaseType[] = [
  "postgres",
  "mysql",
  "mariadb",
  "mssql",
  "sqlite",
  "oraclesql",
  "generic",
];

describe("portable comment round trips", () => {
  for (const dialect of dialects) {
    it(`${dialect} preserves quotes and newlines in table and column comments`, () => {
      const diagram = createEmptyDiagram({ database: dialect });
      diagram.tables.push({
        id: "t_members",
        name: "members",
        x: 0,
        y: 0,
        comment: "Owner's roster (C:\\data)\nsecond line — 成员",
        logical: { id: "l_members", name: "members", attributes: [] },
        fields: [
          {
            id: "f_id",
            name: "id",
            fieldType: { type: "INTEGER" },
            fieldTypeSource: "explicit",
            comment: "It's the key (C:\\keys)\nline two — 编号",
          },
          {
            id: "f_name",
            name: "display_name",
            fieldType: { type: "VARCHAR", length: 80 },
            fieldTypeSource: "explicit",
            comment: "COMMENT ON TABLE decoy\nnot a statement",
          },
        ],
      });

      const exported = exportSQL(diagram);
      const reimported = snapshotOfDiagram(importSQL(exported, dialect));
      const table = reimported.tables[0];

      assert.equal(table?.comment, diagram.tables[0].comment, `${dialect}: table comment`);
      assert.deepEqual(
        table?.columns.map((column) => [column.name, column.comment]),
        diagram.tables[0].fields.map((field) => [field.name, field.comment]),
        `${dialect}: column comments`,
      );
    });
  }

  it("lifts multiline COMMENT ON statements without consuming the next statement", () => {
    const source = [
      "CREATE TABLE \"members\" (\"id\" INTEGER, \"name\" VARCHAR(80));",
      "COMMENT ON TABLE \"members\" IS 'Owner''s roster",
      "second line';",
      "COMMENT ON COLUMN \"members\".\"id\" IS 'It''s the key",
      "line two';",
      "CREATE TABLE \"audit\" (\"id\" INTEGER);",
    ].join("\r\n");
    const bridged = bridgeGenericComments(source);

    assert.doesNotMatch(bridged.sql, /COMMENT ON/);
    assert.match(bridged.sql, /CREATE TABLE "members"[\s\S]*CREATE TABLE "audit"/);

    const table = {
      operation: "create",
      object: "table",
      name: { name: "members" },
      table: {
        relational_properties: [{ resource: "column", name: "id" }],
      },
    };
    const untouched = { operation: "create", object: "table", name: { name: "audit" } };
    bridged.restore([table, untouched]);

    assert.equal((table as { tableComment?: string }).tableComment, "Owner's roster\nsecond line");
    assert.equal(
      (table.table.relational_properties[0] as { comment?: { value: { value: string } } }).comment?.value.value,
      "It's the key\nline two",
    );
    assert.equal((untouched as { tableComment?: string }).tableComment, undefined);
  });

  it("generic decodes exported column comments exactly once", () => {
    const tableComment = String.raw`Owner''s \\server\share keeps literal \n`;
    const comments = [
      "a''b",
      "a'''b",
      String.raw`literal \n and \t`,
      String.raw`C:\data\keys and \\server\share`,
      "quote's path \\",
      "第一行 ' and \\\\ and C:\\keys\n第二行",
    ];
    const diagram = createEmptyDiagram({ database: "generic" });
    diagram.tables.push({
      id: "t_comments",
      name: "comments",
      x: 0,
      y: 0,
      comment: tableComment,
      logical: { id: "l_comments", name: "comments", attributes: [] },
      fields: comments.map((comment, index) => ({
        id: `f_${index}`,
        name: `comment_${index}`,
        fieldType: { type: "VARCHAR", length: 255 },
        fieldTypeSource: "explicit",
        comment,
      })),
    });

    const reimported = importSQL(exportSQL(diagram), "generic");
    const table = reimported.tables[0];

    assert.equal(table?.comment, tableComment);
    assert.deepEqual(
      table?.fields.map((field) => field.comment),
      comments,
    );
  });

  it("sqlite safely round-trips table comments with block delimiters and escapes", () => {
    const comments = [
      "before */ after",
      "/* open */\nline2 'q' C:\\x",
      "two */ and /* */ delimiters",
      "*/",
      "/*",
      "already escaped-looking *\\/ and backslashes \\\\ and \\ endpoint",
      "trailing slash \\",
      "line with CRLF\r\nnext",
      "ends with trailing space ",
      "\tleading tab and trailing tab\t",
      "first line  \n\tsecond line with trailing tabs\t\t  ",
    ];
    const diagram = createEmptyDiagram({ database: "sqlite" });
    comments.forEach((comment, index) => {
      diagram.tables.push({
        id: `t_${index}`,
        name: `notes_${index}`,
        x: 0,
        y: 0,
        comment,
        logical: { id: `l_${index}`, name: `notes_${index}`, attributes: [] },
        fields: [
          {
            id: `f_${index}`,
            name: "body",
            fieldType: { type: "TEXT" },
            fieldTypeSource: "explicit",
          },
        ],
      });
    });

    const exported = exportSQL(diagram);
    const reimported = importSQL(exported, "sqlite");

    assert.deepEqual(
      reimported.tables.map((table) => [table.name, table.comment]),
      comments.map((comment, index) => [`notes_${index}`, comment]),
    );
    assert.deepEqual(
      snapshotOfDiagram(reimported).tables.map((table) => [table.name, table.comment]),
      comments.map((comment, index) => [`notes_${index}`, comment]),
    );
  });

  it("sqlite safely round-trips field comments with escapes, CRLF and whitespace", () => {
    const comments = [
      "before */ after and /* open */\nsecond line 'quoted' C:\\data\\keys",
      "literal \\n and \\t and \\r and \\\\server\\share",
      "line with CRLF\r\nnext line with trailing space ",
      "leading and trailing spaces  ",
      "ends with backslash \\",
      "already escaped-looking *\\/ and \\r and \\\\",
      "a''b and a'''b",
      "paragraph one\n\nparagraph three",
      "\tleading tab preserved ",
      "trailing tabs and spaces\t\t  ",
      "\tfirst line\t  \nsecond line  ",
    ];
    const diagram = createEmptyDiagram({ database: "sqlite" });
    diagram.tables.push({
      id: "t_field_comments",
      name: "field_comments",
      x: 0,
      y: 0,
      comment: "field comment fixture",
      logical: { id: "l_field_comments", name: "field_comments", attributes: [] },
      fields: comments.map((comment, index) => ({
        id: `f_${index}`,
        name: `comment_${index}`,
        fieldType: { type: "TEXT" },
        fieldTypeSource: "explicit",
        comment,
      })),
    });

    const exported = exportSQL(diagram);
    const reimported = importSQL(exported, "sqlite");

    assert.deepEqual(
      reimported.tables[0]?.fields.map((field) => field.comment),
      comments,
    );
    assert.deepEqual(
      snapshotOfDiagram(reimported).tables[0]?.columns.map((column) => column.comment),
      comments,
    );
  });
});
