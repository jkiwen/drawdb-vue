import type { DatabaseType, Diagram } from "../models/diagram.ts";
import type { Field } from "../models/field.ts";
import { keyColumns, type Index, type IndexType } from "../models/keys.ts";
import type { Table } from "../models/table.ts";
import type { TypeMetadata } from "./dialect-meta.ts";
import { getTypeMetadata } from "./dialect-meta.ts";
import { createDeclaredTypeRenderer } from "./declared-types.ts";
import {
  escapeSqliteBlockComment,
  escapeQuotes,
  escapeSqlString,
  exportFieldComment,
  exportLogicalNameComment,
  exportSqliteFieldComment,
  fieldSizeSuffix,
  getFkColumnNames,
  getInlineFK,
  isFunction,
  isKeyword,
  parseDefault as parseSharedDefault,
  primaryKeyFragment,
  uniqueConstraintClause,
} from "./shared.ts";
import { appendViews } from "./views.ts";

/** Stable codes for index semantics a dialect cannot express. */
export type SqlExportDiagnosticCode =
  | "INDEX_WHERE_UNSUPPORTED"
  | "INDEX_INCLUDE_UNSUPPORTED"
  | "INDEX_TYPE_UNSUPPORTED"
  | "INDEX_EXPRESSION_UNSUPPORTED"
  | "INDEX_UNIQUE_UNSUPPORTED";

export type SqlIndexFeature =
  | "where"
  | "include"
  | "type"
  | "expression"
  | "unique";

export interface SqlExportDiagnostic {
  code: SqlExportDiagnosticCode;
  severity: "warning";
  dialect: DatabaseType;
  table: string;
  index: string;
  feature: SqlIndexFeature;
  value: string;
  message: string;
}

export interface SqlIndexCapabilities {
  /** Partial indexes (`WHERE`). */
  partial: boolean;
  /** Non-key columns (`INCLUDE`). */
  include: boolean;
  /** Functional/expression key parts instead of a plain column. */
  expression: boolean;
  /** Index access methods that have a faithful spelling in this dialect. */
  indexTypes: readonly IndexType[];
  /**
   * Methods that may carry UNIQUE. MySQL/MariaDB FULLTEXT and SPATIAL indexes
   * cannot be unique; a requested UNIQUE is diagnosed and safely dropped.
   */
  uniqueIndexTypes: readonly IndexType[];
}

export interface SqlDialectCapabilities {
  index: SqlIndexCapabilities;
}

/**
 * The index capability matrix shared by the seven exporters.
 *
 * `btree` is the implicit structure of SQLite, T-SQL, Oracle and the portable
 * dialect, so an explicit `btree` needs no clause there. MySQL/MariaDB spell
 * it with `USING`, while PostgreSQL spells every method with `USING`.
 */
export const SQL_DIALECT_CAPABILITIES: Record<
  DatabaseType,
  SqlDialectCapabilities
> = {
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
};

export interface SqlExportResult {
  sql: string;
  diagnostics: SqlExportDiagnostic[];
}

export interface SqlExportOptions {
  onDiagnostic?: (diagnostic: SqlExportDiagnostic) => void;
}

/**
 * MariaDB's established exporter metadata predates the generated registry:
 * it sizes INT rather than INTEGER, checks INT/DATE/JSON, and does not know
 * types such as UUID. Keep those capability decisions in the adapter when
 * converging the seven exporters so existing output stays byte-compatible.
 */
const MARIADB_TYPE_METADATA: Record<string, TypeMetadata | undefined> = {
  INT: { isSized: true, hasCheck: true, signed: true },
  BIGINT: { isSized: true, hasCheck: true, signed: true },
  SMALLINT: { isSized: true, hasCheck: true, signed: true },
  TINYINT: { isSized: true, hasCheck: true, signed: true },
  MEDIUMINT: { isSized: true, hasCheck: true, signed: true },
  VARCHAR: { isSized: true, hasCheck: true, hasQuotes: true },
  CHAR: { isSized: true, hasCheck: true, hasQuotes: true },
  TEXT: { hasCheck: true, hasQuotes: true },
  MEDIUMTEXT: { hasCheck: true, hasQuotes: true },
  LONGTEXT: { hasCheck: true, hasQuotes: true },
  TIMESTAMP: { hasCheck: true },
  DATETIME: { hasCheck: true },
  DATE: { hasCheck: true },
  TIME: { hasCheck: true },
  YEAR: { hasCheck: true },
  DECIMAL: { isSized: true, hasPrecision: true, hasCheck: true, signed: true },
  NUMERIC: { isSized: true, hasPrecision: true, hasCheck: true, signed: true },
  FLOAT: { isSized: true, hasCheck: true, signed: true },
  DOUBLE: { isSized: true, hasCheck: true, signed: true },
  BOOLEAN: { hasCheck: true },
  BIT: { isSized: true, hasCheck: true },
  BINARY: { isSized: true, hasCheck: true },
  VARBINARY: { isSized: true, hasCheck: true },
  BLOB: { hasCheck: true },
  ENUM: { hasCheck: true, hasQuotes: true },
  SET: { hasCheck: true, hasQuotes: true },
  JSON: { hasCheck: true },
};

function adapterTypeMetadata(
  dialect: DatabaseType,
  type: string,
): TypeMetadata | undefined {
  if (dialect === "mariadb") return MARIADB_TYPE_METADATA[type.toUpperCase()];
  // This legacy PostgreSQL alias enabled CHECK; the generated table does not
  // carry that row. Preserve the old exporter's native CHECK capability.
  if (dialect === "postgres" && type.toUpperCase() === "DOUBLE PRECISION") {
    return { isSized: false, hasPrecision: true, hasCheck: true };
  }
  return getTypeMetadata(dialect, type);
}

/**
 * PostgreSQL and the portable dialect historically quote string defaults
 * unless metadata explicitly says otherwise (`hasQuotes === false`). The
 * shared helper uses the newer registry convention (`!hasQuotes`); keep the
 * older two exporters' spelling here so this refactor is output-compatible.
 */
function adapterDefault(field: Field, database: string): string | number | boolean | undefined {
  if (database !== "postgres" && database !== "generic") {
    return parseSharedDefault(field, database);
  }
  if (typeof field.default !== "string") return field.default;
  const meta = adapterTypeMetadata(database, field.fieldType.type);
  if (
    isFunction(field.default) ||
    isKeyword(field.default) ||
    (meta && meta.hasQuotes === false)
  ) {
    return field.default;
  }
  return `'${escapeQuotes(field.default)}'`;
}

const DIAGNOSTIC_CODES: Record<SqlIndexFeature, SqlExportDiagnosticCode> = {
  where: "INDEX_WHERE_UNSUPPORTED",
  include: "INDEX_INCLUDE_UNSUPPORTED",
  type: "INDEX_TYPE_UNSUPPORTED",
  expression: "INDEX_EXPRESSION_UNSUPPORTED",
  unique: "INDEX_UNIQUE_UNSUPPORTED",
};

type ReportIndex = (
  table: Table,
  index: Index,
  feature: SqlIndexFeature,
  value: string,
) => void;

function indexReporter(
  dialect: DatabaseType,
  diagnostics: SqlExportDiagnostic[],
): ReportIndex {
  return (table, index, feature, value) => {
    const code = DIAGNOSTIC_CODES[feature];
    let fallback: string;
    switch (feature) {
      case "where":
        fallback = "exported as an unfiltered index";
        break;
      case "include":
        fallback = "exported without the non-key columns";
        break;
      case "type":
        fallback = "exported with the dialect's default index type";
        break;
      case "expression":
        fallback = "exported with the stand-in column instead";
        break;
      case "unique":
        fallback = "exported as a non-unique index with the requested method kept";
        break;
    }
    diagnostics.push({
      code,
      severity: "warning",
      dialect,
      table: table.name,
      index: index.name,
      feature,
      value,
      message: `${dialect} cannot export ${feature} index semantics for "${index.name}" on "${table.name}" (${value}); ${fallback}.`,
    });
  };
}

function quoteIdentifier(dialect: DatabaseType, value: string): string {
  switch (dialect) {
    case "mysql":
    case "mariadb":
      return `\`${value}\``;
    case "mssql":
      return `[${value}]`;
    default:
      return `"${value}"`;
  }
}

function fieldNameOf(table: Table, fieldId: unknown): string {
  return (
    table.fields.find((field) => String(field.id) === String(fieldId))?.name ??
    String(fieldId)
  );
}

function renderIndexKeyColumns(
  table: Table,
  index: Index,
  dialect: DatabaseType,
  report: ReportIndex,
): string {
  const capabilities = SQL_DIALECT_CAPABILITIES[dialect].index;
  return keyColumns(index)
    .map((column) => {
      const expression = column.expression?.trim() ?? "";
      let rendered: string;
      if (expression && capabilities.expression) {
        rendered =
          dialect === "postgres" || dialect === "mysql"
            ? `(${expression})`
            : expression;
      } else {
        if (expression) report(table, index, "expression", expression);
        const standIn =
          table.fields.find(
            (field) => String(field.id) === String(column.fieldId),
          )?.name ??
          table.fields[0]?.name ??
          String(column.fieldId);
        rendered = quoteIdentifier(
          dialect,
          standIn,
        );
      }
      return column.order
        ? `${rendered} ${column.order.toUpperCase()}`
        : rendered;
    })
    .join(", ");
}

function renderIndexSql(
  table: Table,
  index: Index,
  dialect: DatabaseType,
  report: ReportIndex,
): string {
  const capabilities = SQL_DIALECT_CAPABILITIES[dialect].index;
  const quote = (value: string) => quoteIdentifier(dialect, value);
  const name = quote(index.name);
  const target = quote(table.name);

  const rawType = String(index.type ?? "").trim().toLowerCase();
  const supportedType =
    rawType !== "" &&
    (capabilities.indexTypes as readonly string[]).includes(rawType);
  if (rawType && !supportedType) report(table, index, "type", rawType);
  const method = supportedType ? (rawType as IndexType) : undefined;
  const unrepresentableUnique =
    index.unique &&
    method !== undefined &&
    !capabilities.uniqueIndexTypes.includes(method);
  if (unrepresentableUnique) {
    report(table, index, "unique", `${method.toUpperCase()} UNIQUE`);
  }
  const unique = index.unique && !unrepresentableUnique ? "UNIQUE " : "";

  const columns = renderIndexKeyColumns(table, index, dialect, report);

  const rawWhere = typeof index.where === "string" ? index.where.trim() : "";
  if (rawWhere && !capabilities.partial) {
    report(table, index, "where", rawWhere);
  }
  const where =
    rawWhere && capabilities.partial ? ` WHERE ${rawWhere}` : "";

  const includeIds = index.include ?? [];
  let include = "";
  if (includeIds.length > 0) {
    if (capabilities.include) {
      include = ` INCLUDE (${includeIds
        .map((id) => quote(fieldNameOf(table, id)))
        .join(", ")})`;
    } else {
      report(
        table,
        index,
        "include",
        includeIds.map((id) => fieldNameOf(table, id)).join(", "),
      );
    }
  }

  switch (dialect) {
    case "mysql":
    case "mariadb": {
      if (method === "fulltext" || method === "spatial") {
        return `CREATE ${unique}${method.toUpperCase()} INDEX ${name}\nON ${target} (${columns})${where};`;
      }
      const using = method ? ` USING ${method.toUpperCase()}` : "";
      return `CREATE ${unique}INDEX ${name}${using}\nON ${target} (${columns})${where};`;
    }
    case "postgres": {
      const using = method ? ` USING ${method.toUpperCase()}` : "";
      return `CREATE ${unique}INDEX ${name}\nON ${target}${using} (${columns})${include}${where};`;
    }
    case "sqlite":
      return `CREATE ${unique}INDEX IF NOT EXISTS ${name}\nON ${target} (${columns})${where};`;
    case "mssql":
      return `CREATE ${unique}INDEX ${name}\nON ${target} (${columns})${include}${where};`;
    case "oraclesql":
    case "generic":
      return `CREATE ${unique}INDEX ${name}\nON ${target} (${columns})${where};`;
  }
}

function renderIndexStatement(
  table: Table,
  index: Index,
  dialect: DatabaseType,
  report: ReportIndex,
): string {
  const comment = (index.comment ?? "").trim();
  const header = comment
    ? `${comment
        .split(/\r?\n/)
        .map((line) => `-- ${line.replace(/\r$/, "")}`)
        .join("\n")}\n`
    : "";
  return `${header}${renderIndexSql(table, index, dialect, report)}`;
}

function parseType(field: Field, dialect: DatabaseType): string {
  let res = field.fieldType.type;
  const meta: TypeMetadata | undefined = adapterTypeMetadata(
    dialect,
    field.fieldType.type,
  );
  if (dialect === "sqlite") return res;
  if (dialect === "oraclesql") return `${res}${fieldSizeSuffix(field.fieldType)}`;
  if (dialect === "mysql" || dialect === "mariadb") {
    if (res === "SET" || res === "ENUM") {
      const values = field.values
        ?.map((value) => `'${escapeSqlString(String(value), dialect)}'`)
        .join(", ");
      res += values ? `(${values})` : "";
    }
  }
  if (meta?.isSized || meta?.hasPrecision) {
    res += fieldSizeSuffix(field.fieldType);
  }
  if (dialect === "postgres" && (field as { isArray?: boolean }).isArray) {
    res += " ARRAY";
  }
  return res;
}

function renderColumns(
  table: Table,
  dialect: DatabaseType,
  declared: ReturnType<typeof createDeclaredTypeRenderer>,
): string {
  return table.fields
    .map((field) => {
      const rendered = declared.renderField(table, field);
      const typeSql = rendered.intercepts
        ? rendered.sql
        : parseType(field, dialect);
      const checks = rendered.checks
        .map((check) => ` CHECK(${check})`)
        .join("");
      const meta = adapterTypeMetadata(dialect, field.fieldType.type);
      const nativeCheck =
        field.check &&
        field.check !== "" &&
        meta?.hasCheck
          ? ` CHECK(${field.check})`
          : "";
      const quote = (value: string) => quoteIdentifier(dialect, value);
      const leading =
        dialect === "mysql" || dialect === "mariadb" || dialect === "mssql"
          ? `${rendered.trace}${exportLogicalNameComment(table, field)}\t${quote(field.name)} `
          : `${rendered.trace}${exportLogicalNameComment(table, field)}${
              dialect === "sqlite"
                ? exportSqliteFieldComment(field.comment ?? "")
                : dialect === "oraclesql" || dialect === "generic"
                  ? ""
                  : exportFieldComment(field.comment ?? "")
            }\t${quote(field.name)} `;
      let clauses: string;
      switch (dialect) {
        case "mysql":
        case "mariadb":
          clauses = `${checks}${
            dialect === "mysql"
              ? meta?.signed && field.unsigned
                ? " UNSIGNED"
                : ""
              : field.unsigned
                ? " UNSIGNED"
                : ""
          }${field.notNull ? " NOT NULL" : ""}${
            field.increment ? " AUTO_INCREMENT" : ""
          }${field.unique ? " UNIQUE" : ""}${
            field.default !== undefined && field.default !== ""
              ? ` DEFAULT ${adapterDefault(field, "mysql")}`
              : ""
          }${nativeCheck}${
            field.comment
              ? ` COMMENT '${escapeSqlString(field.comment, dialect)}'`
              : ""
          }`;
          break;
        case "postgres":
          clauses = `${checks}${field.notNull ? " NOT NULL" : ""}${
            field.unique ? " UNIQUE" : ""
          }${
            field.increment ? " GENERATED BY DEFAULT AS IDENTITY" : ""
          }${
            String(field.default ?? "").trim()
              ? ` DEFAULT ${adapterDefault(field, "postgres")}`
              : ""
          }${nativeCheck}`;
          break;
        case "sqlite":
          clauses = `${checks}${field.notNull ? " NOT NULL" : ""}${
            field.unique ? " UNIQUE" : ""
          }${
            field.default !== undefined && field.default !== ""
              ? ` DEFAULT ${adapterDefault(field, "sqlite")}`
              : ""
          }${nativeCheck}`;
          break;
        case "mssql":
          clauses = `${checks}${field.notNull ? " NOT NULL" : ""}${
            field.increment ? " IDENTITY" : ""
          }${field.unique ? " UNIQUE" : ""}${
            field.default !== undefined && field.default !== ""
              ? ` DEFAULT ${adapterDefault(field, "mssql")}`
              : ""
          }${nativeCheck}`;
          break;
        case "oraclesql":
          clauses = `${checks}${field.notNull ? " NOT NULL" : ""}${
            field.increment ? " GENERATED ALWAYS AS IDENTITY" : ""
          }${field.unique ? " UNIQUE" : ""}${
            field.default !== undefined && field.default !== ""
              ? ` DEFAULT ${adapterDefault(field, "oraclesql")}`
              : ""
          }${nativeCheck}`;
          break;
        case "generic":
          clauses = `${checks}${field.notNull ? " NOT NULL" : ""}${
            field.unique ? " UNIQUE" : ""
          }${
            field.increment ? " GENERATED BY DEFAULT AS IDENTITY" : ""
          }${
            String(field.default ?? "").trim()
              ? ` DEFAULT ${adapterDefault(field, "generic")}`
              : ""
          }${nativeCheck}`;
          break;
      }
      return `${leading}${typeSql}${clauses}`;
    })
    .join(",\n");
}

/** Physical comment, or the logical entity description imported as its fallback. */
function tableDescription(table: Table): string | undefined {
  if (table.comment?.trim()) return table.comment;
  if (table.logical?.description?.trim()) return table.logical.description;
  return undefined;
}

/** Named foreign keys are emitted when the relationship carries a name. */
function foreignKeyPrefix(
  relationship: { name?: string },
  quote: (name: string) => string,
): string {
  const name = relationship.name?.trim();
  return name ? `CONSTRAINT ${quote(name)} ` : "";
}

function renderMySqlFamily(
  diagram: Diagram,
  dialect: "mysql" | "mariadb",
  report: ReportIndex,
): string {
  const quote = (s: string) => quoteIdentifier(dialect, s);
  const declared = createDeclaredTypeRenderer(diagram, dialect, quote);
  const sql = `${diagram.tables
    .map((table) => {
      const fields = renderColumns(table, dialect, declared);
      const create =
        dialect === "mysql"
          ? `CREATE TABLE IF NOT EXISTS ${quote(table.name)}`
          : `CREATE OR REPLACE TABLE ${quote(table.name)}`;
      const description = tableDescription(table);
      const tableComment = description
        ? ` COMMENT='${escapeSqlString(description, dialect)}'`
        : "";
      const indices = table.indices?.length
        ? `\n${table.indices
            .map(
              (index) =>
                `\n${renderIndexStatement(table, index, dialect, report)}`,
            )
            .join("")}`
        : "";
      return `${create} (\n${fields}${primaryKeyFragment(table, quote)}${uniqueConstraintClause(table, quote)}\n)${tableComment};\n${indices}`;
    })
    .join("\n")}\n${diagram.relationships
    .map((relationship) => {
      const startTable = diagram.tables.find(
        (table) => table.id === relationship.startTableId,
      );
      const endTable = diagram.tables.find(
        (table) => table.id === relationship.endTableId,
      );
      if (!startTable || !endTable) return "";
      const { startColumns, endColumns } = getFkColumnNames(
        relationship,
        startTable,
        endTable,
      );
      return `ALTER TABLE ${quote(startTable.name)}\nADD ${foreignKeyPrefix(relationship, quote)}FOREIGN KEY(${startColumns
        .map((column) => quote(String(column)))
        .join(", ")}) REFERENCES ${quote(endTable.name)}(${endColumns
        .map((column) => quote(String(column)))
        .join(", ")})\nON UPDATE ${relationship.updateConstraint?.toUpperCase() ?? "NO ACTION"} ON DELETE ${relationship.deleteConstraint?.toUpperCase() ?? "NO ACTION"};`;
    })
    .filter(Boolean)
    .join("\n")}`;
  const declarations = declared.definitions();
  return declarations ? `${declarations}\n\n${sql}` : sql;
}

function renderPostgres(diagram: Diagram, report: ReportIndex): string {
  const quote = (s: string) => quoteIdentifier("postgres", s);
  const declared = createDeclaredTypeRenderer(diagram, "postgres", quote);
  const declaredStatements = declared.definitions();
  const tableStatements = diagram.tables
    .map((table) => {
      const description = tableDescription(table);
      const inheritsClause =
        Array.isArray(table.inherits) && table.inherits.length > 0
          ? `\n) INHERITS (${table.inherits.map((parent) => quote(parent)).join(", ")})`
          : "\n)";
      const fieldDefinitions = renderColumns(table, "postgres", declared);
      const primaryKeyClause = primaryKeyFragment(table, quote);
      const uniqueClause = uniqueConstraintClause(table, quote);
      const commentStatements = [
        description?.trim()
          ? `COMMENT ON TABLE ${quote(table.name)} IS '${escapeQuotes(description)}';`
          : "",
        ...table.fields.map((field) =>
          field.comment?.trim()
            ? `COMMENT ON COLUMN ${quote(table.name)}.${quote(field.name)} IS '${escapeQuotes(field.comment)}';`
            : "",
        ),
      ]
        .filter(Boolean)
        .join("\n");
      const indexStatements = (table.indices ?? [])
        .map((index) => renderIndexStatement(table, index, "postgres", report))
        .join("\n");
      return [
        `CREATE TABLE IF NOT EXISTS ${quote(table.name)} (\n${fieldDefinitions}${primaryKeyClause}${uniqueClause}${inheritsClause};`,
        commentStatements,
        indexStatements,
      ]
        .filter(Boolean)
        .join("\n\n");
    })
    .join("\n\n");
  const foreignKeyStatements = diagram.relationships
    .map((relationship) => {
      const startTable = diagram.tables.find(
        (table) => table.id === relationship.startTableId,
      );
      const endTable = diagram.tables.find(
        (table) => table.id === relationship.endTableId,
      );
      if (!startTable || !endTable) return "";
      const { startColumns, endColumns } = getFkColumnNames(
        relationship,
        startTable,
        endTable,
      );
      if (startColumns.some((column) => !column) || endColumns.some((column) => !column))
        return "";
      return `ALTER TABLE ${quote(startTable.name)}\nADD ${foreignKeyPrefix(relationship, quote)}FOREIGN KEY(${startColumns
        .map((column) => quote(String(column)))
        .join(", ")}) REFERENCES ${quote(endTable.name)}(${endColumns
        .map((column) => quote(String(column)))
        .join(", ")})\nON UPDATE ${relationship.updateConstraint?.toUpperCase() ?? "NO ACTION"} ON DELETE ${relationship.deleteConstraint?.toUpperCase() ?? "NO ACTION"};`;
    })
    .filter(Boolean)
    .join("\n");
  return [declaredStatements, tableStatements, foreignKeyStatements]
    .map((statement) => statement.trim())
    .filter(Boolean)
    .join("\n\n");
}

function renderSqlite(diagram: Diagram, report: ReportIndex): string {
  const quote = (s: string) => quoteIdentifier("sqlite", s);
  const declared = createDeclaredTypeRenderer(diagram, "sqlite", quote);
  const sql = diagram.tables
    .map((table) => {
      const description = tableDescription(table);
      const inlineFK = getInlineFK(table, diagram, quote);
      const fields = renderColumns(table, "sqlite", declared);
      const indices = (table.indices ?? [])
        .map(
          (index) =>
            `\n${renderIndexStatement(table, index, "sqlite", report)}`,
        )
        .join("\n");
      return `${
        description?.trim()
          ? `/* ${escapeSqliteBlockComment(description)} */\n`
          : ""
      }CREATE TABLE IF NOT EXISTS ${quote(table.name)} (\n${fields}${primaryKeyFragment(table, quote)}${inlineFK !== "" ? ",\n" : ""}${inlineFK}${uniqueConstraintClause(table, quote)}\n);\n${indices}`;
    })
    .join("\n");
  const declarations = declared.definitions();
  return declarations ? `${declarations}\n\n${sql}` : sql;
}

function renderMssql(diagram: Diagram, report: ReportIndex): string {
  const quote = (s: string) => quoteIdentifier("mssql", s);
  const declared = createDeclaredTypeRenderer(diagram, "mssql", quote);
  const extendedProperty = (
    value: string | undefined,
    tableName: string,
    columnName: string | null = null,
  ): string => {
    if (!value || value.trim() === "") return "";
    const escapedValue = escapeQuotes(value.replace(/\r\n/g, "\n"));
    const level1 = escapeQuotes(tableName);
    if (columnName) {
      return `
EXEC sys.sp_addextendedproperty
    @name=N'MS_Description', @value=N'${escapedValue}',
    @level0type=N'SCHEMA',@level0name=N'dbo',
    @level1type=N'TABLE',@level1name=N'${level1}',
    @level2type=N'COLUMN',@level2name=N'${escapeQuotes(columnName)}';
GO
`;
    }
    return `
EXEC sys.sp_addextendedproperty
    @name=N'MS_Description', @value=N'${escapedValue}',
    @level0type=N'SCHEMA',@level0name=N'dbo',
    @level1type=N'TABLE',@level1name=N'${level1}';
GO
`;
  };
  const tablesSql = diagram.tables
    .map((table) => {
      const description = tableDescription(table);
      const fieldsSql = renderColumns(table, "mssql", declared);
      const createTableSql = `CREATE TABLE ${quote(table.name)} (\n${fieldsSql}${primaryKeyFragment(table, quote)}${uniqueConstraintClause(table, quote)}\n);\nGO\n`;
      const tableCommentSql = extendedProperty(description, table.name);
      const columnCommentsSql = table.fields
        .map((field) => extendedProperty(field.comment, table.name, field.name))
        .join("");
      const indicesSql = (table.indices ?? [])
        .map(
          (index) =>
            `\n${renderIndexStatement(table, index, "mssql", report)}\nGO\n`,
        )
        .join("");
      return `${createTableSql}${tableCommentSql}${columnCommentsSql}${indicesSql}`;
    })
    .join("\n");
  const relationshipsSql = diagram.relationships
    .map((relationship) => {
      const startTable = diagram.tables.find(
        (table) => table.id === relationship.startTableId,
      );
      const endTable = diagram.tables.find(
        (table) => table.id === relationship.endTableId,
      );
      if (!startTable || !endTable) return "";
      const { startColumns, endColumns } = getFkColumnNames(
        relationship,
        startTable,
        endTable,
      );
      if (startColumns.some((column) => !column) || endColumns.some((column) => !column))
        return "";
      return `\nALTER TABLE ${quote(startTable.name)}\nADD ${foreignKeyPrefix(relationship, quote)}FOREIGN KEY(${startColumns
        .map((column) => quote(String(column)))
        .join(", ")}) REFERENCES ${quote(endTable.name)}(${endColumns
        .map((column) => quote(String(column)))
        .join(", ")})\nON UPDATE ${relationship.updateConstraint?.toUpperCase() ?? "NO ACTION"} ON DELETE ${relationship.deleteConstraint?.toUpperCase() ?? "NO ACTION"};\nGO`;
    })
    .filter(Boolean)
    .join("");
  const declarations = declared.definitions();
  return declarations
    ? `${declarations}\n\n${tablesSql}\n${relationshipsSql}`
    : `${tablesSql}\n${relationshipsSql}`;
}

function oracleDeleteClause(constraint?: string): string {
  switch (String(constraint).toLowerCase()) {
    case "cascade":
      return "\nON DELETE CASCADE";
    case "set null":
      return "\nON DELETE SET NULL";
    default:
      return "";
  }
}

function renderOracle(diagram: Diagram, report: ReportIndex): string {
  const quote = (s: string) => quoteIdentifier("oraclesql", s);
  const declared = createDeclaredTypeRenderer(diagram, "oraclesql", quote);
  const sql = `${diagram.tables
    .map((table) => {
      const description = tableDescription(table);
      const fields = renderColumns(table, "oraclesql", declared);
      const indices = table.indices?.length
        ? `\n${table.indices
            .map(
              (index) =>
                `\n${renderIndexStatement(table, index, "oraclesql", report)}`,
            )
            .join("")}`
        : "";
      const comments = [
        description?.trim()
          ? `COMMENT ON TABLE ${quote(table.name)} IS '${escapeQuotes(description)}';`
          : "",
        ...table.fields.map((field) =>
          field.comment?.trim()
            ? `COMMENT ON COLUMN ${quote(table.name)}.${quote(field.name)} IS '${escapeQuotes(field.comment)}';`
            : "",
        ),
      ].filter(Boolean).join("\n");
      return [`CREATE TABLE ${quote(table.name)} (\n${fields}${primaryKeyFragment(table, quote)}${uniqueConstraintClause(table, quote)}\n);`, comments, indices].filter(Boolean).join("\n");
    })
    .join("\n")}\n${diagram.relationships
    .map((relationship) => {
      const startTable = diagram.tables.find(
        (table) => table.id === relationship.startTableId,
      );
      const endTable = diagram.tables.find(
        (table) => table.id === relationship.endTableId,
      );
      if (!startTable || !endTable) return "";
      const { startColumns, endColumns } = getFkColumnNames(
        relationship,
        startTable,
        endTable,
      );
      return `ALTER TABLE ${quote(startTable.name)}\nADD CONSTRAINT ${quote(
        relationship.name ??
          `fk_${relationship.startTableId}_${relationship.endTableId}`,
      )} FOREIGN KEY (${startColumns
        .map((column) => quote(String(column)))
        .join(", ")}) REFERENCES ${quote(endTable.name)} (${endColumns
        .map((column) => quote(String(column)))
        .join(", ")})${oracleDeleteClause(relationship.deleteConstraint)};`;
    })
    .filter(Boolean)
    .join("\n")}`;
  const declarations = declared.definitions();
  return declarations ? `${declarations}\n\n${sql}` : sql;
}

function renderGeneric(diagram: Diagram, report: ReportIndex): string {
  const quote = (s: string) => quoteIdentifier("generic", s);
  const declared = createDeclaredTypeRenderer(diagram, "generic", quote);
  const tableStatements = diagram.tables
    .map((table) => {
      const description = tableDescription(table);
      const fieldDefinitions = renderColumns(table, "generic", declared);
      const commentStatements = [
        description?.trim()
          ? `COMMENT ON TABLE ${quote(table.name)} IS '${escapeQuotes(description)}';`
          : "",
        ...table.fields.map((field) =>
          field.comment?.trim()
            ? `COMMENT ON COLUMN ${quote(table.name)}.${quote(field.name)} IS '${escapeQuotes(field.comment)}';`
            : "",
        ),
      ]
        .filter(Boolean)
        .join("\n");
      const indexStatements = (table.indices ?? [])
        .map((index) => renderIndexStatement(table, index, "generic", report))
        .join("\n");
      return [
        `CREATE TABLE IF NOT EXISTS ${quote(table.name)} (\n${fieldDefinitions}${primaryKeyFragment(table, quote)}${uniqueConstraintClause(table, quote)}\n);`,
        commentStatements,
        indexStatements,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
  const foreignKeyStatements = diagram.relationships
    .map((relationship) => {
      const startTable = diagram.tables.find(
        (table) => table.id === relationship.startTableId,
      );
      const endTable = diagram.tables.find(
        (table) => table.id === relationship.endTableId,
      );
      if (!startTable || !endTable) return "";
      const { startColumns, endColumns } = getFkColumnNames(
        relationship,
        startTable,
        endTable,
      );
      if (startColumns.some((column) => !column) || endColumns.some((column) => !column))
        return "";
      return `ALTER TABLE ${quote(startTable.name)}\nADD ${foreignKeyPrefix(relationship, quote)}FOREIGN KEY(${startColumns
        .map((column) => quote(String(column)))
        .join(", ")}) REFERENCES ${quote(endTable.name)}(${endColumns
        .map((column) => quote(String(column)))
        .join(", ")})\nON UPDATE ${relationship.updateConstraint?.toUpperCase() ?? "NO ACTION"} ON DELETE ${relationship.deleteConstraint?.toUpperCase() ?? "NO ACTION"};`;
    })
    .filter(Boolean)
    .join("\n");
  return [declared.definitions(), tableStatements, foreignKeyStatements]
    .map((statement) => statement.trim())
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Low-level physical renderer used by the DSL generator after it has hydrated
 * document metadata. Public `renderSql` lives in `dsl/generator.ts` and always
 * traverses the metadata exporter and DSL first.
 */
export function renderSqlBody(
  diagram: Diagram,
  dialect: DatabaseType = diagram.database,
): SqlExportResult {
  const diagnostics: SqlExportDiagnostic[] = [];
  const report = indexReporter(dialect, diagnostics);
  let body: string;
  switch (dialect) {
    case "mysql":
    case "mariadb":
      body = renderMySqlFamily(diagram, dialect, report);
      break;
    case "postgres":
      body = renderPostgres(diagram, report);
      break;
    case "sqlite":
      body = renderSqlite(diagram, report);
      break;
    case "mssql":
      body = renderMssql(diagram, report);
      break;
    case "oraclesql":
      body = renderOracle(diagram, report);
      break;
    case "generic":
      body = renderGeneric(diagram, report);
      break;
  }
  const viewsDiagram =
    dialect === "generic" ? { ...diagram, database: "generic" as const } : diagram;
  return { sql: appendViews(body, viewsDiagram), diagnostics };
}

export function reportSqlDiagnostics(
  diagnostics: readonly SqlExportDiagnostic[],
  options?: SqlExportOptions,
): void {
  for (const diagnostic of diagnostics) options?.onDiagnostic?.(diagnostic);
}
