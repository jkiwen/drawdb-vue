/**
 * A diagram may contain a table with no columns. Exporters emit the faithful
 * `CREATE TABLE name ()`, which several grammars reject and PostgreSQL parses
 * without a table name. Read such a table through one reserved placeholder
 * column, then remove that column from the parsed definitions.
 */
import type { ASTNode } from "./shared.ts";

export const EMPTY_TABLE_COLUMN = "__drawdb_empty_table_marker__";

const EMPTY_TABLE = /\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]]+\]|[A-Za-z_][A-Za-z0-9_$]*)\s*\(\s*\)/gi;

/** True when the statement is a CREATE TABLE carrying only our marker. */
export function isEmptyTablePlaceholder(name: unknown): boolean {
  return typeof name === "string" && name.toUpperCase() === EMPTY_TABLE_COLUMN.toUpperCase();
}

function nodeSqlColumnName(column: ASTNode | string | undefined): string | undefined {
  if (typeof column === "string") return column;
  if (!column || typeof column !== "object") return undefined;
  if (typeof column.column === "string") return column.column;
  const expr = (column.column as ASTNode | undefined)?.expr;
  if (expr && typeof expr === "object" && typeof expr.value === "string") return expr.value;
  if (typeof column.value === "string") return column.value;
  return undefined;
}

export function bridgeEmptyTables(source: string): {
  sql: string;
  restore: (statements: ASTNode[]) => void;
} {
  let changed = false;
  const sql = source.replace(EMPTY_TABLE, (match) => {
    changed = true;
    return match.replace(/\(\s*\)\s*$/, `(\n\t${EMPTY_TABLE_COLUMN} INTEGER\n)`);
  });
  return {
    sql,
    restore: (statements: ASTNode[]) => {
      if (!changed) return;
      for (const statement of statements) {
        if (statement.type === "create" && statement.keyword === "table") {
          if (Array.isArray(statement.create_definitions)) {
            statement.create_definitions = (statement.create_definitions as ASTNode[]).filter(
              (definition) =>
                definition.resource !== "column" ||
                !isEmptyTablePlaceholder(nodeSqlColumnName(definition.column)),
            );
          }
        }
        if (statement.operation === "create" && statement.object === "table") {
          const properties = statement.table?.relational_properties;
          if (Array.isArray(properties)) {
            statement.table.relational_properties = properties.filter(
              (property: ASTNode) =>
                property.resource !== "column" || !isEmptyTablePlaceholder(property.name),
            );
          }
        }
      }
    },
  };
}
