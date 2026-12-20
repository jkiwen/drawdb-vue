import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createEmptyDiagram, type DatabaseType, type Diagram } from "../models/diagram.ts";
import type { MaterializationStrategy } from "../types/materialization.ts";
import {
  domainMaterialization,
  resolveMaterialization,
} from "../types/materialization.ts";
import { emptyTypeScope, upsertScopeLayer } from "../types/resolve.ts";
import { lintDialect } from "../validation/dialect-lint.ts";
import { importSQL } from "../sql/import/index.ts";
import { toGeneric } from "./generic.ts";
import { toMariadb } from "./mariadb.ts";
import { toMssql } from "./mssql.ts";
import { toMySQL } from "./mysql.ts";
import { toOracleSql } from "./oraclesql.ts";
import { toPostgres } from "./postgres.ts";
import { toSqlite } from "./sqlite.ts";

interface Target {
  db: DatabaseType;
  export: (diagram: Diagram) => string;
  quote: (name: string) => string;
  enumInline: string;
  compositeInline: string;
  domainInline: string;
}

const TARGETS: Target[] = [
  {
    db: "postgres",
    export: toPostgres,
    quote: (name) => `"${name}"`,
    enumInline: "VARCHAR(7) CHECK(\"role\" IN ('admin', 'it''s ok'))",
    compositeInline: "JSONB",
    domainInline: "VARCHAR(18)",
  },
  {
    db: "mysql",
    export: toMySQL,
    quote: (name) => `\`${name}\``,
    enumInline: "ENUM('admin', 'it''s ok')",
    compositeInline: "JSON",
    domainInline: "VARCHAR(18)",
  },
  {
    db: "mariadb",
    export: toMariadb,
    quote: (name) => `\`${name}\``,
    enumInline: "ENUM('admin', 'it''s ok')",
    compositeInline: "JSON",
    domainInline: "VARCHAR(18)",
  },
  {
    db: "mssql",
    export: toMssql,
    quote: (name) => `[${name}]`,
    enumInline: "NVARCHAR(7) CHECK([role] IN ('admin', 'it''s ok'))",
    compositeInline: "NVARCHAR(MAX)",
    domainInline: "VARCHAR(18)",
  },
  {
    db: "oraclesql",
    export: toOracleSql,
    quote: (name) => `"${name}"`,
    enumInline: "VARCHAR2(7) CHECK(\"role\" IN ('admin', 'it''s ok'))",
    compositeInline: "CLOB",
    domainInline: "NVARCHAR2(18)",
  },
  {
    db: "sqlite",
    export: toSqlite,
    quote: (name) => `"${name}"`,
    enumInline: "TEXT CHECK(\"role\" IN ('admin', 'it''s ok'))",
    compositeInline: "TEXT",
    domainInline: "VARCHAR(18)",
  },
  {
    db: "generic",
    export: toGeneric,
    quote: (name) => `"${name}"`,
    enumInline: "VARCHAR(7) CHECK(\"role\" IN ('admin', 'it''s ok'))",
    compositeInline: "JSON",
    domainInline: "VARCHAR(18)",
  },
];

function makeTypes(database: DatabaseType): Diagram {
  const diagram = createEmptyDiagram({ database, title: "declared types" });
  diagram.enums.push({
    id: "role_enum",
    name: "role_enum",
    values: ["admin", "it's ok"],
  });
  diagram.types.push({
    id: "point_type",
    name: "point_type",
    fields: [
      { id: "x", name: "x", type: "INTEGER" },
      { id: "y", name: "y", type: "INTEGER" },
    ],
    comment: "A custom point type",
  });
  diagram.domains = [
    {
      id: "email",
      name: "Email address",
      family: "string",
      params: { length: 18 },
    },
  ];
  diagram.tables.push({
    id: "people",
    name: "people",
    x: 0,
    y: 0,
    logical: {
      id: "l_people",
      name: "people",
      attributes: [
        { id: "a_role", name: "Role", logicalType: { family: "string" }, fieldId: "f_role" },
        { id: "a_point", name: "Location", logicalType: { family: "string" }, fieldId: "f_point" },
        { id: "a_email", name: "Email", logicalType: { domainId: "email" }, fieldId: "f_email" },
      ],
    },
    fields: [
      { id: "f_role", name: "role", fieldType: { type: "role_enum" }, fieldTypeSource: "explicit" },
      { id: "f_point", name: "location", fieldType: { type: "point_type" }, fieldTypeSource: "explicit" },
      { id: "f_email", name: "email", fieldType: { type: "VARCHAR", length: 18 }, fieldTypeSource: "explicit" },
    ],
  });
  return diagram;
}

function setStrategy(diagram: Diagram, strategy: MaterializationStrategy): void {
  for (const definition of [
    ...(diagram.enums ?? []),
    ...(diagram.types ?? []),
    ...(diagram.domains ?? []),
  ]) {
    definition.materialization = strategy;
  }
}

function scopeOf(diagram: Diagram) {
  return upsertScopeLayer(emptyTypeScope(), "diagram", {
    domains: Object.fromEntries((diagram.domains ?? []).map((domain) => [domain.id, domain])),
  });
}

function unsupported(diagram: Diagram) {
  return lintDialect(diagram, scopeOf(diagram)).filter(
    (diagnostic) => diagnostic.code === "MATERIALIZATION_UNSUPPORTED",
  );
}

describe("the materialization policy", () => {
  it("defaults authored declarations to inline and imported definitions to native storage", () => {
    assert.equal(resolveMaterialization(undefined, "postgres").effective, "inline");
    assert.equal(resolveMaterialization({ provenance: { origin: "manual" } }, "postgres").effective, "inline");
    assert.equal(
      resolveMaterialization({ provenance: { origin: "imported", dialect: "postgres" } }, "postgres").effective,
      "materialize",
    );
    assert.equal(
      resolveMaterialization(
        { materialization: "inline", provenance: { origin: "imported", dialect: "postgres" } },
        "postgres",
      ).effective,
      "inline",
    );
  });

  it("only marks an unsupported explicit or provenance-driven request as fallback", () => {
    for (const target of TARGETS) {
      const inline = resolveMaterialization({ materialization: "inline" }, target.db);
      assert.equal(inline.fallback, false);
      if (target.db === "postgres") {
        assert.equal(resolveMaterialization({ materialization: "materialize" }, target.db).effective, "materialize");
      } else {
        assert.deepEqual(resolveMaterialization({ materialization: "materialize" }, target.db), {
          requested: "materialize",
          effective: "inline",
          supported: false,
          fallback: true,
          reason: "MATERIALIZATION_UNSUPPORTED",
        });
      }
    }
  });

  it("keeps domains inline unless opted in, including legacy opt-in and explicit inline override", () => {
    const domain = {
      id: "email",
      name: "Email address",
      family: "string" as const,
      provenance: { origin: "imported" as const, dialect: "postgres" as const },
      physical: { postgres: { type: "VARCHAR", materialized: true } },
    };
    assert.equal(domainMaterialization({ ...domain, physical: undefined }, "postgres").effective, "inline");
    assert.equal(domainMaterialization(domain, "postgres").effective, "materialize");
    assert.equal(domainMaterialization({ ...domain, materialization: "inline" }, "postgres").effective, "inline");
    assert.equal(domainMaterialization(domain, "mysql").fallback, false);
    assert.equal(domainMaterialization(domain, "mysql").effective, "inline");
    const optedIn = { ...domain, materialization: "materialize" as const };
    assert.equal(domainMaterialization(optedIn, "mysql").fallback, true);
    assert.equal(domainMaterialization(optedIn, "mysql").reason, "MATERIALIZATION_UNSUPPORTED");
  });
});

describe("declared types in every SQL exporter", () => {
  for (const target of TARGETS) {
    it(`${target.db}: inline by default, expands every use, and leaves a trace`, () => {
      const diagram = makeTypes(target.db);
      const sql = target.export(diagram);
      const q = target.quote;

      assert.doesNotMatch(sql, /CREATE (TYPE|DOMAIN)/);
      assert.match(
        sql,
        /-- drawdb:inline enum "role_enum" \[source: manual, strategy: inline\] -> /,
      );
      assert.match(
        sql,
        /-- drawdb:inline composite "point_type" \[source: manual, strategy: inline\] -> .*; fields: x INTEGER, y INTEGER/,
      );
      assert.match(
        sql,
        /-- drawdb:inline domain "Email address" \[source: manual, strategy: inline\] -> /,
      );
      assert.ok(
        sql.includes(
          `-- drawdb:inline enum "role_enum" [source: manual, strategy: inline] -> ${target.enumInline}\n\t-- Role\n\t${q("role")} ${target.enumInline}`,
        ),
        `${target.db} must expand role beside the column`,
      );
      assert.ok(
        sql.includes(
          `-- drawdb:inline composite "point_type" [source: manual, strategy: inline] -> ${target.compositeInline}; fields: x INTEGER, y INTEGER\n\t-- Location\n\t${q("location")} ${target.compositeInline}`,
        ),
        `${target.db} must expand the composite to its scalar`,
      );
      assert.ok(
        sql.includes(
          `-- drawdb:inline domain "Email address" [source: manual, strategy: inline] -> ${target.domainInline}\n\t-- Email\n\t${q("email")} ${target.domainInline}`,
        ),
        `${target.db} must keep the physical scalar beside the domain's column`,
      );
      assert.equal(unsupported(diagram).length, 0);
    });
  }

  it("records unreferenced inline definitions instead of dropping them", () => {
    for (const target of TARGETS) {
      const diagram = createEmptyDiagram({ database: target.db });
      diagram.enums.push({ id: "orphan_enum", name: "orphan_enum", values: ["a"] });
      diagram.enums.push({ id: "empty_enum", name: "empty_enum", values: [] });
      diagram.types.push({
        id: "orphan_record",
        name: "orphan_record",
        fields: [{ id: "n", name: "n", type: "INTEGER" }],
      });
      diagram.domains = [{ id: "orphan_text", name: "OrphanText", family: "string", params: { length: 12 } }];
      const sql = target.export(diagram);
      assert.match(sql, /-- drawdb:inline enum "orphan_enum" /);
      assert.match(sql, /-- drawdb:inline enum "empty_enum" /);
      assert.match(sql, /-- drawdb:inline composite "orphan_record" .*fields: n INTEGER/);
      assert.match(sql, /-- drawdb:inline domain "OrphanText" /);
      assert.doesNotMatch(sql, /CREATE (TYPE|DOMAIN)/);
    }
  });

  it("postgres materializes opted-in domains, enums and composites with native references", () => {
    const diagram = makeTypes("postgres");
    setStrategy(diagram, "materialize");
    const sql = toPostgres(diagram);

    assert.match(sql, /-- drawdb:materialize domain "Email address" \[source: manual, strategy: materialize\]\nCREATE DOMAIN "Email address" AS /);
    assert.match(sql, /-- drawdb:materialize enum "role_enum" \[source: manual, strategy: materialize\]\nCREATE TYPE "role_enum" AS ENUM \(\n\t'admin',\n\t'it''s ok'\n\);/);
    assert.match(sql, /-- drawdb:materialize composite "point_type" \[source: manual, strategy: materialize\]\nCREATE TYPE "point_type" AS \(\n\t"x" INTEGER,\n\t"y" INTEGER\n\);/);
    assert.match(sql, /COMMENT ON TYPE "point_type" IS 'A custom point type';/);
    assert.ok(sql.includes('-- drawdb:materialize enum "role_enum" [source: manual, strategy: materialize] -> "role_enum"\n\t-- Role\n\t"role" "role_enum"'));
    assert.ok(sql.includes('-- drawdb:materialize composite "point_type" [source: manual, strategy: materialize] -> "point_type"\n\t-- Location\n\t"location" "point_type"'));
    assert.ok(sql.includes('-- drawdb:materialize domain "Email address" [source: manual, strategy: materialize] -> "Email address"\n\t-- Email\n\t"email" "Email address"'));
    assert.equal(unsupported(diagram).length, 0);
  });

  for (const target of TARGETS.filter((item) => item.db !== "postgres")) {
    it(`${target.db}: materialize falls back to inline with MATERIALIZATION_UNSUPPORTED in SQL and lint`, () => {
      const diagram = makeTypes(target.db);
      setStrategy(diagram, "materialize");
      const sql = target.export(diagram);

      assert.doesNotMatch(sql, /CREATE (TYPE|DOMAIN)/);
      assert.equal((sql.match(/fallback from materialize: MATERIALIZATION_UNSUPPORTED/g) ?? []).length, 6);
      assert.match(sql, /-- drawdb:inline enum "role_enum" \[source: manual, strategy: materialize\] \(fallback from materialize: MATERIALIZATION_UNSUPPORTED\) -> /);
      assert.ok(sql.includes(target.enumInline));
      assert.ok(sql.includes(target.compositeInline));
      const diagnostics = unsupported(diagram);
      assert.equal(diagnostics.length, 3);
      assert.deepEqual(
        diagnostics.map((item) => [item.scope.typeKind, item.scope.typeName, item.severity]),
        [
          ["enum", "role_enum", "warning"],
          ["composite", "point_type", "warning"],
          ["domain", "Email address", "warning"],
        ],
      );
      assert.ok(diagnostics.every((item) => item.message.includes("falling back to inline")));
    });
  }

  it("postgres: explicit inline overrides imported defaults without an unsupported warning", () => {
    const diagram = makeTypes("postgres");
    diagram.enums[0].provenance = { origin: "imported", dialect: "postgres" };
    diagram.types[0].provenance = { origin: "imported", dialect: "postgres" };
    const native = toPostgres(diagram);
    assert.match(native, /CREATE TYPE "role_enum" AS ENUM/);
    assert.match(native, /CREATE TYPE "point_type" AS \(/);
    assert.match(native, /\[source: imported\/postgres, strategy: materialize\]/);
    assert.match(native, /inline domain "Email address" \[source: manual, strategy: inline\]/);
    assert.equal(unsupported(diagram).length, 0);

    setStrategy(diagram, "materialize");
    diagram.enums[0].materialization = "inline";
    diagram.types[0].materialization = "inline";
    const inline = toPostgres(diagram);
    assert.doesNotMatch(inline, /CREATE TYPE/);
    assert.match(inline, /CREATE DOMAIN "Email address"/);
    assert.match(inline, /inline enum "role_enum" \[source: imported\/postgres, strategy: inline\]/);
    assert.match(inline, /inline composite "point_type" \[source: imported\/postgres, strategy: inline\]/);
  });

  it("SQL import preserves PostgreSQL provenance and exports according to the target", () => {
    const source = [
      `CREATE TYPE "role_enum" AS ENUM ('admin', 'viewer');`,
      `CREATE TYPE "point_type" AS ("x" INTEGER, "y" INTEGER);`,
      `CREATE TABLE "people" ("role" "role_enum", "location" "point_type");`,
    ].join("\n");
    const native = importSQL(source, "postgres");
    assert.deepEqual(native.enums[0].provenance, { origin: "imported", dialect: "postgres" });
    assert.deepEqual(native.types[0].provenance, { origin: "imported", dialect: "postgres" });

    const nativeSql = toPostgres(native);
    assert.match(nativeSql, /CREATE TYPE "role_enum" AS ENUM/);
    assert.match(nativeSql, /CREATE TYPE "point_type" AS \(/);
    assert.match(nativeSql, /"role" "role_enum"/);
    assert.match(nativeSql, /"location" "point_type"/);

    // A cross-dialect target still knows the source of the native definitions
    // and reports the unsupported request once per definition.
    const portable = importSQL(source, "postgres", { targetDatabase: "mysql" });
    assert.deepEqual(portable.enums[0].provenance, { origin: "imported", dialect: "postgres" });
    assert.deepEqual(portable.types[0].provenance, { origin: "imported", dialect: "postgres" });
    assert.equal(unsupported(portable).length, 2);
    const portableSql = toMySQL(portable);
    assert.doesNotMatch(portableSql, /CREATE TYPE/);
    assert.match(portableSql, /inline enum "role_enum" \[source: imported\/postgres, strategy: materialize\] \(fallback from materialize: MATERIALIZATION_UNSUPPORTED\)/);
    assert.match(portableSql, /inline composite "point_type" \[source: imported\/postgres, strategy: materialize\] \(fallback from materialize: MATERIALIZATION_UNSUPPORTED\)/);
  });

  it("postgres preserves legacy array markers on native and inline declared columns", () => {
    const diagram = makeTypes("postgres");
    setStrategy(diagram, "materialize");
    for (const field of diagram.tables[0].fields) Object.assign(field, { isArray: true });
    const native = toPostgres(diagram);
    assert.match(native, /"role" "role_enum" ARRAY/);
    assert.match(native, /"location" "point_type" ARRAY/);
    assert.match(native, /"email" "Email address" ARRAY/);

    setStrategy(diagram, "inline");
    const inline = toPostgres(diagram);
    assert.ok(inline.includes(`"role" VARCHAR(7)[] CHECK("role" <@ ARRAY['admin', 'it''s ok']::VARCHAR(7)[])`));
    assert.match(inline, /"location" JSONB\[\]/);
    assert.match(inline, /"email" VARCHAR\(18\) ARRAY/);
  });

  it("F1: a PostgreSQL composite round-trip keeps nested references and type arguments", () => {
    const source = [
      `CREATE TYPE "person" AS (`,
      `  "m" "mood",`,
      `  "tags" VARCHAR(50),`,
      `  "score" NUMERIC(10,2),`,
      `  "home" "address"`,
      `);`,
      `CREATE TYPE "address" AS ("city" VARCHAR(40));`,
      `CREATE TYPE "mood" AS ENUM ('calm', 'focused');`,
      `CREATE TABLE "people" ("who" "person");`,
    ].join("\n");
    const imported = importSQL(source, "postgres");
    const person = imported.types.find((type) => type.name === "person");
    assert.ok(person);
    const [moodField, tags, score, home] = person.fields;
    assert.equal(moodField.type, "mood");
    assert.equal(tags.type, "VARCHAR");
    assert.equal(tags.length, 50);
    assert.equal((tags as { size?: unknown }).size, 50);
    assert.equal(score.type, "NUMERIC");
    assert.equal(score.precision, 10);
    assert.equal(score.scale, 2);
    assert.equal((score as { size?: unknown }).size, "10,2");
    assert.equal(home.type, "address");

    const native = toPostgres(imported);
    // Person was declared before both of its dependencies.
    assert.ok(native.indexOf('CREATE TYPE "address" AS (') >= 0);
    assert.ok(
      native.indexOf('CREATE TYPE "address" AS (') <
        native.indexOf('CREATE TYPE "person" AS ('),
    );
    assert.ok(
      native.includes(
        'CREATE TYPE "person" AS (\n\t"m" "mood",\n\t"tags" VARCHAR(50),\n\t"score" NUMERIC(10,2),\n\t"home" "address"\n);',
      ),
    );
    assert.ok(native.includes('"city" VARCHAR(40)'));
    assert.ok(native.includes('"who" "person"'));

    const mixed = importSQL(source, "postgres");
    for (const definition of mixed.enums) definition.materialization = "inline";
    const mixedSql = toPostgres(mixed);
    assert.ok(mixedSql.includes('"m" VARCHAR(7) /* inline enum mood */'));
    assert.ok(mixedSql.includes('"tags" VARCHAR(50)'));
    assert.ok(mixedSql.includes('"score" NUMERIC(10,2)'));

    for (const definition of [...imported.types, ...imported.enums]) {
      definition.materialization = "inline";
    }
    const inline = toPostgres(imported);
    assert.doesNotMatch(inline, /CREATE TYPE/);
    assert.doesNotMatch(inline, /\bBLOB\b/);
    assert.ok(
      inline.includes(
        'inline composite "person" [source: imported/postgres, strategy: inline] -> JSONB; fields: m mood, tags VARCHAR(50), score NUMERIC(10,2), home address',
      ),
    );
  });

  it("F1: every target dialect keeps nested names and type arguments in inline rendering", () => {
    const source = [
      `CREATE TYPE "person" AS (`,
      `  "m" "mood",`,
      `  "tags" VARCHAR(50),`,
      `  "score" NUMERIC(10,2),`,
      `  "home" "address"`,
      `);`,
      `CREATE TYPE "address" AS ("city" VARCHAR(40));`,
      `CREATE TYPE "mood" AS ENUM ('calm', 'focused');`,
      `CREATE TABLE "people" ("who" "person");`,
    ].join("\n");
    for (const target of TARGETS) {
      const diagram = importSQL(source, "postgres", { targetDatabase: target.db });
      for (const definition of [...diagram.types, ...diagram.enums]) {
        definition.materialization = "inline";
      }
      const sql = target.export(diagram);
      assert.ok(
        sql.includes("fields: m mood, tags "),
        `${target.db} lost a nested reference:\n${sql}`,
      );
      assert.match(
        sql,
        /fields: m mood, tags \S+\(50\), score \S+\(10,2\), home address/,
        `${target.db} lost a nested reference or type argument:\n${sql}`,
      );
      if (target.db === "postgres") {
        // Oracle's canonical affinity for VARCHAR is a BLOB; PostgreSQL has no
        // such fallback and must never turn a nested reference into one.
        assert.doesNotMatch(sql, /\bBLOB\b/);
      }
    }
  });

  it("F2: PostgreSQL emits materialized composites after all transitive dependencies", () => {
    const diagram = createEmptyDiagram({ database: "postgres" });
    diagram.types.push(
      {
        id: "type_person",
        name: "Person",
        materialization: "materialize",
        fields: [{ id: "home", name: "home", type: "Address" }],
      },
      {
        id: "type_address",
        name: "Address",
        materialization: "materialize",
        fields: [
          { id: "street", name: "street", type: "VARCHAR", length: 40 },
          { id: "geo", name: "geo", type: "Geo" },
        ],
      },
      {
        id: "type_geo",
        name: "Geo",
        materialization: "materialize",
        fields: [{ id: "lat", name: "lat", type: "NUMERIC", precision: 9, scale: 6 }],
      },
      {
        id: "type_unrelated",
        name: "Unrelated",
        materialization: "materialize",
        fields: [{ id: "x", name: "x", type: "INTEGER" }],
      },
    );
    const sql = toPostgres(diagram);
    const positions = ["Geo", "Address", "Person", "Unrelated"].map((name) =>
      sql.indexOf(`CREATE TYPE "${name}" AS (`),
    );
    assert.ok(positions.every((position) => position >= 0));
    assert.deepEqual([...positions].sort((a, b) => a - b), positions);
    assert.ok(sql.includes('\t"geo" "Geo"'));
    assert.ok(sql.includes('\t"street" VARCHAR(40)'));
    assert.ok(sql.includes('\t"lat" NUMERIC(9,6)'));
  });

  it("F2: a circular composite dependency reports the cycle instead of emitting invalid DDL", () => {
    const diagram = createEmptyDiagram({ database: "postgres" });
    diagram.types.push(
      {
        id: "type_person",
        name: "Person",
        materialization: "materialize",
        fields: [{ id: "home", name: "home", type: "Address" }],
      },
      {
        id: "type_address",
        name: "Address",
        materialization: "materialize",
        fields: [{ id: "owner", name: "owner", type: "Person" }],
      },
    );
    assert.throws(
      () => toPostgres(diagram),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /circular dependency/i);
        assert.ok(
          error.message.includes('"Person" -> "Address" -> "Person"'),
          error.message,
        );
        return true;
      },
    );

    const selfReferential = createEmptyDiagram({ database: "postgres" });
    selfReferential.types.push({
      id: "type_node",
      name: "Node",
      materialization: "materialize",
      fields: [{ id: "next", name: "next", type: "Node" }],
    });
    assert.throws(
      () => toPostgres(selfReferential),
      /circular dependency: "Node" -> "Node"/i,
    );
  });

  it("F3: MySQL and MariaDB escape backslashes, quotes and newlines in enum literals", () => {
    const values = ["plain", "C:\\temp", "it's", "line1\nline2", "trail\\"];
    for (const target of TARGETS) {
      const diagram = createEmptyDiagram({ database: target.db });
      diagram.enums.push({ id: "state_enum", name: "state_enum", values });
      diagram.tables.push({
        id: "events",
        name: "events",
        x: 0,
        y: 0,
        logical: { id: "l_events", name: "events", attributes: [] },
        fields: [
          {
            id: "state",
            name: "state",
            fieldType: { type: "state_enum" },
            fieldTypeSource: "explicit",
          },
        ],
      });
      const sql = target.export(diagram);
      const mysqlFamily = target.db === "mysql" || target.db === "mariadb";
      const expected = values
        .map((value) => {
          const standard = value.replace(/[']/g, "''");
          return `'${mysqlFamily ? standard.replace(/\\/g, "\\\\") : standard}'`;
        })
        .join(", ");
      assert.ok(
        sql.includes(mysqlFamily ? `ENUM(${expected})` : `IN (${expected})`),
        `${target.db} enum literal escaping mismatch:\n${sql}`,
      );
    }
  });

  it("F3: legacy MySQL/MariaDB ENUM values, defaults and comments use dialect escaping", () => {
    const values = ["plain", "C:\\temp", "it's", "line1\nline2", "trail\\"];
    for (const database of ["mysql", "mariadb"] as const) {
      const diagram = createEmptyDiagram({ database });
      const defaultValue = "C:\\temp\\it's\nnext";
      const fieldComment = "path C:\\tmp and it's fine";
      const tableComment = "It's on C:\\data\nnext";
      diagram.tables.push({
        id: "events",
        name: "events",
        x: 0,
        y: 0,
        logical: { id: "l_events", name: "events", attributes: [] },
        fields: [
          {
            id: "state",
            name: "state",
            fieldType: { type: "ENUM" },
            fieldTypeSource: "explicit",
            values,
          },
          {
            id: "note",
            name: "note",
            fieldType: { type: "VARCHAR", length: 120 },
            fieldTypeSource: "explicit",
            default: defaultValue,
            comment: fieldComment,
          },
        ],
        comment: tableComment,
      });
      const sql = database === "mysql" ? toMySQL(diagram) : toMariadb(diagram);
      const literal = (value: string) =>
        `'${value.replace(/'/g, "''").replace(/\\/g, "\\\\")}'`;
      const expectedValues = values.map(literal).join(", ");
      assert.ok(sql.includes(`\`state\` ENUM(${expectedValues})`), sql);
      assert.ok(sql.includes(`DEFAULT ${literal(defaultValue)}`), sql);
      assert.ok(sql.includes(`COMMENT ${literal(fieldComment)}`), sql);
      assert.ok(sql.includes(`COMMENT=${literal(tableComment)}`), sql);
      // The emitted bytes contain two backslashes for each literal backslash.
      assert.ok(sql.includes("'C:\\\\temp\\\\it''s\nnext'"), sql);
    }
  });

  it("F3: PostgreSQL native ENUM keeps backslashes literal and doubles quotes", () => {
    const diagram = createEmptyDiagram({ database: "postgres" });
    const values = ["plain", "C:\\temp", "it's", "line1\nline2", "trail\\"];
    diagram.enums.push({
      id: "state_enum",
      name: "state_enum",
      values,
      materialization: "materialize",
    });
    const sql = toPostgres(diagram);
    const expected = values
      .map((value) => `'${value.replace(/'/g, "''")}'`)
      .join(",\n\t");
    assert.ok(
      sql.includes(`CREATE TYPE "state_enum" AS ENUM (\n\t${expected}\n);`),
      sql,
    );
    assert.ok(sql.includes("'C:\\temp'" ), sql);
  });
});
