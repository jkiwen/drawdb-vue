import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Diagram, DiagramTypeOverrides } from "../models/diagram.ts";
import { createEmptyDiagram } from "../models/diagram.ts";
import type { LogicalDomain } from "../models/domain.ts";
import type { LogicalAttribute } from "../models/logical.ts";
import { scopeWithDiagram } from "../types/diagram-scope.ts";
import { emptyTypeScope, resolveType } from "../types/resolve.ts";
import { exportDiagramJson } from "./export.ts";
import { importDiagramJson } from "./import.ts";
import { ImportError } from "./types.ts";

const probeDomain: LogicalDomain = {
  id: "domain_probe_code",
  name: "ProbeCode",
  family: "string",
  params: { length: 12 },
  provenance: { origin: "manual" },
};

const overrides: DiagramTypeOverrides = {
  families: {
    string: {
      defaultParams: { length: 64 },
      mappings: {
        mysql: {
          type: "CHAR",
          params: { length: 64 },
          flags: { unicode: true, unsigned: false },
        },
        postgres: { type: "CITEXT" },
        sqlite: { type: "TEXT" },
        mariadb: { type: "CHAR", params: { length: 64 }, flags: { unicode: true } },
        mssql: { type: "NCHAR", params: { length: 64 } },
        oraclesql: { type: "NCHAR", params: { length: 64 } },
        generic: { type: "TEXT" },
      },
    },
    custom_ref: {
      defaultParams: { precision: 10, scale: 2 },
      mappings: {
        postgres: {
          type: "NUMERIC",
          params: { precision: 10, scale: 2 },
          flags: { autoincrement: true },
        },
      },
    },
  },
};

function scopedDiagram(): Diagram {
  const diagram = createEmptyDiagram({
    id: "diagram_type_scope",
    title: "Type scope document",
    database: "mysql",
  });
  diagram.domains = [probeDomain];
  diagram.typeOverrides = structuredClone(overrides);
  return diagram;
}

function attribute(
  logicalType: LogicalAttribute["logicalType"],
): LogicalAttribute {
  return { id: "attr_probe", name: "probe", logicalType };
}

function legacyDocument(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    database: "mysql",
    tables: [],
    relationships: [],
    notes: [],
    subjectAreas: [],
    types: [],
    enums: [],
    views: [],
    domains: [probeDomain],
    ...extra,
  };
}

function expectInvalid(run: () => unknown, path: string): void {
  assert.throws(run, (error: unknown) => {
    assert.ok(error instanceof ImportError);
    assert.equal(error.code, "json.invalid_shape");
    assert.ok(
      error.message.includes(`Invalid diagram JSON at ${path}:`),
      `expected path ${path} in: ${error.message}`,
    );
    return true;
  });
}

describe("DiagramJson typeOverrides", () => {
  it("round-trips diagram-owned family overrides and domains through export/import", () => {
    const exported = exportDiagramJson(scopedDiagram());
    const raw = JSON.parse(exported) as Record<string, unknown>;
    assert.deepEqual(raw.typeOverrides, overrides);
    assert.deepEqual(raw.domains, [probeDomain]);

    const restored = importDiagramJson(exported);
    assert.deepEqual(restored.typeOverrides, overrides);
    assert.deepEqual(restored.domains, [probeDomain]);
    assert.notStrictEqual(restored.typeOverrides, overrides);
    assert.deepEqual(JSON.parse(exportDiagramJson(restored)), raw);

    const scope = scopeWithDiagram(emptyTypeScope(), restored);
    const mapped = resolveType(
      attribute({ domainId: probeDomain.id }),
      "mysql",
      scope,
    );
    assert.equal(mapped.suggested?.type, "CHAR");
    assert.equal(mapped.suggested?.length, 12);
    assert.deepEqual(mapped.suggested?.flags, { unicode: true, unsigned: false });
    assert.equal(mapped.unmapped, false);

    const familyDefault = resolveType(attribute({ family: "string" }), "mysql", scope);
    assert.equal(familyDefault.suggested?.type, "CHAR");
    assert.equal(familyDefault.suggested?.length, 64);
    const custom = resolveType(attribute({ family: "custom_ref" }), "postgres", scope);
    assert.equal(custom.suggested?.type, "NUMERIC");
    assert.equal(custom.suggested?.precision, 10);
    assert.equal(custom.suggested?.scale, 2);
  });

  it("keeps documents without typeOverrides compatible and does not invent the property", () => {
    const restored = importDiagramJson(legacyDocument());
    assert.equal("typeOverrides" in restored, false);
    assert.deepEqual(restored.domains, [probeDomain]);
    const exported = JSON.parse(exportDiagramJson(restored)) as Record<string, unknown>;
    assert.equal("typeOverrides" in exported, false);
    assert.deepEqual(exported.domains, [probeDomain]);

    const plain = createEmptyDiagram({ database: "mysql" });
    assert.equal("typeOverrides" in (JSON.parse(exportDiagramJson(plain)) as object), false);
  });

  it("accepts empty override maps and sparse families without adding defaults", () => {
    const empty = importDiagramJson(legacyDocument({ typeOverrides: {} }));
    assert.deepEqual(empty.typeOverrides, {});
    const sparse = importDiagramJson(
      legacyDocument({
        typeOverrides: {
          families: {
            string: {},
            custom_sparse: { mappings: { sqlite: { type: "BLOB" } } },
          },
        },
      }),
    );
    assert.deepEqual(sparse.typeOverrides, {
      families: { string: {}, custom_sparse: { mappings: { sqlite: { type: "BLOB" } } } },
    });
    const omitted = importDiagramJson(
      legacyDocument({ typeOverrides: { families: { string: undefined } } }),
    );
    assert.deepEqual(omitted.typeOverrides, { families: {} });
    const scope = scopeWithDiagram(emptyTypeScope(), sparse);
    assert.equal(
      resolveType(attribute({ family: "custom_sparse" }), "sqlite", scope).suggested?.type,
      "BLOB",
    );
  });

  it("does not mutate the source document while normalizing overrides", () => {
    const source = legacyDocument({
      typeOverrides: { families: { string: { mappings: { postgres: { type: "CITEXT" } } } } },
    });
    const before = structuredClone(source);
    const restored = importDiagramJson(source);
    assert.deepEqual(source, before);
    (restored.typeOverrides!.families!.string!.mappings!.postgres as { type: string }).type =
      "CHANGED";
    assert.deepEqual(source, before);
  });

  const malformed: Array<[string, unknown, string]> = [
    ["null root", null, "typeOverrides"],
    ["array root", [], "typeOverrides"],
    ["string root", "overrides", "typeOverrides"],
    ["unknown root property", { extra: {} }, "typeOverrides.extra"],
    ["null families", { families: null }, "typeOverrides.families"],
    ["array families", { families: [] }, "typeOverrides.families"],
    ["null family override", { families: { string: null } }, "typeOverrides.families.string"],
    ["array family override", { families: { string: [] } }, "typeOverrides.families.string"],
    [
      "unknown family override property",
      { families: { string: { notes: "x" } } },
      "typeOverrides.families.string.notes",
    ],
    [
      "null defaultParams",
      { families: { string: { defaultParams: null } } },
      "typeOverrides.families.string.defaultParams",
    ],
    [
      "unknown defaultParams key",
      { families: { string: { defaultParams: { size: 5 } } } },
      "typeOverrides.families.string.defaultParams.size",
    ],
    [
      "string defaultParams length",
      { families: { string: { defaultParams: { length: "8" } } } },
      "typeOverrides.families.string.defaultParams.length",
    ],
    [
      "non-finite defaultParams precision",
      { families: { string: { defaultParams: { precision: Number.POSITIVE_INFINITY } } } },
      "typeOverrides.families.string.defaultParams.precision",
    ],
    [
      "NaN mapping param",
      { families: { string: { mappings: { mysql: { type: "TEXT", params: { length: Number.NaN } } } } } },
      "typeOverrides.families.string.mappings.mysql.params.length",
    ],
    [
      "null mappings",
      { families: { string: { mappings: null } } },
      "typeOverrides.families.string.mappings",
    ],
    [
      "array mappings",
      { families: { string: { mappings: [] } } },
      "typeOverrides.families.string.mappings",
    ],
    [
      "unknown dialect",
      { families: { string: { mappings: { duckdb: { type: "TEXT" } } } } },
      "typeOverrides.families.string.mappings.duckdb",
    ],
    [
      "null mapping",
      { families: { string: { mappings: { mysql: null } } } },
      "typeOverrides.families.string.mappings.mysql",
    ],
    [
      "missing mapping type",
      { families: { string: { mappings: { mysql: { params: { length: 4 } } } } } },
      "typeOverrides.families.string.mappings.mysql.type",
    ],
    [
      "numeric mapping type",
      { families: { string: { mappings: { mysql: { type: 42 } } } } },
      "typeOverrides.families.string.mappings.mysql.type",
    ],
    [
      "unknown mapping property",
      { families: { string: { mappings: { mysql: { type: "TEXT", extra: true } } } } },
      "typeOverrides.families.string.mappings.mysql.extra",
    ],
    [
      "null mapping params",
      { families: { string: { mappings: { mysql: { type: "TEXT", params: null } } } } },
      "typeOverrides.families.string.mappings.mysql.params",
    ],
    [
      "unknown mapping param key",
      { families: { string: { mappings: { mysql: { type: "TEXT", params: { size: 4 } } } } } },
      "typeOverrides.families.string.mappings.mysql.params.size",
    ],
    [
      "non-numeric mapping params scale",
      { families: { string: { mappings: { mysql: { type: "TEXT", params: { scale: "2" } } } } } },
      "typeOverrides.families.string.mappings.mysql.params.scale",
    ],
    [
      "null mapping flags",
      { families: { string: { mappings: { mysql: { type: "TEXT", flags: null } } } } },
      "typeOverrides.families.string.mappings.mysql.flags",
    ],
    [
      "array mapping flags",
      { families: { string: { mappings: { mysql: { type: "TEXT", flags: [] } } } } },
      "typeOverrides.families.string.mappings.mysql.flags",
    ],
    [
      "non-boolean mapping flag",
      { families: { string: { mappings: { mysql: { type: "TEXT", flags: { unsigned: "yes" } } } } } },
      "typeOverrides.families.string.mappings.mysql.flags.unsigned",
    ],
    [
      "unknown mapping flag",
      { families: { string: { mappings: { mysql: { type: "TEXT", flags: { zerofill: true } } } } } },
      "typeOverrides.families.string.mappings.mysql.flags.zerofill",
    ],
  ];

  for (const [label, typeOverrides, path] of malformed) {
    it(`rejects malformed overrides: ${label}`, () => {
      const json = JSON.stringify(legacyDocument({ typeOverrides }));
      expectInvalid(() => importDiagramJson(json), path);
      expectInvalid(() => importDiagramJson(legacyDocument({ typeOverrides })), path);
    });
  }

  it("rejects non-plain override objects with a structured ImportError", () => {
    const source = legacyDocument({ typeOverrides: new Date() });
    expectInvalid(() => importDiagramJson(source), "typeOverrides");
    expectInvalid(
      () => importDiagramJson(legacyDocument({ typeOverrides: { families: new Map() } })),
      "typeOverrides.families",
    );
  });
});
