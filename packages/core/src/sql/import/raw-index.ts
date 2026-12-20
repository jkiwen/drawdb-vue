import type { DatabaseType } from "../../models/diagram.ts";
import type { ASTNode } from "./shared.ts";
import { readSqlProtectedToken, rewriteSqlSource } from "./sql-lexical.ts";

/**
 * Lossless index text recovered from the input SQL. The third-party grammar
 * flattens several expression and predicate forms, so these non-enumerable
 * annotations carry the original spelling to the index readers.
 */
export const RAW_INDEX_EXPRESSION = Symbol("drawdb.index-expression");
export const RAW_INDEX_WHERE = Symbol("drawdb.index-where");

interface RawIndexClause {
  keys: string[];
  where?: string;
}

function defineRaw(node: ASTNode, key: symbol, value: string): void {
  Object.defineProperty(node, key, {
    value,
    enumerable: false,
    configurable: true,
  });
}

function splitStatements(sql: string, database: DatabaseType): string[] {
  const statements: string[] = [];
  let start = 0;
  let cursor = 0;
  while (cursor < sql.length) {
    const token = readSqlProtectedToken(sql, cursor, database);
    if (token) {
      cursor = token.end;
    } else if (sql[cursor] === ";") {
      statements.push(sql.slice(start, cursor));
      start = cursor + 1;
      cursor += 1;
    } else {
      cursor += 1;
    }
  }
  statements.push(sql.slice(start));
  return statements;
}

function skipTrivia(
  sql: string,
  from: number,
  database: DatabaseType,
): number {
  let cursor = from;
  while (cursor < sql.length) {
    if (/\s/.test(sql[cursor])) {
      cursor += 1;
      continue;
    }
    const token = readSqlProtectedToken(sql, cursor, database);
    if (
      token &&
      (token.kind === "line-comment" || token.kind === "block-comment")
    ) {
      cursor = token.end;
      continue;
    }
    break;
  }
  return cursor;
}

function findClosing(
  sql: string,
  open: number,
  database: DatabaseType,
): number {
  let depth = 0;
  let cursor = open;
  while (cursor < sql.length) {
    const token = readSqlProtectedToken(sql, cursor, database);
    if (token) {
      cursor = token.end;
      continue;
    }
    if (sql[cursor] === "(") depth += 1;
    if (sql[cursor] === ")") {
      depth -= 1;
      if (depth === 0) return cursor;
    }
    cursor += 1;
  }
  return -1;
}

function splitKeys(inner: string, database: DatabaseType): string[] {
  const keys: string[] = [];
  let start = 0;
  let depth = 0;
  let cursor = 0;
  while (cursor < inner.length) {
    const token = readSqlProtectedToken(inner, cursor, database);
    if (token) {
      cursor = token.end;
      continue;
    }
    if (inner[cursor] === "(") depth += 1;
    else if (inner[cursor] === ")") depth -= 1;
    else if (inner[cursor] === "," && depth === 0) {
      keys.push(inner.slice(start, cursor).trim());
      start = cursor + 1;
    }
    cursor += 1;
  }
  keys.push(inner.slice(start).trim());
  return keys.filter(Boolean);
}

function isWordChar(char: string | undefined): boolean {
  return char !== undefined && /[A-Za-z0-9_$]/.test(char);
}

function findTopLevelWhere(
  sql: string,
  from: number,
  database: DatabaseType,
): number {
  let depth = 0;
  let cursor = from;
  while (cursor < sql.length) {
    const token = readSqlProtectedToken(sql, cursor, database);
    if (token) {
      cursor = token.end;
      continue;
    }
    if (sql[cursor] === "(") depth += 1;
    else if (sql[cursor] === ")") depth = Math.max(0, depth - 1);
    if (
      depth === 0 &&
      sql.slice(cursor, cursor + 5).toUpperCase() === "WHERE" &&
      !isWordChar(sql[cursor - 1]) &&
      !isWordChar(sql[cursor + 5])
    ) {
      return cursor;
    }
    cursor += 1;
  }
  return -1;
}

function readRawIndexClause(
  statement: string,
  database: DatabaseType,
): RawIndexClause | undefined {
  const start = skipTrivia(statement, 0, database);
  const header =
    /^CREATE\s+(?:(?:UNIQUE|FULLTEXT|SPATIAL)\s+)*INDEX\b/i.exec(
      statement.slice(start),
    );
  if (!header) return undefined;
  const open = statement.indexOf("(", start + header[0].length);
  if (open === -1) return undefined;
  const close = findClosing(statement, open, database);
  if (close === -1) return undefined;
  const whereAt = findTopLevelWhere(statement, close + 1, database);
  const where = whereAt === -1 ? undefined : statement.slice(whereAt + 5).trim();
  return {
    keys: splitKeys(statement.slice(open + 1, close), database),
    ...(where ? { where } : {}),
  };
}

function withoutDirection(key: string): string {
  return key.replace(/\s+(?:ASC|DESC)\s*$/i, "").trim();
}

function isPlainColumn(node: ASTNode): boolean {
  const type = typeof node.type === "string" ? node.type : "";
  return (
    (type === "" || type === "column_ref" || type === "double_quote_string") &&
    node.collate == null &&
    node.parentheses !== true &&
    node.opclass == null
  );
}

/**
 * PostgreSQL and MySQL exporters wrap each functional key in one grouping
 * pair. Remove that wrapper on re-import so the stored expression does not
 * accumulate parentheses on every round trip.
 */
function unwrapExporterGroup(raw: string, database: DatabaseType): string {
  const trimmed = raw.trim();
  if (
    (database !== "postgres" && database !== "mysql") ||
    !trimmed.startsWith("(")
  ) {
    return trimmed;
  }
  return findClosing(trimmed, 0, database) === trimmed.length - 1
    ? trimmed.slice(1, -1).trim()
    : trimmed;
}

/**
 * Recover raw functional keys and predicate text by matching each parsed
 * CREATE INDEX statement with its source statement in order. Plain column
 * keys keep using the AST; only expressions and WHERE need recovery.
 */
export function attachRawIndexClauses(
  statements: ASTNode[],
  originalSql: string,
  database: DatabaseType,
): void {
  const rawClauses = splitStatements(originalSql, database)
    .map((statement) => readRawIndexClause(statement, database))
    .filter((clause): clause is RawIndexClause => clause !== undefined);
  const parsed = statements.filter(
    (statement) =>
      statement.type === "create" && statement.keyword === "index",
  );
  parsed.forEach((statement, position) => {
    const raw = rawClauses[position];
    if (!raw) return;
    const columns: ASTNode[] = Array.isArray(statement.index_columns)
      ? statement.index_columns
      : [];
    if (columns.length === raw.keys.length) {
      columns.forEach((column, index) => {
        if (!isPlainColumn(column)) {
          const expression = unwrapExporterGroup(
            withoutDirection(raw.keys[index]),
            database,
          );
          if (expression) defineRaw(column, RAW_INDEX_EXPRESSION, expression);
        }
      });
    }
    if (statement.where && raw.where) {
      defineRaw(statement, RAW_INDEX_WHERE, raw.where);
    }
  });
}

/**
 * SQLite has no ILIKE operator, but models imported from other dialects may
 * carry it in a stored index expression/predicate. Read it through LIKE;
 * the raw annotation above retains the original predicate text.
 */
export function bridgeSqliteILike(sql: string): string {
  return rewriteSqlSource(
    sql,
    (code) => code.replace(/\bILIKE\b/gi, "LIKE"),
    { database: "sqlite" },
  );
}
