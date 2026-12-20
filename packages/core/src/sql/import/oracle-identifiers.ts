/**
 * The Oracle grammar used by SQL import only accepts unquoted ASCII
 * identifiers and reserves words such as `Audit`. Exported DDL quotes names,
 * including names with spaces. Replace each double-quoted identifier with a
 * fresh ordinary identifier before parsing, then restore every AST occurrence.
 */
import { readSqlProtectedToken } from "./sql-lexical.ts";
import type { ASTNode } from "./shared.ts";

export function bridgeOracleQuotedIdentifiers(source: string): {
  sql: string;
  restore: (statements: ASTNode[]) => void;
} {
  const replacements = new Map<string, string>();
  let output = "";
  let cursor = 0;
  let ordinal = 0;
  while (cursor < source.length) {
    const token = readSqlProtectedToken(source, cursor, "oraclesql");
    if (!token) {
      output += source[cursor];
      cursor += 1;
      continue;
    }
    if (token.kind !== "double-quoted") {
      output += source.slice(cursor, token.end);
      cursor = token.end;
      continue;
    }
    let placeholder: string;
    do {
      placeholder = `__drawdb_oracle_ident_${ordinal}__`;
      ordinal += 1;
    } while (source.includes(placeholder));
    const quoted = source.slice(cursor, token.end);
    replacements.set(placeholder, quoted.slice(1, -1).replace(/""/g, '"'));
    output += placeholder;
    cursor = token.end;
  }
  return {
    sql: output,
    restore: (statements: ASTNode[]) => {
      if (replacements.size === 0) return;
      const restoreValue = (value: unknown, seen: WeakSet<object>): unknown => {
        if (typeof value === "string") {
          let restored = value;
          for (const [placeholder, original] of replacements) {
            if (restored.includes(placeholder)) restored = restored.split(placeholder).join(original);
          }
          return restored;
        }
        if (!value || typeof value !== "object" || seen.has(value)) return value;
        seen.add(value);
        for (const key of Object.keys(value)) {
          (value as Record<string, unknown>)[key] = restoreValue(
            (value as Record<string, unknown>)[key],
            seen,
          );
        }
        return value;
      };
      restoreValue(statements, new WeakSet());
    },
  };
}
