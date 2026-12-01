import type { Diagram } from "../models/diagram.ts";
import type { Field } from "../models/field.ts";
import type { TypeMetadata } from "./dialect-meta.ts";
import type { TypeNameResolver } from "./postgres-types.ts";
import {
  escapeQuotes,
  exportFieldComment,
  exportLogicalNameComment,
  fieldSizeSuffix,
  getFkColumnNames,
  indexColumnList,
  primaryKeyFragment,
  uniqueConstraintClause,
} from "./shared.ts";
import { buildTypeNameResolver, materialiseCustomType } from "./postgres-types.ts";
import { appendViews } from "./views.ts";

const postgresMetadata: Record<string, TypeMetadata> = {
  SMALLINT: { isSized: false, hasPrecision: false, hasCheck: true },
  INTEGER: { isSized: false, hasPrecision: false, hasCheck: true },
  BIGINT: { isSized: false, hasPrecision: false, hasCheck: true },
  DECIMAL: { isSized: false, hasPrecision: true, hasCheck: true },
  NUMERIC: { isSized: false, hasPrecision: true, hasCheck: true },
  REAL: { isSized: false, hasPrecision: true, hasCheck: true },
  "DOUBLE PRECISION": { isSized: false, hasPrecision: true, hasCheck: true },
  SMALLSERIAL: { isSized: false, hasPrecision: false, hasCheck: true },
  SERIAL: { isSized: false, hasPrecision: false, hasCheck: true },
  BIGSERIAL: { isSized: false, hasPrecision: false, hasCheck: true },
  MONEY: { isSized: false, hasPrecision: true, hasCheck: true },
  CHAR: { isSized: true, hasPrecision: false, hasCheck: true, hasQuotes: true },
  VARCHAR: {
    isSized: true,
    hasPrecision: false,
    hasCheck: true,
    hasQuotes: true,
  },
  TEXT: { isSized: false, hasPrecision: false, hasCheck: true, hasQuotes: true },
  BYTEA: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
  DATE: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
  TIME: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
  TIMETZ: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
  TIMESTAMP: {
    isSized: false,
    hasPrecision: false,
    hasCheck: false,
    hasQuotes: true,
  },
  TIMESTAMPTZ: {
    isSized: false,
    hasPrecision: false,
    hasCheck: false,
    hasQuotes: true,
  },
  INTERVAL: {
    isSized: false,
    hasPrecision: false,
    hasCheck: false,
    hasQuotes: true,
  },
  BOOLEAN: {
    isSized: false,
    hasPrecision: false,
    hasCheck: false,
    hasQuotes: false,
  },
  POINT: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: false },
  LINE: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: false },
  LSEG: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: false },
  BOX: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
  PATH: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
  POLYGON: {
    isSized: false,
    hasPrecision: false,
    hasCheck: false,
    hasQuotes: true,
  },
  CIRCLE: {
    isSized: false,
    hasPrecision: false,
    hasCheck: false,
    hasQuotes: true,
  },
  CIDR: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
  INET: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
  MACADDR: {
    isSized: false,
    hasPrecision: false,
    hasCheck: false,
    hasQuotes: true,
  },
  MACADDR8: {
    isSized: false,
    hasPrecision: false,
    hasCheck: false,
    hasQuotes: true,
  },
  BIT: { isSized: true, hasPrecision: false, hasCheck: true, hasQuotes: false },
  VARBIT: {
    isSized: true,
    hasPrecision: false,
    hasCheck: true,
    hasQuotes: false,
  },
  VECTOR: { isSized: true, hasPrecision: false, hasCheck: true, hasQuotes: true },
  HALFVEC: { isSized: true, hasPrecision: false, hasCheck: true, hasQuotes: true },
  SPARSEVEC: {
    isSized: true,
    hasPrecision: false,
    hasCheck: true,
    hasQuotes: true,
  },
  TSVECTOR: {
    isSized: false,
    hasPrecision: false,
    hasCheck: false,
    hasQuotes: false,
  },
  TSQUERY: {
    isSized: false,
    hasPrecision: false,
    hasCheck: false,
    hasQuotes: false,
  },
  JSON: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
  JSONB: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
  UUID: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
  XML: { isSized: false, hasPrecision: false, hasCheck: false, hasQuotes: true },
};

function getPostgresTypeMetadata(type: string): TypeMetadata | undefined {
  return postgresMetadata[type.toUpperCase()];
}

function quoteIdentifier(s: string): string {
  return `"${s}"`;
}

function isKeyword(str: string): boolean {
  const keywords = new Set([
    "NULL",
    "TRUE",
    "FALSE",
    "CURRENT_TIMESTAMP",
    "CURRENT_DATE",
    "CURRENT_TIME",
    "NOW",
  ]);
  return keywords.has(str.toUpperCase());
}

function isFunction(str: string): boolean {
  return /\w+\([^)]*\)$/.test(str);
}

function parseDefault(field: Field): string | number | boolean | undefined {
  if (typeof field.default !== "string") {
    return field.default;
  }

  const typeInfo = getPostgresTypeMetadata(field.fieldType.type);
  if (
    isFunction(field.default) ||
    isKeyword(field.default) ||
    (typeInfo && typeInfo.hasQuotes === false)
  ) {
    return field.default;
  }

  return `'${escapeQuotes(field.default)}'`;
}

function parseType(field: Field, resolve: TypeNameResolver): string {
  const declared = resolve(field.fieldType.type);
  let res = declared ? quoteIdentifier(declared) : field.fieldType.type;

  const meta = getPostgresTypeMetadata(field.fieldType.type);
  if (!declared && (meta?.isSized || meta?.hasPrecision)) {
    res += fieldSizeSuffix(field.fieldType);
  }

  if ((field as { isArray?: boolean }).isArray) {
    res += " ARRAY";
  }

  return res;
}

function tablesToPostgres(diagram: Diagram): string {
  const resolve = buildTypeNameResolver(diagram, (name) =>
    getPostgresTypeMetadata(name) !== undefined,
  );

  const enumStatements = diagram.enums
    .map(
      (e) =>
        `CREATE TYPE ${quoteIdentifier(e.name)} AS ENUM (\n${e.values
          .map((v) => `\t'${escapeQuotes(String(v))}'`)
          .join(",\n")}\n);\n`,
    )
    .join("\n");

  // The custom types of the diagram are materialised here, and only here:
  // Postgres is the one dialect that knows a composite type. A type that a
  // column names is written with the quoted name of the type, so a name that
  // is not a bare lower case identifier survives the round trip.
  // Ruling (2026-11-08, see progress.md): the materialisation stays
  // unconditional until spec §8 lands — the inline-expansion machinery and
  // the origin markers are §8 deliverables, and §9 rewires every dialect
  // onto the strategy path, so nothing here anticipates it.
  const typeStatements = diagram.types
    .map((type) => materialiseCustomType(type, resolve))
    .join("\n\n");

  const tableStatements = diagram.tables
    .map((table) => {
      const inheritsClause =
        Array.isArray(table.inherits) && table.inherits.length > 0
          ? `\n) INHERITS (${table.inherits.map((parent) => quoteIdentifier(parent)).join(", ")})`
          : "\n)";

      const fieldDefinitions = table.fields
        .map(
          (field) =>
            `${exportLogicalNameComment(table, field)}${exportFieldComment(field.comment ?? "")}\t${quoteIdentifier(
              field.name,
            )} ${parseType(field, resolve)}${field.notNull ? " NOT NULL" : ""}${
              field.unique ? " UNIQUE" : ""
            }${field.increment ? " GENERATED BY DEFAULT AS IDENTITY" : ""}${
              String(field.default ?? "").trim()
                ? ` DEFAULT ${parseDefault(field)}`
                : ""
            }${
              field.check && getPostgresTypeMetadata(field.fieldType.type)?.hasCheck
                ? ` CHECK(${field.check})`
                : ""
            }`,
        )
        .join(",\n");

      const primaryKeyClause = primaryKeyFragment(table, quoteIdentifier);

      const uniqueClause = uniqueConstraintClause(table, quoteIdentifier);

      const commentStatements = [
        table.comment?.trim()
          ? `COMMENT ON TABLE ${quoteIdentifier(table.name)} IS '${escapeQuotes(table.comment)}';`
          : "",
        ...table.fields.map((field) =>
          field.comment?.trim()
            ? `COMMENT ON COLUMN ${quoteIdentifier(table.name)}.${quoteIdentifier(field.name)} IS '${escapeQuotes(field.comment)}';`
            : "",
        ),
      ]
        .filter(Boolean)
        .join("\n");

      const indexStatements = (table.indices ?? [])
        .map(
          (i) =>
            `CREATE ${i.unique ? "UNIQUE " : ""}INDEX ${quoteIdentifier(i.name)}\nON ${quoteIdentifier(table.name)} (${indexColumnList(table, i, quoteIdentifier)});`,
        )
        .join("\n");

      return [
        `CREATE TABLE IF NOT EXISTS ${quoteIdentifier(table.name)} (\n${fieldDefinitions}${primaryKeyClause}${uniqueClause}${inheritsClause};`,
        commentStatements,
        indexStatements,
      ]
        .filter(Boolean)
        .join("\n\n");
    })
    .join("\n\n");

  const foreignKeyStatements = diagram.relationships
    .map((r) => {
      const startTable = diagram.tables.find((t) => t.id === r.startTableId);
      const endTable = diagram.tables.find((t) => t.id === r.endTableId);

      if (!startTable || !endTable) return "";

      const { startColumns, endColumns } = getFkColumnNames(
        r,
        startTable,
        endTable,
      );
      if (startColumns.some((c) => !c) || endColumns.some((c) => !c))
        return "";

      return `ALTER TABLE ${quoteIdentifier(startTable.name)}\nADD FOREIGN KEY(${startColumns
        .map((c) => quoteIdentifier(String(c)))
        .join(", ")}) REFERENCES ${quoteIdentifier(endTable.name)}(${endColumns
        .map((c) => quoteIdentifier(String(c)))
        .join(", ")})\nON UPDATE ${r.updateConstraint?.toUpperCase() ?? "NO ACTION"} ON DELETE ${r.deleteConstraint?.toUpperCase() ?? "NO ACTION"};`;
    })
    .filter(Boolean)
    .join("\n");

  return [enumStatements, typeStatements, tableStatements, foreignKeyStatements]
    .map((s) => s.trim())
    .filter(Boolean)
    .join("\n\n");
}

export function toPostgres(diagram: Diagram): string {
  return appendViews(tablesToPostgres(diagram), diagram);
}
