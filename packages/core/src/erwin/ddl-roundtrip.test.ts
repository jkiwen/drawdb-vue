import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import {
  compareSchemaSnapshots,
  exportSQL,
  importErwinXml,
  importSQL,
  snapshotOfDiagram,
  type DatabaseType,
} from "../index.ts";
import { createEmptyDiagram } from "../models/diagram.ts";
import type { SchemaColumn } from "./schema.ts";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "../../../../fixtures/erwin");
const scenarios = [
  "erwin5-legacy",
  "erwin7-asymmetric",
  "erwin7-baseline",
  "erwin7-domains",
  "erwin7-keys",
  "erwin7-large",
  "erwin7-types",
  "erwin7-unknown",
  "erwin7-unsupported",
];
const dialects: DatabaseType[] = [
  "postgres", "mysql", "mariadb", "mssql", "sqlite", "oraclesql", "generic",
];

describe("authored erwin scenarios exported as self-readable dialect DDL", () => {
  for (const scenario of scenarios) {
    it(`round-trips ${scenario} with comments, keys and foreign keys in every dialect`, () => {
      const xml = readFileSync(join(fixtures, `${scenario}.xml`), "utf8");
      for (const dialect of dialects) {
        const { diagram } = importErwinXml(xml, { database: dialect });
        const exported = exportSQL(diagram);
        const reimported = importSQL(exported, dialect);
        const before = snapshotOfDiagram(diagram);
        const after = snapshotOfDiagram(reimported);
        const comparison = compareSchemaSnapshots(before, after, {
          typeAliases: { INT: "INTEGER" },
        });
        assert.deepEqual(
          comparison.drifts.map((drift) => ({
            table: drift.table,
            column: drift.column,
            kind: drift.kind,
            expected: drift.expected,
            actual: drift.actual,
          })),
          [],
          `${scenario} / ${dialect}`,
        );
        assert.equal(comparison.summary.clean, true, `${scenario} / ${dialect}`);

        // The generic snapshot diff describes type and constraint shape; comments
        // and declared key names are metadata the database views do not expose.
        // Assert those explicitly so a clean diff cannot hide their loss.
        for (const table of before.tables) {
          const restored = after.tables.find((entry) => entry.name === table.name);
          const label = `${scenario} / ${dialect} / ${table.name}`;
          assert.ok(restored, `${label}: table is missing after re-import`);
          assert.equal(restored.comment, table.comment, `${label}: table comment`);
          assert.equal(
            restored.primaryKey?.name,
            table.primaryKey?.name,
            `${label}: primary key name`,
          );
          assert.deepEqual(
            restored.uniqueKeys?.map((key) => key.name) ?? [],
            table.uniqueKeys?.map((key) => key.name) ?? [],
            `${label}: unique key names`,
          );
          assert.deepEqual(
            restored.foreignKeys?.map((key) => key.name) ?? [],
            table.foreignKeys?.map((key) => key.name) ?? [],
            `${label}: foreign key names`,
          );
          for (const column of table.columns) {
            const restoredColumn: SchemaColumn | undefined = restored.columns.find(
              (entry) => entry.name === column.name,
            );
            assert.ok(restoredColumn, `${label}.${column.name}: column is missing after re-import`);
            assert.equal(
              restoredColumn.comment,
              column.comment,
              `${label}.${column.name}: column comment`,
            );
          }
        }
      }
    });
  }
});

describe("SQLite comment whitespace survives a DDL self-compare", () => {
  it("keeps trailing spaces, leading and trailing tabs, and multi-line comments in both snapshots", () => {
    const diagram = createEmptyDiagram({ database: "sqlite" });
    const tableComment = "\tTable heading  \r\nsecond line\t\t\n  final line with spaces  ";
    const columnComments = [
      "\tleading tab and trailing tab\t",
      "first line with trailing spaces   \nsecond line\t ",
      "  delimiters */ and /* stay literal\r\nlast line\t  ",
    ];
    diagram.tables.push({
      id: "t_whitespace_comments",
      name: "whitespace_comments",
      x: 0,
      y: 0,
      comment: tableComment,
      logical: { id: "l_whitespace_comments", name: "whitespace_comments", attributes: [] },
      fields: columnComments.map((comment, index) => ({
        id: `f_whitespace_${index}`,
        name: `note_${index}`,
        fieldType: { type: "TEXT" },
        fieldTypeSource: "explicit",
        comment,
      })),
    });

    const before = snapshotOfDiagram(diagram);
    const reimported = importSQL(exportSQL(diagram), "sqlite");
    const after = snapshotOfDiagram(reimported);

    assert.equal(before.tables[0]?.comment, tableComment);
    assert.deepEqual(before.tables[0]?.columns.map((column) => column.comment), columnComments);
    assert.equal(after.tables[0]?.comment, tableComment);
    assert.deepEqual(after.tables[0]?.columns.map((column) => column.comment), columnComments);

    const comparison = compareSchemaSnapshots(before, after);
    assert.deepEqual(comparison.drifts, []);
    assert.equal(comparison.summary.clean, true);
  });
});
