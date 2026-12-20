/**
 * Portable SQL spells table and column comments as separate `COMMENT ON`
 * statements. The MySQL grammar used for `generic` and the Oracle grammar
 * cannot parse that form, so lift those statements back onto their parsed
 * table and column definitions.
 */
import type { ASTNode } from "./shared.ts";

interface GenericComment {
  table: string;
  column: string | null;
  value: string;
}

const restoredComments = new WeakSet<object>();

/**
 * Generic's `COMMENT ON` value has already been decoded while it was lifted
 * out of SQL. Downstream grammar importers must not decode that literal again.
 */
export function isRestoredGenericComment(node: unknown): boolean {
  return typeof node === "object" && node !== null && restoredComments.has(node);
}

const IDENT = `(?:"(?:[^"]|"")*"|\`(?:[^\`]|\`\`)*\`|[A-Za-z_][A-Za-z0-9_$]*)`;
const COMMENT_STATEMENT = new RegExp(
  `^[ \\t]*COMMENT\\s+ON\\s+(?:TABLE\\s+(${IDENT})|COLUMN\\s+(${IDENT})\\s*\\.\\s*(${IDENT}))\\s+IS\\s+'((?:[^']|'')*)';[ \\t]*(?:\\r?\\n|$)`,
  "gim",
);

function unquoteIdentifier(raw: string): string {
  if (raw.startsWith('"')) return raw.slice(1, -1).replace(/""/g, '"');
  if (raw.startsWith("`")) return raw.slice(1, -1).replace(/``/g, "`");
  return raw;
}

function bareIdentifier(raw: unknown): string {
  const name = String(raw ?? "");
  return unquoteIdentifier(name);
}

function columnNameOf(definition: ASTNode): string {
  return bareIdentifier(
    definition.column?.column ??
      definition.name ??
      definition.column?.value ??
      "",
  );
}

function tableNameOf(statement: ASTNode): string {
  return bareIdentifier(
    statement.table?.[0]?.table ??
      statement.table?.[0]?.value ??
      statement.name?.name ??
      statement.name?.value ??
      "",
  );
}

export function bridgeGenericComments(source: string): {
  sql: string;
  restore: (statements: ASTNode[]) => void;
} {
  const comments: GenericComment[] = [];
  const sql = source.replace(
    COMMENT_STATEMENT,
    (
      _statement: string,
      table: string | undefined,
      qualifiedTable: string | undefined,
      column: string | undefined,
      value: string,
    ) => {
      comments.push({
        table: unquoteIdentifier(table ?? qualifiedTable ?? ""),
        column: column === undefined ? null : unquoteIdentifier(column),
        value: value.replace(/\r\n/g, "\n").replace(/''/g, "'"),
      });
      return "";
    },
  );
  if (comments.length === 0) {
    return { sql: source, restore: () => {} };
  }
  return {
    sql,
    restore: (statements: ASTNode[]) => {
      for (const statement of statements) {
        const isCreateTable =
          (statement.type === "create" && statement.keyword === "table") ||
          (statement.operation === "create" && statement.object === "table");
        if (!isCreateTable) continue;
        const tableName = tableNameOf(statement);
        const tableComment = comments.find(
          (entry) => entry.table === tableName && entry.column === null,
        );
        if (tableComment) statement.tableComment = tableComment.value;
        const definitions = [
          ...(statement.create_definitions ?? []),
          ...(statement.table?.relational_properties ?? []),
        ];
        for (const definition of definitions) {
          if (definition.resource !== "column") continue;
          const columnName = columnNameOf(definition);
          const comment = comments.find(
            (entry) => entry.table === tableName && entry.column === columnName,
          );
          if (comment) {
            const restored: ASTNode = {
              type: "comment",
              value: { value: comment.value },
            };
            restoredComments.add(restored);
            definition.comment = restored;
          }
        }
      }
    },
  };
}
