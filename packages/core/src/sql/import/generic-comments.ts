/**
 * Portable SQL spells column comments as separate `COMMENT ON COLUMN`
 * statements. The MySQL grammar used for `generic` cannot parse that form, so
 * lift those statements back onto their parsed column definitions.
 */
import type { ASTNode } from "./shared.ts";

interface GenericComment {
  table: string;
  column: string;
  value: string;
}

const IDENT = `(?:"(?:[^"]|"")*"|\`(?:[^\`]|\`\`)*\`|[A-Za-z_][A-Za-z0-9_$]*)`;
const COLUMN_COMMENT = new RegExp(`^COMMENT\\s+ON\\s+COLUMN\\s+(${IDENT})\\s*\\.\\s*(${IDENT})\\s+IS\\s+'((?:[^']|'')*)';\\s*$`, "i");

function unquoteIdentifier(raw: string): string {
  if (raw.startsWith('"')) return raw.slice(1, -1).replace(/""/g, '"');
  if (raw.startsWith("`")) return raw.slice(1, -1).replace(/``/g, "`");
  return raw;
}

function bareIdentifier(raw: unknown): string {
  const name = String(raw ?? "");
  return unquoteIdentifier(name);
}

export function bridgeGenericComments(source: string): {
  sql: string;
  restore: (statements: ASTNode[]) => void;
} {
  const comments: GenericComment[] = [];
  const lines: string[] = [];
  for (const line of source.split(/\r?\n/)) {
    const match = COLUMN_COMMENT.exec(line.trim());
    if (!match) {
      lines.push(line);
      continue;
    }
    comments.push({
      table: unquoteIdentifier(match[1]),
      column: unquoteIdentifier(match[2]),
      value: match[3].replace(/''/g, "'"),
    });
  }
  if (comments.length === 0) {
    return { sql: source, restore: () => {} };
  }
  return {
    sql: lines.join("\n"),
    restore: (statements: ASTNode[]) => {
      for (const statement of statements) {
        if (statement.type !== "create" || statement.keyword !== "table") continue;
        const tableName = bareIdentifier(statement.table?.[0]?.table);
        for (const definition of statement.create_definitions ?? []) {
          if (definition.resource !== "column") continue;
          const columnName = bareIdentifier(
            definition.column?.column ?? definition.column?.value,
          );
          const comment = comments.find(
            (entry) => entry.table === tableName && entry.column === columnName,
          );
          if (comment) definition.comment = { type: "comment", value: { value: comment.value } };
        }
      }
    },
  };
}
