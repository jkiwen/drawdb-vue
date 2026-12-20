import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { createEmptyDiagram } from "../models/diagram.ts";
import type { DatabaseType, Diagram } from "../models/diagram.ts";
import type { Index, IndexType } from "../models/keys.ts";
import type { Table } from "../models/table.ts";
import { importSQL } from "../sql/import/index.ts";
import {
  exportSQL,
  exportSQLWithDiagnostics,
  renderSql,
  SQL_DIALECT_CAPABILITIES,
  toGeneric,
  toMariadb,
  toMssql,
  toMySQL,
  toOracleSql,
  toPostgres,
  toSqlite,
  type SqlExportDiagnostic,
  type SqlExportDiagnosticCode,
  type SqlExportOptions,
} from "./index.ts";

const DATABASES: DatabaseType[] = [
  "mysql",
  "mariadb",
  "postgres",
  "sqlite",
  "mssql",
  "oraclesql",
  "generic",
];
const ALL_INDEX_TYPES: IndexType[] = [
  "btree",
  "hash",
  "gist",
  "gin",
  "brin",
  "fulltext",
  "spatial",
];

const exporters: Record<
  DatabaseType,
  (diagram: Diagram, options?: SqlExportOptions) => string
> = {
  mysql: toMySQL,
  mariadb: toMariadb,
  postgres: toPostgres,
  sqlite: toSqlite,
  mssql: toMssql,
  oraclesql: toOracleSql,
  generic: toGeneric,
};

function makeDiagram(database: DatabaseType, index?: Partial<Index>): Diagram {
  const diagram = createEmptyDiagram({ database, title: "orders" });
  const text = database === "oraclesql" ? "VARCHAR2" : "TEXT";
  const longText = database === "oraclesql" ? "VARCHAR2" : "VARCHAR";
  const fields: Table["fields"] = [
    {
      id: "f_id",
      name: "id",
      fieldType: { type: "INTEGER" },
      fieldTypeSource: "mapped",
      notNull: true,
    },
    {
      id: "f_alpha",
      name: "alpha",
      fieldType: {
        type: database === "sqlite" ? "TEXT" : longText,
        length: 40,
      },
      fieldTypeSource: "mapped",
      notNull: true,
    },
    {
      id: "f_zeta",
      name: "zeta",
      fieldType: { type: "INTEGER" },
      fieldTypeSource: "mapped",
      notNull: true,
    },
    {
      id: "f_note",
      name: "note",
      fieldType: { type: text, length: 20 },
      fieldTypeSource: "mapped",
    },
  ];
  const table: Table = {
    id: "t_orders",
    name: "orders",
    logical: { id: "l_orders", name: "orders", attributes: [] },
    x: 0,
    y: 0,
    fields,
  };
  if (index) {
    table.indices = [
      {
        id: 0,
        name: "idx_orders_rich",
        unique: false,
        columns: [{ fieldId: "f_alpha" }],
        ...index,
      },
    ];
  }
  diagram.tables = [table];
  return diagram;
}

const RICH_INDEX: Partial<Index> = {
  name: "idx_orders_rich",
  unique: true,
  type: "btree",
  columns: [
    { fieldId: "f_alpha", expression: "lower(alpha)", order: "desc" },
    { fieldId: "f_zeta", order: "asc" },
  ],
  where: "zeta > 0 AND lower(note) = 'x'",
  include: ["f_note"],
};

const RICH_CODES: Record<DatabaseType, SqlExportDiagnosticCode[]> = {
  mysql: ["INDEX_WHERE_UNSUPPORTED", "INDEX_INCLUDE_UNSUPPORTED"],
  mariadb: [
    "INDEX_EXPRESSION_UNSUPPORTED",
    "INDEX_WHERE_UNSUPPORTED",
    "INDEX_INCLUDE_UNSUPPORTED",
  ],
  postgres: [],
  sqlite: ["INDEX_INCLUDE_UNSUPPORTED"],
  mssql: ["INDEX_EXPRESSION_UNSUPPORTED"],
  oraclesql: ["INDEX_WHERE_UNSUPPORTED", "INDEX_INCLUDE_UNSUPPORTED"],
  generic: [
    "INDEX_EXPRESSION_UNSUPPORTED",
    "INDEX_WHERE_UNSUPPORTED",
    "INDEX_INCLUDE_UNSUPPORTED",
  ],
};

interface RoundtripColumn {
  order: "asc" | "desc";
  expression?: string;
  field?: string;
}

interface RoundtripExpectation {
  type?: IndexType;
  columns: [RoundtripColumn, RoundtripColumn];
  where?: string;
  include?: boolean;
}

const RICH_ROUNDTRIP: Record<DatabaseType, RoundtripExpectation> = {
  mysql: {
    type: "btree",
    columns: [
      { order: "desc", expression: "lower(alpha)" },
      { order: "asc", field: "zeta" },
    ],
  },
  mariadb: {
    type: "btree",
    columns: [
      { order: "desc", field: "alpha" },
      { order: "asc", field: "zeta" },
    ],
  },
  postgres: {
    type: "btree",
    columns: [
      { order: "desc", expression: "lower(alpha)" },
      { order: "asc", field: "zeta" },
    ],
    where: RICH_INDEX.where,
    include: true,
  },
  sqlite: {
    columns: [
      { order: "desc", expression: "lower(alpha)" },
      { order: "asc", field: "zeta" },
    ],
    where: RICH_INDEX.where,
  },
  mssql: {
    columns: [
      { order: "desc", field: "alpha" },
      { order: "asc", field: "zeta" },
    ],
    where: RICH_INDEX.where,
    include: true,
  },
  oraclesql: {
    columns: [
      { order: "desc", expression: "lower(alpha)" },
      { order: "asc", field: "zeta" },
    ],
  },
  generic: {
    columns: [
      { order: "desc", field: "alpha" },
      { order: "asc", field: "zeta" },
    ],
  },
};

describe("SQL dialect adapter capability matrix (P1b)", () => {
  it("publishes the index capabilities for all seven dialects", () => {
    assert.deepEqual(SQL_DIALECT_CAPABILITIES, {
      mysql: {
        index: {
          partial: false,
          include: false,
          expression: true,
          indexTypes: ["btree", "hash", "fulltext", "spatial"],
          uniqueIndexTypes: ["btree", "hash"],
        },
      },
      mariadb: {
        index: {
          partial: false,
          include: false,
          expression: false,
          indexTypes: ["btree", "hash", "fulltext", "spatial"],
          uniqueIndexTypes: ["btree", "hash"],
        },
      },
      postgres: {
        index: {
          partial: true,
          include: true,
          expression: true,
          indexTypes: ["btree", "hash", "gist", "gin", "brin"],
          uniqueIndexTypes: ["btree", "hash", "gist", "gin", "brin"],
        },
      },
      sqlite: {
        index: {
          partial: true,
          include: false,
          expression: true,
          indexTypes: ["btree"],
          uniqueIndexTypes: ["btree"],
        },
      },
      mssql: {
        index: {
          partial: true,
          include: true,
          expression: false,
          indexTypes: ["btree"],
          uniqueIndexTypes: ["btree"],
        },
      },
      oraclesql: {
        index: {
          partial: false,
          include: false,
          expression: true,
          indexTypes: ["btree"],
          uniqueIndexTypes: ["btree"],
        },
      },
      generic: {
        index: {
          partial: false,
          include: false,
          expression: false,
          indexTypes: ["btree"],
          uniqueIndexTypes: ["btree"],
        },
      },
    });
  });

  it("renders every supported feature or warns and falls back for each dialect", () => {
    const fragments: Record<
      DatabaseType,
      { contains: string[]; omits: string[] }
    > = {
      mysql: {
        contains: [
          "CREATE UNIQUE INDEX `idx_orders_rich` USING BTREE",
          "((lower(alpha)) DESC, `zeta` ASC)",
        ],
        omits: ["WHERE zeta", "INCLUDE"],
      },
      mariadb: {
        contains: [
          "CREATE UNIQUE INDEX `idx_orders_rich` USING BTREE",
          "(`alpha` DESC, `zeta` ASC)",
        ],
        omits: ["lower(alpha)", "WHERE zeta", "INCLUDE"],
      },
      postgres: {
        contains: [
          'CREATE UNIQUE INDEX "idx_orders_rich"',
          'USING BTREE ((lower(alpha)) DESC, "zeta" ASC)',
          'INCLUDE ("note") WHERE zeta > 0 AND lower(note) = \'x\'',
        ],
        omits: [],
      },
      sqlite: {
        contains: [
          'ON "orders" (lower(alpha) DESC, "zeta" ASC)',
          "WHERE zeta > 0 AND lower(note) = 'x'",
        ],
        omits: ["INCLUDE", "USING"],
      },
      mssql: {
        contains: [
          "ON [orders] ([alpha] DESC, [zeta] ASC)",
          "INCLUDE ([note]) WHERE zeta > 0 AND lower(note) = 'x'",
        ],
        omits: ["lower(alpha)", "USING"],
      },
      oraclesql: {
        contains: ['ON "orders" (lower(alpha) DESC, "zeta" ASC)'],
        omits: ["WHERE zeta", "INCLUDE", "USING"],
      },
      generic: {
        contains: ['ON "orders" ("alpha" DESC, "zeta" ASC)'],
        omits: ["lower(alpha)", "WHERE zeta", "INCLUDE", "USING"],
      },
    };

    for (const database of DATABASES) {
      const diagram = makeDiagram(database, RICH_INDEX);
      const result = exportSQLWithDiagnostics(diagram);
      assert.deepEqual(
        result.diagnostics.map((diagnostic) => diagnostic.code),
        RICH_CODES[database],
        `${database} diagnostics`,
      );
      for (const diagnostic of result.diagnostics) {
        assert.equal(diagnostic.severity, "warning");
        assert.equal(diagnostic.dialect, database);
        assert.equal(diagnostic.table, "orders");
        assert.equal(diagnostic.index, "idx_orders_rich");
        assert.match(
          diagnostic.message,
          new RegExp(`^${database} cannot export ${diagnostic.feature} index semantics`),
        );
      }
      for (const fragment of fragments[database].contains) {
        assert.ok(result.sql.includes(fragment), `${database} prints ${fragment}`);
      }
      for (const fragment of fragments[database].omits) {
        assert.ok(!result.sql.includes(fragment), `${database} omits ${fragment}`);
      }

      const imported = importSQL(result.sql, database);
      const table = imported.tables.find((entry) => entry.name === "orders");
      assert.ok(table, `${database} imports its orders table`);
      assert.equal(table.indices?.length, 1);
      const index = table.indices![0];
      const expected = RICH_ROUNDTRIP[database];
      assert.equal(index.name, "idx_orders_rich");
      assert.equal(index.unique, true);
      assert.equal(index.type, expected.type, `${database} method`);
      assert.equal(index.columns.length, 2);
      expected.columns.forEach((column, position) => {
        const actual = index.columns[position];
        assert.equal(actual.order, column.order);
        assert.equal(actual.expression, column.expression);
        if (column.field) {
          assert.equal(
            actual.fieldId,
            table.fields.find((field) => field.name === column.field)?.id,
          );
        }
      });
      assert.equal(index.where, expected.where, `${database} predicate`);
      assert.deepEqual(
        index.include,
        expected.include
          ? [table.fields.find((field) => field.name === "note")?.id]
          : undefined,
        `${database} included columns`,
      );
    }
  });

  it("round-trips every supported access method through its importer", () => {
    for (const database of DATABASES) {
      const capabilities = SQL_DIALECT_CAPABILITIES[database].index;
      for (const type of capabilities.indexTypes) {
        const result = exportSQLWithDiagnostics(
          makeDiagram(database, { name: `idx_${type}`, type }),
        );
        assert.deepEqual(result.diagnostics, [], `${database}/${type}`);
        const sql = result.sql;
        if (type === "fulltext" || type === "spatial") {
          assert.match(sql, new RegExp(`CREATE ${type.toUpperCase()} INDEX`));
        } else if (
          database === "mysql" ||
          database === "mariadb" ||
          database === "postgres"
        ) {
          assert.match(sql, new RegExp(`USING ${type.toUpperCase()}`));
        } else {
          assert.doesNotMatch(sql, /USING/);
        }
        const imported = importSQL(sql, database);
        const importedIndex = imported.tables.find(
          (table) => table.name === "orders",
        )?.indices?.[0];
        assert.ok(importedIndex, `${database}/${type} imports`);
        const implicitDefault =
          type === "btree" && !["mysql", "mariadb", "postgres"].includes(database);
        assert.equal(
          importedIndex.type,
          implicitDefault ? undefined : type,
          `${database}/${type} restores the access method`,
        );
      }
    }
  });

  it("falls back to the default method for every unsupported index type", () => {
    for (const database of DATABASES) {
      const supported = SQL_DIALECT_CAPABILITIES[database].index.indexTypes;
      for (const type of ALL_INDEX_TYPES.filter((entry) => !supported.includes(entry))) {
        const result = exportSQLWithDiagnostics(
          makeDiagram(database, { name: "idx_fallback", type }),
        );
        assert.deepEqual(
          result.diagnostics.map((diagnostic) => diagnostic.code),
          ["INDEX_TYPE_UNSUPPORTED"],
          `${database}/${type}`,
        );
        assert.equal(result.diagnostics[0].feature, "type");
        assert.equal(result.diagnostics[0].value, type);
        assert.match(result.sql, /CREATE (?:UNIQUE )?INDEX/);
        assert.doesNotMatch(result.sql, new RegExp(`USING\\s+${type}`, "i"));
        if (type === "fulltext" || type === "spatial") {
          assert.doesNotMatch(result.sql, new RegExp(`${type.toUpperCase()} INDEX`));
        }
      }
    }
  });

  it("uses the referenced field as an expression stand-in, or the first field if it is gone", () => {
    const quoting: Array<[DatabaseType, (name: string) => string]> = [
      ["mariadb", (name) => `\`${name}\``],
      ["mssql", (name) => `[${name}]`],
      ["generic", (name) => `"${name}"`],
    ];
    for (const [database, quote] of quoting) {
      const withField = exportSQLWithDiagnostics(
        makeDiagram(database, {
          columns: [{ fieldId: "f_zeta", expression: "lower(alpha)" }],
        }),
      );
      assert.deepEqual(
        withField.diagnostics.map((diagnostic) => diagnostic.code),
        ["INDEX_EXPRESSION_UNSUPPORTED"],
      );
      assert.ok(
        withField.sql.includes(
          `ON ${quote("orders")} (${quote("zeta")})`,
        ),
        `${database} keeps the referenced stand-in field`,
      );

      const missingField = exportSQLWithDiagnostics(
        makeDiagram(database, {
          columns: [{ fieldId: "f_missing", expression: "lower(alpha)" }],
        }),
      );
      assert.ok(
        missingField.sql.includes(`ON ${quote("orders")} (${quote("id")})`),
        `${database} falls back to the first field`,
      );
    }
  });

  it("forwards diagnostics through fixed-dialect wrappers, exportSQL and renderSql", () => {
    for (const database of DATABASES) {
      const diagram = makeDiagram(database, RICH_INDEX);
      const direct = exportSQLWithDiagnostics(diagram);
      const viaWrapper: SqlExportDiagnosticCode[] = [];
      const wrapperSql = exporters[database](diagram, {
        onDiagnostic: (diagnostic) => {
          assert.equal(diagnostic.dialect, database);
          viaWrapper.push(diagnostic.code);
        },
      });
      assert.equal(wrapperSql, direct.sql);
      assert.deepEqual(viaWrapper, RICH_CODES[database]);

      const viaExportSQL: SqlExportDiagnostic[] = [];
      assert.equal(
        exportSQL(diagram, {
          onDiagnostic: (diagnostic) => viaExportSQL.push(diagnostic),
        }),
        direct.sql,
      );
      assert.deepEqual(viaExportSQL, direct.diagnostics);

      const generic = makeDiagram("generic", RICH_INDEX);
      const rendered = renderSql(generic, database);
      const explicit = exportSQLWithDiagnostics({ ...generic, database });
      assert.deepEqual(rendered.diagnostics, direct.diagnostics);
      assert.equal(rendered.sql, explicit.sql);
    }
  });

  it("keeps the sqlHeader prefix and report callback in the diagnostics entry point", () => {
    const diagram = makeDiagram("mysql", RICH_INDEX);
    diagram.sqlHeader = "  -- generated by drawDB  \n";
    const seen: SqlExportDiagnostic[] = [];
    const result = exportSQLWithDiagnostics(diagram, {
      onDiagnostic: (diagnostic) => seen.push(diagnostic),
    });
    assert.equal(
      result.sql,
      `-- generated by drawDB\n\n${toMySQL(diagram)}`,
    );
    assert.deepEqual(seen, result.diagnostics);
    assert.deepEqual(
      seen.map((diagnostic) => diagnostic.code),
      RICH_CODES.mysql,
    );
  });

  it("preserves legacy MariaDB type capabilities and PostgreSQL/generic default quoting", () => {
    const mariadb = createEmptyDiagram({ database: "mariadb" });
    mariadb.tables = [
      {
        id: "t_legacy",
        name: "legacy",
        logical: { id: "l_legacy", name: "legacy", attributes: [] },
        x: 0,
        y: 0,
        fields: [
          {
            id: "f_int",
            name: "native_int",
            fieldType: { type: "INT", length: 10 },
            fieldTypeSource: "mapped",
            check: "native_int > 0",
          },
          {
            id: "f_integer",
            name: "alias_integer",
            fieldType: { type: "INTEGER", length: 10 },
            fieldTypeSource: "mapped",
            check: "alias_integer > 0",
          },
        ],
      },
    ];
    const mariadbLines = toMariadb(mariadb).split("\n");
    const nativeInt = mariadbLines.find((line) => line.includes("`native_int`"));
    const aliasInteger = mariadbLines.find((line) => line.includes("`alias_integer`"));
    assert.ok(
      nativeInt
        ?.replace(/,$/, "")
        .trimEnd()
        .endsWith("`native_int` INT(10) CHECK(native_int > 0)"),
    );
    assert.ok(
      aliasInteger?.replace(/,$/, "").trimEnd().endsWith("`alias_integer` INTEGER"),
    );

    for (const database of ["postgres", "generic"] as const) {
      const diagram = createEmptyDiagram({ database });
      diagram.tables = [
        {
          id: "t_defaults",
          name: "defaults",
          logical: { id: "l_defaults", name: "defaults", attributes: [] },
          x: 0,
          y: 0,
          fields: [
            {
              id: "f_integer",
              name: "quantity",
              fieldType: { type: "INTEGER" },
              fieldTypeSource: "mapped",
              default: "5",
            },
            {
              id: "f_decimal",
              name: "price",
              fieldType: { type: "DECIMAL" },
              fieldTypeSource: "mapped",
              default: "5.25",
            },
            {
              id: "f_text",
              name: "label",
              fieldType: { type: "VARCHAR", length: 20 },
              fieldTypeSource: "mapped",
              default: "new",
            },
          ],
        },
      ];
      // Both dialects share the legacy quote-string default rule.
      const sql = exportSQL(diagram);
      assert.match(sql, /quantity" INTEGER DEFAULT '5'/);
      assert.match(sql, /price" DECIMAL DEFAULT '5\.25'/);
      assert.match(sql, /label" VARCHAR\(20\) DEFAULT 'new'/);
    }
  });

  it("keeps index comments as portable SQL line comments without breaking round-trip", () => {
    for (const database of DATABASES) {
      const diagram = makeDiagram(database, {
        ...RICH_INDEX,
        comment: "  business key\r\n\tlookup's index  ",
      });
      const result = exportSQLWithDiagnostics(diagram);
      assert.ok(
        result.sql.includes("-- business key\n-- \tlookup's index\nCREATE "),
        `${database} prints its index comment`,
      );
      const imported = importSQL(result.sql, database);
      const table = imported.tables.find((candidate) => candidate.name === "orders");
      assert.ok(table?.indices?.length, `${database} still imports the commented index`);
      assert.equal(table.indices[0].name, "idx_orders_rich");
      assert.equal(table.indices[0].unique, true);
    }
  });

  it("diagnoses UNIQUE fulltext/spatial indexes in MySQL and MariaDB and drops only uniqueness", () => {
    for (const database of ["mysql", "mariadb"] as const) {
      for (const type of ["fulltext", "spatial"] as const) {
        const diagram = makeDiagram(database, {
          name: "idx_orders_search",
          unique: true,
          type,
        });
        const result = exportSQLWithDiagnostics(diagram);
        assert.equal(result.diagnostics.length, 1, `${database}/${type}`);
        const [diagnostic] = result.diagnostics;
        assert.equal(diagnostic.code, "INDEX_UNIQUE_UNSUPPORTED");
        assert.equal(diagnostic.feature, "unique");
        assert.equal(diagnostic.value, `${type.toUpperCase()} UNIQUE`);
        assert.match(diagnostic.message, /non-unique/);
        assert.doesNotMatch(result.sql, /CREATE UNIQUE/i);
        assert.ok(
          result.sql.includes(`CREATE ${type.toUpperCase()} INDEX`),
          `${database}/${type} keeps the method in a legal CREATE INDEX`,
        );

        const imported = importSQL(result.sql, database);
        const index = imported.tables[0].indices?.[0];
        assert.equal(index?.name, "idx_orders_search");
        assert.equal(index?.unique, false);
        assert.equal(index?.type, type);
      }

      for (const type of ["btree", "hash"] as const) {
        const result = exportSQLWithDiagnostics(
          makeDiagram(database, {
            name: "idx_orders_lookup",
            unique: true,
            type,
          }),
        );
        assert.deepEqual(result.diagnostics, []);
        assert.match(result.sql, /CREATE UNIQUE INDEX/);
      }
    }
  });
});
