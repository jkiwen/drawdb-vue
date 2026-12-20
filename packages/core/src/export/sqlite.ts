import type { Diagram } from "../models/diagram.ts";
import {
  renderSql,
  reportSqlDiagnostics,
  type SqlExportOptions,
} from "./dialect-adapter.ts";

/** Export SQLite DDL through the shared dialect adapter. */
export function toSqlite(
  diagram: Diagram,
  options?: SqlExportOptions,
): string {
  const result = renderSql(diagram, "sqlite");
  reportSqlDiagnostics(result.diagnostics, options);
  return result.sql;
}
