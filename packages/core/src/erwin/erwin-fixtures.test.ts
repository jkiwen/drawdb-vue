import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { importErwinXml } from "./erwin-import.ts";
import { readErwinDocument } from "./erwin-model.ts";
import { snapshotOfDiagram, snapshotOfErwinDocument } from "./schema.ts";
import { compareSchemaSnapshots, formatSchemaComparison } from "./compare.ts";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "../../../../fixtures/erwin");
const xmlOf = (name: string): string => readFileSync(join(fixtures, `${name}.xml`), "utf8");
const imported = (name: string) => importErwinXml(xmlOf(name));
const table = (name: string, tableName: string) => imported(name).diagram.tables.find((entry) => entry.name === tableName)!;

describe("the authored erwin scenarios", () => {
  it("baseline keeps physical names, a primary key and a child-to-parent foreign key", () => {
    const { diagram, report } = imported("erwin7-baseline");
    assert.deepEqual([report.entities, report.attributes, report.relationships, report.keys], [2, 4, 1, 3]);
    assert.deepEqual(diagram.tables.map((entry) => [entry.name, entry.logical?.name]), [
      ["customers", "Customer"],
      ["sales_orders", "Sales Order"],
    ]);
    const snapshot = snapshotOfDiagram(diagram);
    assert.deepEqual(snapshot.tables.find((entry) => entry.name === "sales_orders")?.foreignKeys, [
      {
        name: "FK_SALES_ORDERS_CUSTOMER",
        columns: ["customer_id"],
        referencedTable: "customers",
        referencedColumns: ["customer_id"],
      },
    ]);
  });

  it("domains resolve inherited physical types without turning them into lossy numbers", () => {
    const document = readErwinDocument(xmlOf("erwin7-domains"));
    assert.deepEqual(document.domains.map((domain) => domain.name), ["Identifier", "Short code", "Extended code"]);
    assert.deepEqual(
      table("erwin7-domains", "accounts").fields.map((field) => [field.name, field.fieldType]),
      [
        ["account_id", { type: "INT" }],
        ["account_code", { type: "VARCHAR", length: 32 }],
        ["extended_code", { type: "VARCHAR", length: 64 }],
      ],
    );
  });

  it("keys preserves the order ref, composite unique keys, indexes and the composite FK", () => {
    const document = readErwinDocument(xmlOf("erwin7-keys"));
    assert.equal(document.keyGroups.length, 7);
    const countries = table("erwin7-keys", "countries");
    const offices = table("erwin7-keys", "offices");
    assert.deepEqual(countries.primaryKey?.columns, [
      { fieldId: "{A-COUNTRY-CODE}", order: "asc" },
      { fieldId: "{A-REGION-CODE}", order: "asc" },
    ]);
    assert.deepEqual(countries.uniqueKeys?.map((key) => [key.name, key.columns]), [
      ["AK_COUNTRIES_NAME", [
        { fieldId: "{A-COUNTRY-NAME}", order: "asc" },
        { fieldId: "{A-REGION-CODE}", order: "asc" },
      ]],
    ]);
    assert.deepEqual(offices.indices?.map((key) => [key.name, key.columns]), [
      ["IX_OFFICES_CITY", [
        { fieldId: "{A-OFFICE-CITY}", order: "desc" },
        { fieldId: "{A-OFFICE-LABEL}", order: "asc" },
      ]],
      ["IX_OFFICES_REGION", [{ fieldId: "{A-OFFICE-REGION}", order: "asc" }]],
    ]);
    assert.deepEqual(snapshotOfDiagram(imported("erwin7-keys").diagram).tables[1]?.uniqueKeys, [
      { name: "IE_OFFICES_LABEL", columns: ["office_label"] },
    ]);
    assert.deepEqual(snapshotOfDiagram(imported("erwin7-keys").diagram).tables[1]?.foreignKeys, [
      {
        name: "FK_OFFICES_COUNTRIES",
        columns: ["country_code", "region_code"],
        referencedTable: "countries",
        referencedColumns: ["country_code", "region_code"],
      },
    ]);
  });

  it("types reads real numeric parameters and leaves non-numeric sizes unexpanded", () => {
    const fields = table("erwin7-types", "type_samples").fields;
    assert.deepEqual(fields.map((field) => [field.name, field.fieldType]), [
      ["sample_guid", { type: "uniqueidentifier" }],
      ["created_at", { type: "DATETIME2", length: 7 }],
      ["payload_bytes", { type: "VARBINARY" }],
      ["amount", { type: "MONEY" }],
      ["rate", { type: "FLOAT", precision: 53 }],
      ["label", { type: "NVARCHAR" }],
      ["legacy_label", { type: "VARCHAR" }],
      ["ratio", { type: "NUMERIC", precision: 9, scale: 2 }],
    ]);
    for (const field of fields) {
      for (const value of Object.values(field.fieldType)) assert.ok(!Number.isNaN(value));
    }
    assert.deepEqual(snapshotOfDiagram(imported("erwin7-types").diagram).tables[0]?.columns.map((column) => column.type), [
      "UNIQUEIDENTIFIER", "DATETIME2", "VARBINARY", "MONEY", "FLOAT", "NVARCHAR", "VARCHAR", "NUMERIC",
    ]);
  });

  it("unsupported reports only the unmapped key and never invents UDP or volumetric columns", () => {
    const { diagram, report } = imported("erwin7-unsupported");
    assert.deepEqual(report.skipped.map((skip) => [skip.path, skip.reason]), [
      ["Key_Group[1]", "unsupported"],
    ]);
    assert.equal(report.keys, 2);
    assert.deepEqual(diagram.tables.map((entry) => entry.name), ["policies", "Audit Log"]);
    assert.deepEqual(diagram.tables[1]?.fields.map((field) => [field.name, field.fieldType.type]), [
      ["Audit ID", "INT"],
    ]);
    const serialized = JSON.stringify(diagram);
    for (const raw of ["data_owner", "risk-team", "retention_years", "Initial_Rows", "Annual_Growth", "Business_Term"]) {
      assert.ok(!serialized.includes(raw), `${raw} leaked into the logical diagram`);
    }
  });

  it("unknown elements and attributes are ignored without claiming a loss", () => {
    const { diagram, report } = imported("erwin7-unknown");
    assert.deepEqual([report.entities, report.attributes, report.skipped.length, report.keys], [1, 1, 0, 0]);
    assert.deepEqual(diagram.tables[0]?.fields.map((field) => field.name), ["widget_id"]);
    assert.ok(!JSON.stringify(diagram).includes("future"));
  });

  it("asymmetric names the reasons and falls back to the logical type for a partial attribute", () => {
    const { diagram, report } = imported("erwin7-asymmetric");
    assert.deepEqual(report.skipped.map((skip) => [skip.path, skip.reason]), [
      ["Entity[0]", "asymmetric"],
      ["Entity[1]/Attribute[1]", "asymmetric"],
      ["Entity[2]", "asymmetric"],
    ]);
    assert.deepEqual(diagram.tables.map((entry) => [entry.name, entry.fields.length]), [
      ["Message Log", 0], ["profiles", 2], ["physical_only_records", 0],
    ]);
    assert.deepEqual(diagram.tables[1]?.fields[1]?.fieldType, { type: "VARCHAR", length: 80 });
  });

  it("legacy reads ERwin 5 Column elements and their Comment", () => {
    const document = readErwinDocument(xmlOf("erwin5-legacy"));
    assert.equal(document.version, "5.1");
    assert.deepEqual(document.entities[0]?.attributes.map((attribute) => attribute.name), [
      "Legacy account id", "Legacy account name",
    ]);
    assert.equal(table("erwin5-legacy", "legacy_accounts").fields[0]?.comment, "Written by ERwin 5");
  });

  it("large imports every one of its 54 entities and 219 typed fields once", () => {
    const { diagram, report } = imported("erwin7-large");
    assert.deepEqual(
      [report.entities, report.attributes, report.fields, report.relationships, report.keys, report.skipped.length],
      [54, 219, 219, 3, 57, 0],
    );
    assert.equal(new Set(diagram.tables.map((entry) => entry.name)).size, 54);
    assert.equal(diagram.tables.reduce((count, entry) => count + entry.fields.length, 0), 219);
    assert.ok(diagram.tables.every((entry) => entry.fields.every((field) => field.fieldType.type.length > 0)));
    assert.equal(diagram.relationships.length, 3);
    assert.deepEqual(diagram.tables.find((entry) => entry.name === "large_06")?.primaryKey?.name, "PK_LARGE_06");
  });

  it("the file projection and the imported diagram projection agree on every authored scenario", () => {
    const names = [
      "erwin5-legacy", "erwin7-asymmetric", "erwin7-baseline", "erwin7-domains", "erwin7-keys",
      "erwin7-large", "erwin7-types", "erwin7-unknown", "erwin7-unsupported",
    ];
    for (const name of names) {
      const { diagram } = imported(name);
      const fromFile = snapshotOfErwinDocument(readErwinDocument(xmlOf(name)), { dialect: diagram.database });
      const fromDiagram = snapshotOfDiagram(diagram);
      assert.deepEqual(fromDiagram.tables, fromFile.tables, name);
      assert.equal(compareSchemaSnapshots(fromFile, fromDiagram).summary.clean, true, name);
      assert.match(formatSchemaComparison(compareSchemaSnapshots(fromFile, fromDiagram)), /no drift/);
    }
  });

  it("matches every committed expected snapshot contract exactly after JSON normalization", () => {
    const names = [
      "erwin5-legacy", "erwin7-asymmetric", "erwin7-baseline", "erwin7-domains", "erwin7-keys",
      "erwin7-large", "erwin7-types", "erwin7-unknown", "erwin7-unsupported",
    ];
    for (const name of names) {
      const xml = xmlOf(name);
      const { diagram, report } = imported(name);
      const actual = JSON.parse(JSON.stringify({
        scenario: name,
        version: readErwinDocument(xml).version,
        report: {
          entities: report.entities,
          attributes: report.attributes,
          fields: report.fields,
          relationships: report.relationships,
          keys: report.keys,
          skipped: report.skipped.length,
        },
        tables: diagram.tables.map((entry) => entry.name).sort(),
        snapshot: snapshotOfDiagram(diagram, { source: basename(`${name}.xml`) }),
      }));
      const expected = JSON.parse(readFileSync(join(fixtures, `${name}.expected.json`), "utf8"));
      assert.equal(expected.scenario, name);
      assert.deepEqual(actual, expected, name);
    }
  });
});
