import type { Diagram } from "../models/diagram.ts";
import {
  renderSql,
  reportSqlDiagnostics,
  type SqlExportOptions,
} from "./dialect-adapter.ts";

/** Export SQL Server DDL through the shared dialect adapter. */
export function toMssql(diagram: Diagram, options?: SqlExportOptions): string {
  const result = renderSql(diagram, "mssql");
  reportSqlDiagnostics(result.diagnostics, options);
  return result.sql;
}
