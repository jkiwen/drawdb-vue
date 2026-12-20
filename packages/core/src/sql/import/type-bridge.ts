/**
 * Parser bridge for declared column types a dialect's grammar does not know.
 * drawDB's exporter deliberately preserves a field's declared type, so a
 * diagram can contain cross-dialect types such as NVARCHAR2 in a MySQL table.
 * The grammar still needs a supported token to parse the DDL. Substitute only
 * the type token, remember the original spelling, and restore it on the
 * corresponding column AST nodes before the importer builds the diagram.
 */
import type { DatabaseType } from "../../models/diagram.ts";
import { readSqlProtectedToken } from "./sql-lexical.ts";
import type { ASTNode } from "./shared.ts";

interface Replacement {
  column: number;
  original: string;
}

const UNSUPPORTED_WORDS: Partial<Record<DatabaseType, ReadonlySet<string>>> = {
  postgres: new Set(["CLOB", "DATETIME2", "NVARCHAR", "NVARCHAR2", "VARBINARY", "UNIQUEIDENTIFIER"]),
  mysql: new Set(["CLOB", "DATETIME2", "MONEY", "NVARCHAR", "NVARCHAR2", "VARCHAR2", "UNIQUEIDENTIFIER"]),
  mariadb: new Set(["CLOB", "DATETIME2", "MONEY", "NVARCHAR", "NVARCHAR2", "VARCHAR2", "UNIQUEIDENTIFIER"]),
  generic: new Set(["CLOB", "DATETIME2", "MONEY", "NVARCHAR", "NVARCHAR2", "VARCHAR2", "UNIQUEIDENTIFIER"]),
  sqlite: new Set(["CLOB", "DATETIME2", "MONEY", "NVARCHAR", "NVARCHAR2", "VARCHAR2", "VARBINARY", "UNIQUEIDENTIFIER"]),
  oraclesql: new Set(["BIGINT", "DATETIME2", "MONEY", "NVARCHAR", "NVARCHAR2", "VARBINARY", "UNIQUEIDENTIFIER"]),
};

const CONSTRAINT_STARTS = new Set([
  "CONSTRAINT", "PRIMARY", "UNIQUE", "FOREIGN", "CHECK", "KEY", "INDEX",
  "FULLTEXT", "SPATIAL", "EXCLUDE", "LIKE", "PERIOD", "WATERMARK",
]);

const WORD = /^[A-Za-z_][A-Za-z0-9_$]*/;

/** Replace protected tokens in a same-length view used only for positioning. */
function maskProtectedTokens(sql: string, database: DatabaseType): string {
  const chars = sql.split("");
  let cursor = 0;
  while (cursor < sql.length) {
    const token = readSqlProtectedToken(sql, cursor, database);
    if (!token) {
      cursor += 1;
      continue;
    }
    const identifier =
      token.kind === "double-quoted" ||
      token.kind === "backtick-quoted" ||
      token.kind === "bracket-quoted";
    for (let index = cursor; index < token.end; index += 1) {
      if (sql[index] !== "\n" && sql[index] !== "\r") chars[index] = identifier ? "q" : " ";
    }
    cursor = token.end;
  }
  return chars.join("");
}

/** One top-level item between `(` and `)` in a CREATE TABLE definition list. */
function definitionRanges(masked: string, open: number, close: number): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  let depth = 0;
  let start = open + 1;
  for (let index = open + 1; index < close; index += 1) {
    const char = masked[index];
    if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === "," && depth === 0) {
      ranges.push([start, index]);
      start = index + 1;
    }
  }
  ranges.push([start, close]);
  return ranges;
}

/**
 * Rewrite unsupported declared types in normalized parser input. The returned
 * restore function maps the successful AST back to the original declarations.
 */
export function bridgeDeclaredTypes(
  source: string,
  database: DatabaseType,
): { sql: string; restore: (statements: ASTNode[]) => void } {
  const unsupported = UNSUPPORTED_WORDS[database];
  const replacements: Replacement[] = [];
  if (!unsupported) return { sql: source, restore: () => {} };

  const masked = maskProtectedTokens(source, database);
  const createTable = /\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:q+|[A-Za-z_][A-Za-z0-9_$]*)(?:\s*\.\s*(?:q+|[A-Za-z_][A-Za-z0-9_$]*))?\s*\(/gi;
  const edits: Array<{ start: number; end: number; value: string }> = [];
  let match: RegExpExecArray | null;
  let column = 0;
  while ((match = createTable.exec(masked))) {
    const open = match.index + match[0].length - 1;
    let depth = 0;
    let close = -1;
    for (let index = open; index < masked.length; index += 1) {
      if (masked[index] === "(") depth += 1;
      else if (masked[index] === ")" && --depth === 0) { close = index; break; }
    }
    if (close === -1) break;
    for (const [rawStart, rawEnd] of definitionRanges(masked, open, close)) {
      let start = rawStart;
      while (start < rawEnd && /\s/.test(masked[start])) start += 1;
      if (start >= rawEnd) continue;
      const first = /^(q+|[A-Za-z_][A-Za-z0-9_$]*)/.exec(masked.slice(start, rawEnd));
      if (!first) continue;
      const firstWord = first[0].toUpperCase();
      if (/^[A-Z_]/.test(firstWord) && CONSTRAINT_STARTS.has(firstWord)) continue;
      let typeStart = start + first[0].length;
      while (typeStart < rawEnd && /\s/.test(masked[typeStart])) typeStart += 1;
      const typeMatch = WORD.exec(masked.slice(typeStart, rawEnd));
      if (!typeMatch) { column += 1; continue; }
      const original = source.slice(typeStart, typeStart + typeMatch[0].length);
      const word = original.toUpperCase();
      let cursor = typeStart + typeMatch[0].length;
      while (cursor < rawEnd && /\s/.test(masked[cursor])) cursor += 1;
      const hasArgs = masked[cursor] === "(";
      const isUnsupported = unsupported.has(word) || (database === "oraclesql" && word === "VARCHAR" && !hasArgs);
      if (isUnsupported) {
        const placeholder = database === "oraclesql" && !hasArgs ? "INTEGER" : "VARCHAR";
        edits.push({ start: typeStart, end: typeStart + typeMatch[0].length, value: placeholder });
        replacements.push({ column, original });
      }
      column += 1;
    }
    createTable.lastIndex = close + 1;
  }

  let sql = source;
  for (let index = edits.length - 1; index >= 0; index -= 1) {
    const edit = edits[index];
    sql = sql.slice(0, edit.start) + edit.value + sql.slice(edit.end);
  }
  const byColumn = new Map(replacements.map((entry) => [entry.column, entry.original]));
  return {
    sql,
    restore: (statements: ASTNode[]) => {
      if (replacements.length === 0) return;
      let ordinal = 0;
      const visitNodeSql = (statementsToVisit: ASTNode[]) => {
        for (const statement of statementsToVisit) {
          if (statement.type !== "create" || statement.keyword !== "table" || !Array.isArray(statement.create_definitions)) continue;
          for (const definition of statement.create_definitions) {
            if (definition.resource !== "column") continue;
            const original = byColumn.get(ordinal);
            if (original !== undefined && definition.definition) definition.definition.dataType = original;
            ordinal += 1;
          }
        }
      };
      const visitOracle = (statementsToVisit: ASTNode[]) => {
        for (const statement of statementsToVisit) {
          if (statement.operation !== "create" || statement.object !== "table") continue;
          for (const definition of statement.table?.relational_properties ?? []) {
            if (definition.resource !== "column") continue;
            const original = byColumn.get(ordinal);
            if (original !== undefined && definition.type) definition.type.type = original;
            ordinal += 1;
          }
        }
      };
      if (database === "oraclesql") visitOracle(statements);
      else visitNodeSql(statements);
    },
  };
}
