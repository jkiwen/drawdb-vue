import type { Diagram } from "../models/diagram.ts";
import {
  renderSql,
  reportSqlDiagnostics,
  type SqlExportOptions,
} from "./dialect-adapter.ts";

/** Export Oracle DDL through the shared dialect adapter. */
export function toOracleSql(
  diagram: Diagram,
  options?: SqlExportOptions,
): string {
  const result = renderSql(diagram, "oraclesql");
  reportSqlDiagnostics(result.diagnostics, options);
  return result.sql;
}
