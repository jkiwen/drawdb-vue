/**
 * Small, dependency-free SQL lexical helpers shared by parser compatibility
 * rewrites and index-clause recovery. They deliberately keep quoted text and
 * comments verbatim: compatibility rewrites may only touch executable SQL.
 */

import type { DatabaseType } from "../../models/diagram.ts";

export type SqlProtectedKind =
  | "line-comment"
  | "block-comment"
  | "single-quoted"
  | "double-quoted"
  | "backtick-quoted"
  | "bracket-quoted"
  | "dollar-quoted";

export interface SqlProtectedToken {
  kind: SqlProtectedKind;
  end: number;
}

function readDelimited(
  sql: string,
  start: number,
  close: string,
  backslashEscapes: boolean,
): number {
  let index = start + 1;
  while (index < sql.length) {
    if (backslashEscapes && sql[index] === "\\") {
      index += 2;
    } else if (sql[index] === close) {
      if (sql[index + 1] === close) index += 2;
      else return index + 1;
    } else {
      index += 1;
    }
  }
  return sql.length;
}

function supportsBackslashEscapes(database: DatabaseType): boolean {
  return database === "mysql" || database === "mariadb";
}

/**
 * PostgreSQL E'...' strings use backslash escapes even though ordinary quoted
 * strings do not. The prefix must be a standalone word immediately before the
 * opening quote.
 */
function isPostgresEscapeString(
  sql: string,
  index: number,
  database: DatabaseType,
): boolean {
  if (database !== "postgres" || sql[index] !== "'") return false;
  const prefix = sql[index - 1];
  if (prefix !== "E" && prefix !== "e") return false;
  return !/[A-Za-z0-9_$]/.test(sql[index - 2] ?? "");
}

/** Read one protected SQL token starting at `index`, if there is one. */
export function readSqlProtectedToken(
  sql: string,
  index: number,
  database: DatabaseType = "generic",
): SqlProtectedToken | undefined {
  const char = sql[index];
  if (sql.startsWith("--", index)) {
    const newline = sql.indexOf("\n", index + 2);
    return {
      kind: "line-comment",
      end: newline === -1 ? sql.length : newline + 1,
    };
  }
  if (char === "#" && supportsBackslashEscapes(database)) {
    const newline = sql.indexOf("\n", index + 1);
    return {
      kind: "line-comment",
      end: newline === -1 ? sql.length : newline + 1,
    };
  }
  if (sql.startsWith("/*", index)) {
    const close = sql.indexOf("*/", index + 2);
    return { kind: "block-comment", end: close === -1 ? sql.length : close + 2 };
  }
  if (char === "'") {
    return {
      kind: "single-quoted",
      end: readDelimited(
        sql,
        index,
        "'",
        supportsBackslashEscapes(database) ||
          isPostgresEscapeString(sql, index, database),
      ),
    };
  }
  if (char === '"') {
    return {
      kind: "double-quoted",
      end: readDelimited(
        sql,
        index,
        '"',
        supportsBackslashEscapes(database),
      ),
    };
  }
  if (char === "`") {
    return {
      kind: "backtick-quoted",
      end: readDelimited(sql, index, "`", false),
    };
  }
  if (char === "[") {
    return {
      kind: "bracket-quoted",
      end: readDelimited(sql, index, "]", false),
    };
  }
  if (char === "$" && !/[A-Za-z0-9_$]/.test(sql[index - 1] ?? "")) {
    const tag = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(index));
    if (tag) {
      const close = sql.indexOf(tag[0], index + tag[0].length);
      if (close !== -1) {
        return { kind: "dollar-quoted", end: close + tag[0].length };
      }
    }
  }
  return undefined;
}

export interface SqlSourceRewriteOptions {
  /** Dialect whose literal and identifier quoting rules the lexer follows. */
  database?: DatabaseType;
  /** Convert ANSI double-quoted identifiers to this delimiter ("" unquotes). */
  rewriteDoubleQuotedIdentifiers?: string;
}

function rewriteDoubleQuoted(
  token: string,
  delimiter: string,
): string {
  const content = token
    .slice(1, -1)
    .replace(/""/g, '"');
  if (!delimiter) return content;
  return `${delimiter}${content.replaceAll(
    delimiter,
    `${delimiter}${delimiter}`,
  )}${delimiter}`;
}

/**
 * Apply `rewriteCode` only to executable SQL. Strings, quoted identifiers,
 * comments and dollar-quoted bodies are copied unchanged (except an explicit
 * identifier-delimiter rewrite for double quotes).
 */
export function rewriteSqlSource(
  sql: string,
  rewriteCode: (code: string) => string,
  options: SqlSourceRewriteOptions = {},
): string {
  let output = "";
  let codeStart = 0;
  let cursor = 0;
  const database = options.database ?? "generic";
  while (cursor < sql.length) {
    const token = readSqlProtectedToken(sql, cursor, database);
    if (!token) {
      cursor += 1;
      continue;
    }
    if (codeStart < cursor) {
      output += rewriteCode(sql.slice(codeStart, cursor));
    }
    const raw = sql.slice(cursor, token.end);
    if (
      token.kind === "double-quoted" &&
      options.rewriteDoubleQuotedIdentifiers !== undefined
    ) {
      output += rewriteDoubleQuoted(
        raw,
        options.rewriteDoubleQuotedIdentifiers,
      );
    } else {
      output += raw;
    }
    cursor = token.end;
    codeStart = cursor;
  }
  if (codeStart < sql.length) output += rewriteCode(sql.slice(codeStart));
  return output;
}

export interface SqlStandardStringBridge {
  /** SQL with ordinary backslashes hidden in standard quoted literals. */
  sql: string;
  /** Restore the hidden characters in string values of a parsed AST. */
  restore<T>(value: T): T;
}

function chooseBridgeMarker(sql: string): string {
  for (let code = 0xe000; code <= 0xf8ff; code += 1) {
    const marker = String.fromCharCode(code);
    if (!sql.includes(marker)) return marker;
  }
  let marker = "__DRAWDB_BACKSLASH__";
  while (sql.includes(marker)) marker += "_";
  return marker;
}

function restoreBridgeMarker(
  value: unknown,
  marker: string,
  seen: WeakSet<object>,
): unknown {
  if (typeof value === "string") {
    return value.includes(marker)
      ? value.replaceAll(marker, "\\")
      : value;
  }
  if (value === null || typeof value !== "object" || seen.has(value)) {
    return value;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      value[index] = restoreBridgeMarker(value[index], marker, seen);
    }
  } else {
    for (const key of Object.keys(value)) {
      const record = value as Record<string, unknown>;
      record[key] = restoreBridgeMarker(record[key], marker, seen);
    }
  }
  return value;
}

/**
 * node-sql-parser's PostgreSQL and SQLite lexers decode backslash sequences
 * inside ordinary quoted literals as if they were MySQL strings. In those two
 * dialects only doubled quotes delimit standard single-quoted strings and
 * backslashes are ordinary characters. Hide the backslashes behind a
 * collision-free, same-length marker before parsing, then restore the AST's
 * string values. PostgreSQL E'...' strings retain their escape semantics.
 *
 * Other dialects are returned unchanged: MySQL/MariaDB genuinely use
 * backslash escapes, while Oracle and T-SQL have separate parsing paths.
 */
export function bridgeStandardStringBackslashes(
  sql: string,
  database: DatabaseType,
): SqlStandardStringBridge {
  const unchanged: SqlStandardStringBridge = {
    sql,
    restore: <T>(value: T): T => value,
  };
  if (database !== "postgres" && database !== "sqlite") return unchanged;
  if (!sql.includes("\\")) return unchanged;

  const marker = chooseBridgeMarker(sql);
  let output = "";
  let last = 0;
  let cursor = 0;
  let changed = false;
  while (cursor < sql.length) {
    const token = readSqlProtectedToken(sql, cursor, database);
    if (!token) {
      cursor += 1;
      continue;
    }
    const raw = sql.slice(cursor, token.end);
    const standardQuotedToken =
      token.kind === "double-quoted" ||
      (token.kind === "single-quoted" &&
        !isPostgresEscapeString(sql, cursor, database));
    if (standardQuotedToken && raw.includes("\\")) {
      output += sql.slice(last, cursor) + raw.replaceAll("\\", marker);
      last = token.end;
      changed = true;
    }
    cursor = token.end;
  }
  if (!changed) return unchanged;
  output += sql.slice(last);
  return {
    sql: output,
    restore: <T>(value: T): T =>
      restoreBridgeMarker(value, marker, new WeakSet<object>()) as T,
  };
}
