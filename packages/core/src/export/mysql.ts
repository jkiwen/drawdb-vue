import type { Diagram } from "../models/diagram.ts";
import {
  renderSql,
  reportSqlDiagnostics,
  type SqlExportOptions,
} from "./dialect-adapter.ts";

/** Export MySQL DDL through the shared dialect adapter. */
export function toMySQL(diagram: Diagram, options?: SqlExportOptions): string {
  const result = renderSql(diagram, "mysql");
  reportSqlDiagnostics(result.diagnostics, options);
  return result.sql;
}
