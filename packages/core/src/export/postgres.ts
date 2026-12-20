import type { Diagram } from "../models/diagram.ts";
import {
  renderSql,
  reportSqlDiagnostics,
  type SqlExportOptions,
} from "./dialect-adapter.ts";

/** Export PostgreSQL DDL through the shared dialect adapter. */
export function toPostgres(
  diagram: Diagram,
  options?: SqlExportOptions,
): string {
  const result = renderSql(diagram, "postgres");
  reportSqlDiagnostics(result.diagnostics, options);
  return result.sql;
}
