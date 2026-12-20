import type { Diagram } from "../models/diagram.ts";
import {
  renderSql,
  reportSqlDiagnostics,
  type SqlExportOptions,
} from "./dialect-adapter.ts";

/** Export portable DDL through the shared dialect adapter. */
export function toGeneric(
  diagram: Diagram,
  options?: SqlExportOptions,
): string {
  const result = renderSql(diagram, "generic");
  reportSqlDiagnostics(result.diagnostics, options);
  return result.sql;
}
