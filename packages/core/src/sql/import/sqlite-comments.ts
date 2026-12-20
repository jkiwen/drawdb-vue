/**
 * SQLite has no COMMENT ON statement. Recover the block comment before each
 * exported table and the explicitly prefixed field comments after parsing.
 */
import type { ASTNode } from "./shared.ts";

const IDENT = `(?:"(?:[^"]|"")*"|\`(?:[^\`]|\`\`)*\`|\\[[^\\]]+\\]|[A-Za-z_][A-Za-z0-9_$]*)`;

function unquote(raw: string): string {
  const value = raw.trim();
  if (value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1).replace(/""/g, '"');
  }
  if (value.startsWith("`") && value.endsWith("`")) {
    return value.slice(1, -1).replace(/``/g, "`");
  }
  if (value.startsWith("[") && value.endsWith("]")) return value.slice(1, -1);
  return value;
}

export function bridgeSqliteComments(source: string): {
  sql: string;
  restore: (statements: ASTNode[]) => void;
} {
  const tableComments = new Map<string, string>();
  const tableBlock =
    /\/\* ([\s\S]*?) \*\/\s*CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+("(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]]+\]|[A-Za-z_][A-Za-z0-9_$]*)\s*\(/gi;
  for (const match of source.matchAll(tableBlock)) {
    tableComments.set(unquote(match[2]), match[1]);
  }

  const fieldComments = new Map<string, Map<string, string>>();
  let current:
    | { name: string; pending: string[]; fields: Map<string, string> }
    | undefined;
  for (const line of source.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!current) {
      const create = new RegExp(
        `^CREATE\\s+TABLE(?:\\s+IF\\s+NOT\\s+EXISTS)?\\s+(${IDENT})\\s*\\($`,
        "i",
      ).exec(trimmed);
      if (create) {
        const name = unquote(create[1]);
        const fields = fieldComments.get(name) ?? new Map<string, string>();
        fieldComments.set(name, fields);
        current = { name, pending: [], fields };
      }
      continue;
    }

    if (trimmed.startsWith(")")) {
      current = undefined;
      continue;
    }
    const marker = "-- drawdb:comment:";
    if (trimmed.startsWith(marker)) {
      const value = trimmed.slice(marker.length);
      current.pending.push(value.startsWith(" ") ? value.slice(1) : value);
      continue;
    }
    if (trimmed === "" || trimmed.startsWith("--")) continue;
    if (current.pending.length > 0) {
      const column = new RegExp(`^(${IDENT})\\s+`).exec(trimmed);
      if (column) {
        current.fields.set(unquote(column[1]), current.pending.join("\n"));
      }
      current.pending = [];
    }
  }

  return {
    sql: source,
    restore: (statements: ASTNode[]) => {
      for (const statement of statements) {
        if (statement.type !== "create" || statement.keyword !== "table") continue;
        const tableName = unquote(String(statement.table?.[0]?.table ?? ""));
        const tableComment = tableComments.get(tableName);
        if (tableComment !== undefined) statement.tableComment = tableComment;
        const fields = fieldComments.get(tableName);
        if (!fields) continue;
        for (const definition of statement.create_definitions ?? []) {
          if (definition.resource !== "column") continue;
          const raw =
            definition.column?.column ?? definition.column?.value ?? "";
          const value = fields.get(unquote(String(raw)));
          if (value !== undefined) {
            definition.comment = { type: "comment", value: { value } };
          }
        }
      }
    },
  };
}
