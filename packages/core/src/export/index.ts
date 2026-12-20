import type { Diagram } from "../models/diagram.ts";
import { reportSqlDiagnostics } from "./dialect-adapter.ts";
import { renderSql } from "../dsl/generator.ts";
import type {
  SqlExportOptions,
  SqlExportResult,
} from "../dsl/generator.ts";

export * from "./dialect-meta.ts";
export * from "./dialect-adapter.ts";
export * from "./shared.ts";
export * from "./views.ts";
export * from "./mysql.ts";
export * from "./postgres.ts";
export * from "./mariadb.ts";
export * from "./sqlite.ts";
export * from "./mssql.ts";
export * from "./oraclesql.ts";
export * from "./generic.ts";
export { generateSql, renderSql } from "../dsl/generator.ts";
export type { GenerateSqlOptions } from "../dsl/generator.ts";

export type SQLDialect =
  | "mysql"
  | "postgres"
  | "sqlite"
  | "mariadb"
  | "mssql"
  | "oraclesql"
  | "generic";

/**
 * Export SQL and surface every capability fallback as a structured diagnostic.
 * Use `exportSQL` when only the SQL text is needed.
 */
export function exportSQLWithDiagnostics(
  diagram: Diagram,
  options?: SqlExportOptions,
): SqlExportResult {
  const result = renderSql(diagram);
  reportSqlDiagnostics(result.diagnostics, options);
  const header = diagram.sqlHeader?.trim();
  return {
    sql: header ? `${header}\n\n${result.sql}` : result.sql,
    diagnostics: result.diagnostics,
  };
}

/** Export SQL text. Dialect index fallback diagnostics go to `options`. */
export function exportSQL(diagram: Diagram, options?: SqlExportOptions): string {
  return exportSQLWithDiagnostics(diagram, options).sql;
}
