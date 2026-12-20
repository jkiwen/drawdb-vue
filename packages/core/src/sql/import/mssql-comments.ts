/**
 * Recover drawDB's `MS_Description` extended properties after the T-SQL parser
 * discards EXEC statements. This is the round-trip counterpart to the MSSQL
 * exporter's table and column comments.
 */
import type { ASTNode } from "./shared.ts";

interface Description {
  table: string;
  column?: string;
  value: string;
}

function literal(source: string, name: string): string | undefined {
  const match = new RegExp(
    `@${name}\\s*=\\s*N?'((?:[^']|'')*)'`,
    "i",
  ).exec(source);
  return match?.[1].replace(/''/g, "'");
}

export function bridgeMSSQLComments(source: string): {
  sql: string;
  restore: (statements: ASTNode[]) => void;
} {
  const descriptions: Description[] = [];
  const calls =
    /EXEC\s+(?:sys\.)?sp_addextendedproperty\b[\s\S]*?@value\s*=\s*N?'(?:[^']|'')*'[\s\S]*?;/gi;
  for (const match of source.matchAll(calls)) {
    const call = match[0];
    if (!/@name\s*=\s*N?'MS_Description'/i.test(call)) continue;
    const table = literal(call, "level1name");
    const value = literal(call, "value");
    if (table === undefined || value === undefined) continue;
    const column = literal(call, "level2name");
    descriptions.push({ table, column, value });
  }

  return {
    sql: source,
    restore: (statements: ASTNode[]) => {
      for (const statement of statements) {
        if (statement.type !== "create" || statement.keyword !== "table") continue;
        const tableName = String(statement.table?.[0]?.table ?? "").replace(
          /^\[(.*)\]$/,
          "$1",
        );
        const tableComment = descriptions.find(
          (entry) => entry.table === tableName && entry.column === undefined,
        );
        if (tableComment) statement.tableComment = tableComment.value;
        for (const definition of statement.create_definitions ?? []) {
          if (definition.resource !== "column") continue;
          const columnName = String(
            definition.column?.column ?? definition.column?.value ?? "",
          ).replace(/^\[(.*)\]$/, "$1");
          const comment = descriptions.find(
            (entry) => entry.table === tableName && entry.column === columnName,
          );
          if (comment) {
            definition.comment = {
              type: "comment",
              value: { value: comment.value },
            };
          }
        }
      }
    },
  };
}
