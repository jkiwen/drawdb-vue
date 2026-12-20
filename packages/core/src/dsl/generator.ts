import type { DatabaseType, Diagram } from "../models/diagram.ts";
import {
  renderSqlBody,
  reportSqlDiagnostics,
  type SqlExportDiagnostic,
  type SqlExportOptions,
  type SqlExportResult,
} from "../export/dialect-adapter.ts";
import { exportDsl } from "./export.ts";
import { importDsl } from "./import.ts";
import type { DslDocument } from "./types.ts";

/** Options for generating SQL from a metadata DSL document. */
export interface GenerateSqlOptions {
  /**
   * Target syntax. Defaults to `dsl.scope.dialect`; an override only changes
   * syntax rendering, never logical-type mapping (physical types are already
   * stored on the DSL fields).
   */
  dialect?: DatabaseType;
  /**
   * Prefix `document.sqlHeader` when nonblank. Defaults to true, matching
   * `exportSQL`. Set false to receive only the generated body.
   */
  includeHeader?: boolean;
  /** Receives each index capability fallback emitted for the target dialect. */
  onDiagnostic?: SqlExportOptions["onDiagnostic"];
}

/**
 * Dialect Generator boundary: DSL document + target dialect -> SQL.
 *
 * The raw dialect adapters remain physical-metadata renderers shaped around
 * Diagram, so the generator hydrates the document with `importDsl` before
 * calling them. It never resolves logical-type mappings: fields already own
 * their physical specs. Every diagnostic targets the selected dialect.
 */
export function generateSql(
  document: DslDocument,
  options: GenerateSqlOptions = {},
): SqlExportResult {
  const diagram = importDsl(document);
  const dialect = options.dialect ?? diagram.database;
  const rendered = renderSqlBody(diagram, dialect);
  let sql = rendered.sql;
  if (options.includeHeader !== false) {
    const header = document.document.sqlHeader?.trim();
    if (header) sql = `${header}\n\n${sql}`;
  }
  reportSqlDiagnostics(rendered.diagnostics, { onDiagnostic: options.onDiagnostic });
  return { sql, diagnostics: rendered.diagnostics };
}

/**
 * Backward-compatible exporter entry. It now traverses the real metadata
 * pipeline `Diagram -> exportDsl -> generateSql`; the returned body excludes
 * `sqlHeader` exactly as before. Diagnostics are returned, not reported.
 */
export function renderSql(
  diagram: Diagram,
  dialect: DatabaseType = diagram.database,
): SqlExportResult {
  return generateSql(exportDsl(diagram), {
    dialect,
    includeHeader: false,
  });
}

export { reportSqlDiagnostics };
export type {
  SqlExportDiagnostic,
  SqlExportOptions,
  SqlExportResult,
};
