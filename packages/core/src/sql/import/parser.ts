import nodeSqlParser from "node-sql-parser";
import oracleSqlParser from "oracle-sql-parser";
import type { DatabaseType } from "../../models/diagram.ts";
import { parseMSSQL } from "./mssql-parser.ts";
import type { ASTNode } from "./shared.ts";

const { Parser: SqlParser } = nodeSqlParser;
const { Parser: OracleParser } = oracleSqlParser;

/** node-sql-parser dialect names, keyed by our DatabaseType. */
const PARSER_DIALECTS: Record<DatabaseType, string> = {
  mysql: "mysql",
  mariadb: "mariadb",
  postgres: "postgresql",
  sqlite: "sqlite",
  mssql: "transactsql",
  oraclesql: "oracle",
  generic: "mysql",
};

const SUPPORTED_DATABASES = Object.keys(PARSER_DIALECTS) as DatabaseType[];

/**
 * Compatibility bridges for exporter output that the third-party grammars
 * spell differently. They only adjust parser input, never the imported model.
 * - MariaDB: sqlExport writes CREATE OR REPLACE TABLE; the grammar accepts
 *   CREATE TABLE.
 * - Generic/portable SQL uses ANSI double-quoted identifiers and standard
 *   identity columns; its shared MySQL grammar reads backtick identifiers
 *   and MySQL's AUTO_INCREMENT spelling.
 * - Oracle: the grammar reads unquoted identifiers and has no CREATE INDEX
 *   production, so index statements are read by `parseOracleIndex` below.
 *   Its identity syntax accepts GENERATED AS IDENTITY, not the exporter's
 *   GENERATED ALWAYS AS IDENTITY spelling.
 */
function normalizeParserSource(sql: string, database: DatabaseType): string {
  if (database === "mariadb") {
    return sql.replace(/\bCREATE\s+OR\s+REPLACE\s+TABLE\b/gi, "CREATE TABLE");
  }
  if (database === "generic") {
    return rewriteDoubleQuotedIdentifiers(sql, "`").replace(
      /\bGENERATED\s+(?:BY\s+DEFAULT|ALWAYS)\s+AS\s+IDENTITY\b/gi,
      "AUTO_INCREMENT",
    );
  }
  if (database === "oraclesql") {
    return rewriteDoubleQuotedIdentifiers(sql, "")
      .replace(
        /\bNOT\s+NULL\s+GENERATED\s+(?:BY\s+DEFAULT|ALWAYS)\s+AS\s+IDENTITY\b/gi,
        "GENERATED AS IDENTITY NOT NULL",
      )
      .replace(
        /\bGENERATED\s+(?:BY\s+DEFAULT|ALWAYS)\s+AS\s+IDENTITY\b/gi,
        "GENERATED AS IDENTITY",
      );
  }
  return sql;
}

/** Rewrite double-quoted identifiers outside string literals and comments. */
function rewriteDoubleQuotedIdentifiers(sql: string, open: string): string {
  let out = "";
  let index = 0;
  while (index < sql.length) {
    const char = sql[index];
    if (sql.startsWith("--", index)) {
      const end = sql.indexOf("\n", index + 2);
      index = end === -1 ? sql.length : end + 1;
    } else if (sql.startsWith("/*", index)) {
      const end = sql.indexOf("*/", index + 2);
      index = end === -1 ? sql.length : end + 2;
    } else if (char === "'") {
      let end = index + 1;
      while (end < sql.length) {
        if (sql[end] === "'" && sql[end + 1] === "'") end += 2;
        else if (sql[end] === "'") { end += 1; break; }
        else end += 1;
      }
      out += sql.slice(index, end);
      index = end;
    } else if (sql.startsWith("--", index)) {
      const end = sql.indexOf("\n", index);
      const stop = end === -1 ? sql.length : end;
      out += sql.slice(index, stop);
      index = stop;
    } else if (sql.startsWith("/*", index)) {
      const end = sql.indexOf("*/", index + 2);
      const stop = end === -1 ? sql.length : end + 2;
      out += sql.slice(index, stop);
      index = stop;
    } else if (char === '"') {
      let end = index + 1;
      let identifier = "";
      while (end < sql.length) {
        if (sql[end] === '"' && sql[end + 1] === '"') {
          identifier += '"';
          end += 2;
        } else if (sql[end] === '"') {
          end += 1;
          break;
        } else {
          identifier += sql[end];
          end += 1;
        }
      }
      out += open ? `${open}${identifier}${open}` : identifier;
      index = end;
    } else {
      out += char;
      index += 1;
    }
  }
  return out;
}

function splitStatements(sql: string): string[] {
  const statements: string[] = [];
  let start = 0;
  let index = 0;
  while (index < sql.length) {
    const char = sql[index];
    if (char === "'") {
      index += 1;
      while (index < sql.length) {
        if (sql[index] === "'" && sql[index + 1] === "'") index += 2;
        else if (sql[index] === "'") { index += 1; break; }
        else index += 1;
      }
    } else if (char === ";") {
      statements.push(sql.slice(start, index));
      start = index + 1;
      index += 1;
    } else index += 1;
  }
  statements.push(sql.slice(start));
  return statements.map((statement) => statement.trim()).filter(Boolean);
}

function splitIndexKeys(source: string): string[] {
  const keys: string[] = [];
  let start = 0;
  let depth = 0;
  for (let index = 0; index < source.length; index += 1) {
    if (source[index] === "(") depth += 1;
    else if (source[index] === ")") depth -= 1;
    else if (source[index] === "," && depth === 0) {
      keys.push(source.slice(start, index).trim());
      start = index + 1;
    }
  }
  keys.push(source.slice(start).trim());
  return keys.filter(Boolean);
}

/** Read one Oracle CREATE INDEX statement from normalized exporter SQL. */
function parseOracleIndex(statement: string): ASTNode | undefined {
  const match = /^CREATE\s+(UNIQUE\s+)?INDEX\s+(\S+)\s+ON\s+([^\s(]+)\s*\(([\s\S]*)\)$/i.exec(
    statement.trim(),
  );
  if (!match) return undefined;
  return {
    type: "create",
    keyword: "index",
    index: match[2],
    index_type: match[1] ? "unique" : null,
    table: { table: match[3].replace(/;+$/, "") },
    index_columns: splitIndexKeys(match[4]).map((key) => {
      const order = /\s+(ASC|DESC)\s*$/i.exec(key);
      const expression = order ? key.slice(0, order.index).trim() : key;
      return {
        ...(/^[A-Za-z_][A-Za-z0-9_$#]*$/.test(expression)
          ? { column: expression }
          : { expression }),
        ...(order ? { order_by: order[1].toLowerCase() } : {}),
      };
    }),
  };
}

/**
 * Read PostgreSQL BRIN indexes through the grammar's GIN production while
 * remembering which index methods were originally BRIN. Strings, quoted
 * identifiers and comments are skipped, so their contents are never
 * rewritten.
 */
function bridgePostgresBrin(sql: string): { sql: string; flags: boolean[] } {
  const flags: boolean[] = [];
  let out = "";
  let last = 0;
  let index = 0;
  const isWord = (char: string | undefined) =>
    char !== undefined && /[A-Za-z0-9_$]/.test(char);

  while (index < sql.length) {
    const char = sql[index];
    if (char === "'" || char === '"') {
      let end = index + 1;
      while (end < sql.length) {
        if (sql[end] === char) {
          if (sql[end + 1] === char) {
            end += 2;
            continue;
          }
          end += 1;
          break;
        }
        end += 1;
      }
      index = end;
      continue;
    }
    if (sql.startsWith("--", index)) {
      const end = sql.indexOf("\n", index);
      index = end === -1 ? sql.length : end;
      continue;
    }
    if (sql.startsWith("/*", index)) {
      const end = sql.indexOf("*/", index + 2);
      index = end === -1 ? sql.length : end + 2;
      continue;
    }
    if (char === "$") {
      const tag = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(index));
      if (tag) {
        const end = sql.indexOf(tag[0], index + tag[0].length);
        index = end === -1 ? sql.length : end + tag[0].length;
        continue;
      }
    }

    if (
      sql.slice(index, index + 5).toUpperCase() === "USING" &&
      !isWord(sql[index - 1]) &&
      !isWord(sql[index + 5])
    ) {
      let cursor = index + 5;
      while (cursor < sql.length && /\s/.test(sql[cursor])) cursor += 1;
      const method = /^(BRIN|GIN)/i.exec(sql.slice(cursor));
      const end = cursor + (method?.[0].length ?? 0);
      if (method && !isWord(sql[end])) {
        const isBrin = method[0].toUpperCase() === "BRIN";
        flags.push(isBrin);
        if (isBrin) {
          out += sql.slice(last, cursor) + "GIN";
          last = end;
        }
        index = end;
        continue;
      }
    }
    index += 1;
  }

  out += sql.slice(last);
  return { sql: out, flags };
}

/** Restore the BRIN access method on AST nodes read through the GIN bridge. */
function restorePostgresBrin(statements: ASTNode[], flags: boolean[]): void {
  let position = 0;
  for (const statement of statements) {
    if (statement.type !== "create" || statement.keyword !== "index") continue;
    const using = statement.index_using;
    const method = String(
      using?.type ?? statement.index_using_type ?? "",
    ).toLowerCase();
    if (method !== "gin") continue;
    if (flags[position++] && using && typeof using === "object") {
      using.type = "brin";
      if (statement.index_using_type !== undefined) {
        statement.index_using_type = "brin";
      }
    }
  }
}

/** Error raised when SQL cannot be parsed into a diagram. */
export class SQLImportError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "SQLImportError";
  }
}

/** True when the given database has a dedicated SQL parser. */
export function isSupportedDatabase(database: string): database is DatabaseType {
  return SUPPORTED_DATABASES.includes(database as DatabaseType);
}

/**
 * Parse a SQL script into a list of node-sql-parser AST statements.
 *
 * @throws {SQLImportError} when the database is unsupported or the SQL cannot
 * be parsed. The parser error message and location are preserved so the UI
 * can point at the offending statement.
 */
export function parseSQL(sql: string, database: DatabaseType): ASTNode[] {
  if (!isSupportedDatabase(database)) {
    throw new SQLImportError(
      `Unsupported database "${database}" for SQL import. Supported databases: ${SUPPORTED_DATABASES.join(", ")}.`,
    );
  }

  const source = String(sql ?? "").trim();
  if (!source) return [];

  try {
    if (database === "oraclesql") {
      const parser = new OracleParser();
      const ast: ASTNode[] = [];
      for (const statement of splitStatements(normalizeParserSource(source, database))) {
        // SQL line comments (including drawDB's index comments) may precede a
        // statement. The Oracle grammar rejects them, so skip comment-only
        // lines before dispatching to either parser.
        let code = statement.trimStart();
        while (code.startsWith("--")) {
          const newline = code.indexOf("\n");
          code = newline === -1 ? "" : code.slice(newline + 1).trimStart();
        }
        if (!code) continue;
        if (/^CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(code)) {
          const index = parseOracleIndex(code);
          if (index) ast.push(index);
        } else {
          const parsed = parser.parse(`${code};`);
          ast.push(...((Array.isArray(parsed) ? parsed : [parsed]) as ASTNode[]));
        }
      }
      return ast;
    }

    // The `transactsql` grammar of node-sql-parser cannot express foreign
    // keys, so SQL Server scripts are parsed by the dedicated T-SQL parser.
    if (database === "mssql") {
      return parseMSSQL(source);
    }

    const parser = new SqlParser();
    const normalized = normalizeParserSource(source, database);
    // node-sql-parser's PostgreSQL grammar accepts GIN but not its sibling
    // BRIN access method. Read BRIN through GIN and restore the method on the
    // resulting AST so exporter output using the full capability matrix can
    // be imported again.
    const brinBridge =
      database === "postgres" ? bridgePostgresBrin(normalized) : undefined;
    const ast = parser.astify(brinBridge?.sql ?? normalized, {
      database: PARSER_DIALECTS[database],
    });
    const statements: ASTNode[] = Array.isArray(ast) ? ast : [ast];
    if (brinBridge) restorePostgresBrin(statements, brinBridge.flags);
    return statements;
  } catch (error) {
    const location = (error as { location?: { start?: { line?: number; column?: number } } })
      ?.location;
    const where = location?.start?.line
      ? ` at line ${location.start.line}, column ${location.start.column}`
      : "";
    throw new SQLImportError(
      `Failed to parse SQL for database "${database}"${where}: ${(error as Error)?.message ?? String(error)}`,
      { cause: error },
    );
  }
}
