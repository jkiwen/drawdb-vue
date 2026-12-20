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
      }
    });
  }
});
