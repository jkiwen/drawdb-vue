import type { Diagram } from "../models/diagram.ts";
import {
  renderSql,
  reportSqlDiagnostics,
  type SqlExportOptions,
} from "./dialect-adapter.ts";

/** Export MariaDB DDL through the shared dialect adapter. */
export function toMariadb(
  diagram: Diagram,
  options?: SqlExportOptions,
): string {
  const result = renderSql(diagram, "mariadb");
  reportSqlDiagnostics(result.diagnostics, options);
  return result.sql;
}
