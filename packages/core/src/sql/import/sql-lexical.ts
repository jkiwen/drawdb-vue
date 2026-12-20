/**
 * Small, dependency-free SQL lexical helpers shared by parser compatibility
 * rewrites and index-clause recovery. They deliberately keep quoted text and
 * comments verbatim: compatibility rewrites may only touch executable SQL.
 */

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

function readDelimited(sql: string, start: number, close: string): number {
  let index = start + 1;
  while (index < sql.length) {
    if (sql[index] === "\\") {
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

/** Read one protected SQL token starting at `index`, if there is one. */
export function readSqlProtectedToken(
  sql: string,
  index: number,
): SqlProtectedToken | undefined {
  const char = sql[index];
  if (sql.startsWith("--", index)) {
    const newline = sql.indexOf("\n", index + 2);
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
    return { kind: "single-quoted", end: readDelimited(sql, index, "'") };
  }
  if (char === '"') {
    return { kind: "double-quoted", end: readDelimited(sql, index, '"') };
  }
  if (char === "`") {
    return { kind: "backtick-quoted", end: readDelimited(sql, index, "`") };
  }
  if (char === "[") {
    return { kind: "bracket-quoted", end: readDelimited(sql, index, "]") };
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
  /** Convert ANSI double-quoted identifiers to this delimiter ("" unquotes). */
  rewriteDoubleQuotedIdentifiers?: string;
}

function rewriteDoubleQuoted(
  token: string,
  delimiter: string,
): string {
  const content = token
    .slice(1, -1)
    .replace(/\\"/g, '"')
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
  while (cursor < sql.length) {
    const token = readSqlProtectedToken(sql, cursor);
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
