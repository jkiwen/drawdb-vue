/**
 * The real ERwin files of `fixtures/erwin/` (P7).
 *
 * Every `.xml` here must survive the reader: no throw, a non-zero entity count,
 * and a skip that names where and why it stopped. The detailed assertions pin
 * what the review sample (1.47MB, 22 entities, logical-only entities and a
 * drawing layer that repeats them) must keep producing.
 *
 * `<scenario>.expected.json`, when committed, is compared against the counts
 * the import reports; `scripts/erwin-snapshot.mjs` writes it.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readErwinDocument } from "./erwin-model.ts";
import { importErwinXml } from "./erwin-import.ts";
import { snapshotOfDiagram, snapshotOfErwinDocument } from "./schema.ts";

const here = dirname(fileURLToPath(import.meta.url));
// The README of the fixture directory points the test here.
const fixtures = join(here, "../../../../fixtures/erwin");
const files = existsSync(fixtures) ? readdirSync(fixtures).filter((name) => name.endsWith(".xml")).sort() : [];

describe("every erwin fixture", { skip: files.length === 0 }, () => {
  for (const file of files) {
    const path = join(fixtures, file);
    const scenario = file.replace(/\.xml$/, "");

    it(`${file} is read without throwing and without losing its shape`, () => {
      const document = readErwinDocument(readFileSync(path, "utf8"));
      assert.ok(document.version.length > 0, "the version is missing");
      assert.ok(document.entities.length > 0, "no entity was read");
      for (const skip of document.skipped) {
        assert.ok(skip.path.length > 0, `a skip has no path in ${file}`);
        assert.ok(skip.sourceName.length > 0, `a skip has no sourceName in ${file}`);
        assert.ok(skip.reason.length > 0, `a skip has no reason in ${file}`);
        // A real file must be recognised: an entity or a column the reader
        // names itself is never an "unknown element".
        assert.notEqual(skip.reason, "unknown-element", `${skip.sourceName} was not recognised`);
      }
      for (const entity of document.entities) {
        assert.ok(entity.attributes.length >= 0);
        for (const attribute of entity.attributes) {
          assert.ok(attribute.physicalName.length > 0, `${entity.physicalName} has an attribute without a physical name`);
        }
      }
    });

    it(`${file} imports into tables that keep their names`, () => {
      const { diagram, report } = importErwinXml(readFileSync(path, "utf8"));
      assert.ok(diagram.tables.length > 0);
      assert.equal(report.fields, report.attributes);
      for (const table of diagram.tables) {
        assert.ok(table.name.length > 0);
        for (const field of table.fields) assert.ok(field.fieldType.type.trim().length > 0, `${table.name}.${field.name} has no type`);
      }
    });

    const expectedPath = join(fixtures, `${scenario}.expected.json`);
    it(`${file} matches ${scenario}.expected.json`, { skip: !existsSync(expectedPath) }, () => {
      const expected = JSON.parse(readFileSync(expectedPath, "utf8")) as {
        report: { entities: number; attributes: number; fields: number; relationships: number; keys: number; skipped: number };
        tables: string[];
      };
      const { diagram, report } = importErwinXml(readFileSync(path, "utf8"));
      assert.deepEqual(
        {
          entities: report.entities,
          attributes: report.attributes,
          fields: report.fields,
          relationships: report.relationships,
          keys: report.keys,
          skipped: report.skipped.length,
        },
        expected.report,
      );
      assert.deepEqual(diagram.tables.map((table) => table.name).sort(), expected.tables);
    });
  }
});

describe("the review sample, DEVSV_MessageCenter.xml", { skip: !files.includes("DEVSV_MessageCenter.xml") }, () => {
  const xml = readFileSync(join(fixtures, "DEVSV_MessageCenter.xml"), "utf8");
  const document = readErwinDocument(xml);

  it("reads the version and the whole model", () => {
    assert.equal(document.version, "7.3.1822");
    assert.equal(document.entities.length, 22);
    assert.equal(document.entities.reduce((count, entity) => count + entity.attributes.length, 0), 139);
    assert.equal(document.domains.length, 26);
    assert.equal(document.keyGroups.length, 37);
    assert.equal(document.relationships.length, 15);
  });

  it("keeps the three logical-only entities as a skip, not as an error", () => {
    assert.deepEqual(
      document.skipped.map((skip) => `${skip.sourceName}:${skip.reason}`),
      ["消息日志:asymmetric", "消息通道日志:asymmetric", "操作日志:asymmetric"],
    );
    // The drawing layer repeats every entity as a `Drawing_Object_Entity`;
    // those are canvas objects and must not become entities of the model.
    assert.equal(document.entities.filter((entity) => /^Drawing_Object/.test(entity.name)).length, 0);
  });

  it("gives every entity a physical name and every attribute a physical type", () => {
    for (const entity of document.entities) {
      assert.ok(entity.physicalName.length > 0, `${entity.name} has no physical name`);
      for (const attribute of entity.attributes) {
        assert.ok(attribute.physicalType, `${entity.name}.${attribute.name} lost its physical type`);
      }
    }
  });

  it("imports the populated entities as tables with fields", () => {
    const { diagram } = importErwinXml(xml);
    const populated = diagram.tables.filter((table) => table.fields.length > 0);
    // The three logical-only entities import as tables without fields; that is
    // the asymmetry the reader records, not a lost column.
    assert.equal(populated.length, document.entities.filter((entity) => entity.attributes.length > 0).length);
    assert.equal(diagram.tables.length, document.entities.length);
  });

  it("projects onto a snapshot with columns and at least one primary key", () => {
    const snapshot = snapshotOfErwinDocument(document, { source: "DEVSV_MessageCenter.xml", dialect: "oraclesql" });
    assert.equal(snapshot.tables.length, 22);
    assert.equal(snapshot.tables.filter((table) => table.columns.length > 0).length, 19);
    assert.ok(snapshot.tables.some((table) => table.primaryKey !== undefined));
    assert.ok(snapshot.tables.some((table) => (table.foreignKeys ?? []).length > 0));
    for (const table of snapshot.tables) {
      for (const column of table.columns) assert.ok(column.type.length > 0);
    }
  });

  it("projects the imported diagram to the same table names", () => {
    const { diagram } = importErwinXml(xml);
    const fromDocument = snapshotOfErwinDocument(document);
    const fromDiagram = snapshotOfDiagram(diagram);
    assert.deepEqual(
      fromDiagram.tables.map((table) => table.name).sort(),
      fromDocument.tables.map((table) => table.name).sort(),
    );
  });
});
