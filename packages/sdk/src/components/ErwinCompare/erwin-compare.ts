import {
  compareSchemaSnapshots,
  formatSchemaComparison,
  importErwinXml,
  importSQL,
  readErwinDocument,
  snapshotFromDescribeText,
  snapshotOfDiagram,
  snapshotOfErwinDocument,
} from "@drawdb/core";
import type {
  DatabaseType,
  ErwinImportReport,
  SchemaComparison,
  SchemaSnapshot,
} from "@drawdb/core";

/** The two shapes of database evidence the compare dialog accepts. */
export type DatabaseSnapshotInput = "describe" | "ddl";

export interface ErwinComparisonInput {
  /** The ERwin XML Standard File, as text. */
  xml: string;
  /** DBX `describe_table` output, or SQL DDL for the database snapshot. */
  databaseText: string;
  mode: DatabaseSnapshotInput;
  /** Required for the single-table describe format. */
  tableName?: string;
  /** The dialect of the current diagram, used to read DDL. */
  dialect?: DatabaseType;
}

export interface ErwinComparisonResult {
  report: ErwinImportReport;
  comparison: SchemaComparison;
  /** Human-readable drift report, suitable for copying into a review. */
  formatted: string;
}

export type ErwinCompareErrorCode =
  | "empty"
  | "model"
  | "database"
  | "table_required";

/** An input problem the dialog can explain without exposing parser internals. */
export class ErwinCompareError extends Error {
  readonly code: ErwinCompareErrorCode;

  constructor(code: ErwinCompareErrorCode, options?: { cause?: unknown }) {
    super(code, options);
    this.name = "ErwinCompareError";
    this.code = code;
  }
}

/**
 * Projects an erwin file and database evidence onto the same schema snapshot
 * and compares them. This only reads inputs: the editor diagram is untouched.
 */
export function compareErwinAndDatabase(
  input: ErwinComparisonInput,
): ErwinComparisonResult {
  if (!input.xml.trim() || !input.databaseText.trim()) {
    throw new ErwinCompareError("empty");
  }

  let report: ErwinImportReport;
  let model: SchemaSnapshot;
  try {
    report = importErwinXml(input.xml).report;
    if (report.entities === 0) throw new Error("no erwin entities");
    model = snapshotOfErwinDocument(readErwinDocument(input.xml), {
      source: "erwin XML",
      dialect: input.dialect,
    });
  } catch (cause) {
    throw new ErwinCompareError("model", { cause });
  }

  let database: SchemaSnapshot;
  try {
    if (input.mode === "ddl") {
      const parsed = importSQL(input.databaseText, input.dialect ?? "postgres");
      if (parsed.tables.length === 0) throw new Error("no tables in DDL");
      database = snapshotOfDiagram(parsed, { source: "database DDL" });
    } else {
      const table = input.tableName?.trim();
      if (!table) throw new ErwinCompareError("table_required");
      database = snapshotFromDescribeText(input.databaseText, {
        table,
        source: "database description",
        dialect: input.dialect,
      });
      if (database.tables[0]?.columns.length === 0) {
        throw new Error("no columns in description");
      }
    }
  } catch (cause) {
    if (cause instanceof ErwinCompareError) throw cause;
    throw new ErwinCompareError("database", { cause });
  }

  // SQL importers normalize some standalone spellings (for example INT to
  // INTEGER); compare the physical meanings instead of reporting a phantom drift.
  const comparison = compareSchemaSnapshots(model, database, { typeAliases: { INT: "INTEGER" } });
  return { report, comparison, formatted: formatSchemaComparison(comparison) };
}
