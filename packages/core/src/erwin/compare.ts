/**
 * The drift report between a model and a database (2026-12-01).
 *
 * The comparison works on two {@link SchemaSnapshot}s only, so it is the same
 * code whether the database side came from the DBX MCP tools, a saved JSON, or
 * a test fixture. It reports every difference it can name and never "fixes"
 * anything: a person decides what the model or the database should say.
 */
import type { SchemaColumn, SchemaKey, SchemaSnapshot, SchemaTable } from "./schema.ts";

export type SchemaDriftSeverity = "error" | "warning" | "info";

export type SchemaDriftKind =
  | "table.missing_in_database"
  | "table.missing_in_model"
  | "column.missing_in_database"
  | "column.missing_in_model"
  | "column.type_mismatch"
  | "column.length_mismatch"
  | "column.precision_mismatch"
  | "column.scale_mismatch"
  | "column.nullability_mismatch"
  | "primary_key.missing"
  | "primary_key.mismatch"
  | "unique_key.missing"
  | "unique_key.mismatch"
  | "foreign_key.missing"
  | "foreign_key.mismatch";

/** One difference, in the words of both sides. */
export interface SchemaDrift {
  kind: SchemaDriftKind;
  severity: SchemaDriftSeverity;
  table: string;
  column?: string;
  /** What the model says, when the model is the side that was compared. */
  expected?: string;
  /** What the database says. */
  actual?: string;
  /** A sentence a person can act on. */
  detail: string;
}

export interface SchemaComparisonOptions {
  /** Compare names without case folding; the default folds case. */
  caseSensitive?: boolean;
  /** Table names matching one of these regular expressions are ignored on both sides. */
  ignoreTablePatterns?: readonly string[];
  /** Compare the type name (default true). */
  checkTypes?: boolean;
  /** Compare character length and numeric precision/scale (default true). */
  checkLength?: boolean;
  /** Compare NULL acceptance (default true). */
  checkNullability?: boolean;
  /** Compare primary, unique and foreign keys (default true). */
  checkKeys?: boolean;
  /**
   * Pairs of type names that mean the same thing on this project, keyed by the
   * model's spelling: `{ INTEGER: "NUMBER" }` treats `INTEGER` as `NUMBER`.
   */
  typeAliases?: Readonly<Record<string, string>>;
}

export interface SchemaComparison {
  model: { source: string; tables: number };
  database: { source: string; tables: number };
  matchedTables: number;
  modelOnlyTables: string[];
  databaseOnlyTables: string[];
  drifts: SchemaDrift[];
  summary: { errors: number; warnings: number; infos: number; total: number; clean: boolean };
}

const ERROR_KINDS: ReadonlySet<SchemaDriftKind> = new Set<SchemaDriftKind>([
  "table.missing_in_database",
  "column.missing_in_database",
  "column.type_mismatch",
  "primary_key.missing",
  "primary_key.mismatch",
]);

function severityOf(kind: SchemaDriftKind): SchemaDriftSeverity {
  if (ERROR_KINDS.has(kind)) return "error";
  if (kind === "table.missing_in_model") return "info";
  return "warning";
}

function fold(name: string, caseSensitive: boolean): string {
  return caseSensitive ? name : name.toUpperCase();
}

/** The comparison of a model snapshot with a database snapshot. */
export function compareSchemaSnapshots(
  model: SchemaSnapshot,
  database: SchemaSnapshot,
  options: SchemaComparisonOptions = {},
): SchemaComparison {
  const caseSensitive = options.caseSensitive === true;
  const ignore = (options.ignoreTablePatterns ?? []).map((pattern) => new RegExp(pattern));
  const keep = (table: SchemaTable): boolean => !ignore.some((pattern) => pattern.test(table.name));
  // Duplicate names are possible in a hand-edited model, so the arrays keep
  // every table while the maps only answer "is there one on the other side".
  const modelTables: Array<[string, SchemaTable]> = [];
  const modelIndex = new Map<string, SchemaTable>();
  for (const table of model.tables.filter(keep)) {
    const key = fold(table.name, caseSensitive);
    modelTables.push([key, table]);
    if (!modelIndex.has(key)) modelIndex.set(key, table);
  }
  const databaseTables: Array<[string, SchemaTable]> = [];
  const databaseIndex = new Map<string, SchemaTable>();
  for (const table of database.tables.filter(keep)) {
    const key = fold(table.name, caseSensitive);
    databaseTables.push([key, table]);
    if (!databaseIndex.has(key)) databaseIndex.set(key, table);
  }

  const drifts: SchemaDrift[] = [];
  const modelOnlyTables: string[] = [];
  const databaseOnlyTables: string[] = [];
  let matchedTables = 0;

  for (const [key, table] of modelTables) {
    const databaseTable = databaseIndex.get(key);
    if (!databaseTable) {
      modelOnlyTables.push(table.name);
      drifts.push({
        kind: "table.missing_in_database",
        severity: "error",
        table: table.name,
        detail: "the model declares this table and the database does not have it",
      });
      continue;
    }
    matchedTables += 1;
    compareTable(table, databaseTable, options, caseSensitive, drifts);
  }
  for (const [key, table] of databaseTables) {
    if (modelIndex.has(key)) continue;
    databaseOnlyTables.push(table.name);
    drifts.push({
      kind: "table.missing_in_model",
      severity: "info",
      table: table.name,
      detail: "the database has this table and the model does not declare it",
    });
  }

  const errors = drifts.filter((drift) => drift.severity === "error").length;
  const warnings = drifts.filter((drift) => drift.severity === "warning").length;
  const infos = drifts.filter((drift) => drift.severity === "info").length;
  return {
    model: { source: model.source, tables: model.tables.length },
    database: { source: database.source, tables: database.tables.length },
    matchedTables,
    modelOnlyTables,
    databaseOnlyTables,
    drifts,
    summary: { errors, warnings, infos, total: drifts.length, clean: drifts.length === 0 },
  };
}

function compareTable(
  model: SchemaTable,
  database: SchemaTable,
  options: SchemaComparisonOptions,
  caseSensitive: boolean,
  drifts: SchemaDrift[],
): void {
  const modelColumns = new Map<string, SchemaColumn>();
  for (const column of model.columns) modelColumns.set(fold(column.name, caseSensitive), column);
  const databaseColumns = new Map<string, SchemaColumn>();
  for (const column of database.columns) databaseColumns.set(fold(column.name, caseSensitive), column);

  for (const [key, column] of modelColumns) {
    const databaseColumn = databaseColumns.get(key);
    if (!databaseColumn) {
      drifts.push({
        kind: "column.missing_in_database",
        severity: "error",
        table: model.name,
        column: column.name,
        expected: describeColumn(column),
        detail: "the model declares this column and the database does not have it",
      });
      continue;
    }
    compareColumn(model.name, column, databaseColumn, options, drifts);
  }
  for (const [key, column] of databaseColumns) {
    if (modelColumns.has(key)) continue;
    drifts.push({
      kind: "column.missing_in_model",
      severity: "warning",
      table: model.name,
      column: column.name,
      actual: describeColumn(column),
      detail: "the database has this column and the model does not declare it",
    });
  }

  if (options.checkKeys === false) return;
  comparePrimaryKey(model, database, caseSensitive, drifts);
  compareUniqueKeys(model, database, caseSensitive, drifts);
  compareForeignKeys(model, database, caseSensitive, drifts);
}

function compareColumn(
  table: string,
  model: SchemaColumn,
  database: SchemaColumn,
  options: SchemaComparisonOptions,
  drifts: SchemaDrift[],
): void {
  const expected = describeColumn(model);
  const actual = describeColumn(database);
  if (options.checkTypes !== false) {
    const expectedType = canonicalType(model.type, options.typeAliases);
    const actualType = canonicalType(database.type, options.typeAliases);
    if (expectedType !== actualType) {
      drifts.push({
        kind: "column.type_mismatch",
        severity: severityOf("column.type_mismatch"),
        table,
        column: model.name,
        expected,
        actual,
        detail: `the model says ${expectedType} and the database says ${actualType}`,
      });
      // A different base type makes the numbers below meaningless.
      return;
    }
  }
  if (options.checkLength === false) return;
  const numeric = isNumericType(model.type);
  if (numeric) {
    // Oracle reports NUMBER(22,0) for an integer column and NULL scale for a
    // plain NUMBER; treating a missing scale as 0 keeps that from reading as
    // drift. Precision, on the other hand, is meaningful when both sides say it.
    if (model.precision !== undefined && database.precision !== undefined && model.precision !== database.precision) {
      drifts.push({
        kind: "column.precision_mismatch",
        severity: severityOf("column.precision_mismatch"),
        table,
        column: model.name,
        expected,
        actual,
        detail: `the model says precision ${model.precision} and the database says ${database.precision}`,
      });
    }
    const expectedScale = model.scale ?? (model.precision === undefined ? undefined : 0);
    const actualScale = database.scale ?? (database.precision === undefined ? undefined : 0);
    if (expectedScale !== undefined && actualScale !== undefined && expectedScale !== actualScale) {
      drifts.push({
        kind: "column.scale_mismatch",
        severity: severityOf("column.scale_mismatch"),
        table,
        column: model.name,
        expected,
        actual,
        detail: `the model says scale ${expectedScale} and the database says ${actualScale}`,
      });
    }
  } else if (model.length !== undefined && database.length !== undefined && model.length !== database.length) {
    drifts.push({
      kind: "column.length_mismatch",
      severity: severityOf("column.length_mismatch"),
      table,
      column: model.name,
      expected,
      actual,
      detail: `the model says length ${model.length} and the database says ${database.length}`,
    });
  }
  if (options.checkNullability === false) return;
  if (model.nullable !== undefined && database.nullable !== undefined && model.nullable !== database.nullable) {
    drifts.push({
      kind: "column.nullability_mismatch",
      severity: severityOf("column.nullability_mismatch"),
      table,
      column: model.name,
      expected: model.nullable ? "NULL" : "NOT NULL",
      actual: database.nullable ? "NULL" : "NOT NULL",
      detail: `the model says ${model.nullable ? "NULL" : "NOT NULL"} and the database says ${database.nullable ? "NULL" : "NOT NULL"}`,
    });
  }
}

/** `VARCHAR2(32 BYTE)` in the database and `VARCHAR2(32)` in the model agree. */
export function canonicalType(type: string, aliases: Readonly<Record<string, string>> = {}): string {
  const base = type.trim().toUpperCase().replace(/\s+/g, " ");
  const mapped = aliases[base] ?? base;
  return mapped.trim().toUpperCase();
}

function isNumericType(type: string): boolean {
  return /^(NUMBER|NUMERIC|DECIMAL|DEC|INT|INTEGER|SMALLINT|BIGINT|TINYINT|FLOAT|DOUBLE|REAL|MONEY|SERIAL|BIGSERIAL)/.test(
    type.trim().toUpperCase(),
  );
}

function describeColumn(column: SchemaColumn): string {
  const parts: string[] = [column.type];
  if (column.precision !== undefined) {
    parts[0] += column.scale === undefined ? `(${column.precision})` : `(${column.precision},${column.scale})`;
  } else if (column.length !== undefined) {
    parts[0] += `(${column.length})`;
  }
  if (column.nullable === false) parts.push("NOT NULL");
  return parts.join(" ");
}

function keyText(key: SchemaKey, caseSensitive: boolean, withReference: boolean): string {
  const columns = key.columns.map((column) => fold(column, caseSensitive)).join(",");
  if (!withReference || key.referencedTable === undefined) return columns;
  const referenced = (key.referencedColumns ?? []).map((column) => fold(column, caseSensitive)).join(",");
  return `${columns}->${fold(key.referencedTable, caseSensitive)}(${referenced})`;
}

function keySet(keys: readonly SchemaKey[] | undefined, caseSensitive: boolean, withReference: boolean): Set<string> {
  return new Set((keys ?? []).map((key) => keyText(key, caseSensitive, withReference)));
}

function comparePrimaryKey(
  model: SchemaTable,
  database: SchemaTable,
  caseSensitive: boolean,
  drifts: SchemaDrift[],
): void {
  if (!model.primaryKey && !database.primaryKey) return;
  if (!database.primaryKey) {
    drifts.push({
      kind: "primary_key.missing",
      severity: severityOf("primary_key.missing"),
      table: model.name,
      expected: model.primaryKey?.columns.join(","),
      detail: "the model declares a primary key and the database has none",
    });
    return;
  }
  if (!model.primaryKey) {
    drifts.push({
      kind: "primary_key.missing",
      severity: severityOf("primary_key.missing"),
      table: model.name,
      actual: database.primaryKey.columns.join(","),
      detail: "the database has a primary key and the model declares none",
    });
    return;
  }
  const expected = keyText(model.primaryKey, caseSensitive, false);
  const actual = keyText(database.primaryKey, caseSensitive, false);
  if (expected === actual) return;
  drifts.push({
    kind: "primary_key.mismatch",
    severity: severityOf("primary_key.mismatch"),
    table: model.name,
    expected,
    actual,
    detail: `the primary key is (${expected}) in the model and (${actual}) in the database`,
  });
}

function compareUniqueKeys(
  model: SchemaTable,
  database: SchemaTable,
  caseSensitive: boolean,
  drifts: SchemaDrift[],
): void {
  const expected = keySet(model.uniqueKeys, caseSensitive, false);
  const actual = keySet(database.uniqueKeys, caseSensitive, false);
  for (const key of expected) {
    if (actual.has(key)) continue;
    drifts.push({
      kind: "unique_key.missing",
      severity: severityOf("unique_key.missing"),
      table: model.name,
      expected: key,
      detail: "the model declares this unique constraint and the database does not have it",
    });
  }
  for (const key of actual) {
    if (expected.has(key)) continue;
    drifts.push({
      kind: "unique_key.missing",
      severity: severityOf("unique_key.missing"),
      table: model.name,
      actual: key,
      detail: "the database has this unique constraint and the model does not declare it",
    });
  }
}

function compareForeignKeys(
  model: SchemaTable,
  database: SchemaTable,
  caseSensitive: boolean,
  drifts: SchemaDrift[],
): void {
  const expected = keySet(model.foreignKeys, caseSensitive, true);
  const actual = keySet(database.foreignKeys, caseSensitive, true);
  for (const key of expected) {
    if (actual.has(key)) continue;
    drifts.push({
      kind: "foreign_key.missing",
      severity: severityOf("foreign_key.missing"),
      table: model.name,
      expected: key,
      detail: "the model declares this foreign key and the database does not have it",
    });
  }
  for (const key of actual) {
    if (expected.has(key)) continue;
    drifts.push({
      kind: "foreign_key.missing",
      severity: severityOf("foreign_key.missing"),
      table: model.name,
      actual: key,
      detail: "the database has this foreign key and the model does not declare it",
    });
  }
}

/** The drift report as text, grouped by table, for a terminal or a comment. */
export function formatSchemaComparison(comparison: SchemaComparison): string {
  const lines: string[] = [];
  lines.push(`model:    ${comparison.model.source} (${comparison.model.tables} tables)`);
  lines.push(`database: ${comparison.database.source} (${comparison.database.tables} tables)`);
  lines.push(
    `matched:  ${comparison.matchedTables} tables, ${comparison.summary.total} differences ` +
      `(${comparison.summary.errors} errors, ${comparison.summary.warnings} warnings, ${comparison.summary.infos} infos)`,
  );
  if (comparison.summary.clean) {
    lines.push("", "no drift: the model and the database agree on every compared property");
    return lines.join("\n");
  }
  const byTable = new Map<string, SchemaDrift[]>();
  for (const drift of comparison.drifts) {
    const list = byTable.get(drift.table) ?? [];
    list.push(drift);
    byTable.set(drift.table, list);
  }
  for (const [table, drifts] of [...byTable].sort((left, right) => left[0].localeCompare(right[0]))) {
    lines.push("", `## ${table}`);
    for (const drift of drifts) {
      const target = drift.column ? `${drift.column}: ` : "";
      lines.push(`- [${drift.severity}] ${drift.kind} — ${target}${drift.detail}`);
      if (drift.expected !== undefined) lines.push(`    model:    ${drift.expected}`);
      if (drift.actual !== undefined) lines.push(`    database: ${drift.actual}`);
    }
  }
  return lines.join("\n");
}
