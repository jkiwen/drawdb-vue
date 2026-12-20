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
});
