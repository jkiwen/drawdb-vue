import nodeSqlParser from "node-sql-parser";
import oracleSqlParser from "oracle-sql-parser";
import type { DatabaseType } from "../../models/diagram.ts";
import { parseMSSQL } from "./mssql-parser.ts";
import {
  attachOracleStringDefaults,
  prepareOracleParserSource,
} from "./oracle-defaults.ts";
import type { ASTNode } from "./shared.ts";
import { attachRawIndexClauses, bridgeSqliteILike } from "./raw-index.ts";
import { bridgeDeclaredTypes } from "./type-bridge.ts";
import { bridgeEmptyTables } from "./empty-tables.ts";
import { bridgeGenericComments } from "./generic-comments.ts";
import { bridgeMSSQLComments } from "./mssql-comments.ts";
import { bridgeSqliteComments } from "./sqlite-comments.ts";
import { bridgeOracleQuotedIdentifiers } from "./oracle-identifiers.ts";
import {
  bridgeStandardStringBackslashes,
  readSqlProtectedToken,
  rewriteSqlSource,
} from "./sql-lexical.ts";

const { Parser: SqlParser } = nodeSqlParser;
const { Parser: OracleParser } = oracleSqlParser;

/** node-sql-parser dialect names, keyed by our DatabaseType. */
const PARSER_DIALECTS: Record<DatabaseType, string> = {
  mysql: "mysql",
  // MariaDB's grammar rejects `ALTER TABLE ... ADD ... FOREIGN KEY`, which the
  // exporter emits. The MySQL grammar has the same AST and reads that form.
  mariadb: "mysql",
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
    return rewriteSqlSource(
      sql,
      (code) =>
        code.replace(/\bCREATE\s+OR\s+REPLACE\s+TABLE\b/gi, "CREATE TABLE"),
      { database },
    );
  }
  if (database === "generic") {
    return rewriteSqlSource(
      sql,
      (code) =>
        code.replace(
          /\bGENERATED\s+(?:BY\s+DEFAULT|ALWAYS)\s+AS\s+IDENTITY\b/gi,
          "AUTO_INCREMENT",
        ),
      { database, rewriteDoubleQuotedIdentifiers: "`" },
    );
  }
  if (database === "oraclesql") {
    return rewriteSqlSource(
      sql,
      (code) =>
        code
          .replace(
            /\bNOT\s+NULL\s+GENERATED\s+(?:BY\s+DEFAULT|ALWAYS)\s+AS\s+IDENTITY\b/gi,
            "GENERATED AS IDENTITY NOT NULL",
          )
          .replace(
            /\bGENERATED\s+(?:BY\s+DEFAULT|ALWAYS)\s+AS\s+IDENTITY\b/gi,
            "GENERATED AS IDENTITY",
          ),
      { database, rewriteDoubleQuotedIdentifiers: "" },
    );
  }
  return sql;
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
 * The Oracle grammar cannot read `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN
 * KEY`, the form the exporter uses for keys after CREATE TABLE. Turn that one
 * statement into an explicit alter node the Oracle importer applies in a
 * second pass, after every table exists.
 */
function parseOracleForeignKeyAlter(statement: string): ASTNode | undefined {
  const match = /^ALTER\s+TABLE\s+([^\s]+)\s+ADD\s+(?:CONSTRAINT\s+([^\s]+)\s+)?FOREIGN\s+KEY\s*\(([^)]*)\)\s+REFERENCES\s+([^\s(]+)\s*\(([^)]*)\)(?:\s+ON\s+DELETE\s+(CASCADE|SET\s+NULL|SET\s+DEFAULT|RESTRICT|NO\s+ACTION))?(?:\s+ON\s+UPDATE\s+(CASCADE|SET\s+NULL|SET\s+DEFAULT|RESTRICT|NO\s+ACTION))?$/i.exec(statement.trim());
  if (!match) return undefined;
  const columns = (text: string) => text.split(",").map((name) => name.trim()).filter(Boolean);
  return {
    type: "alter",
    operation: "alter",
    object: "table",
    table: { name: match[1] },
    add_constraint: {
      resource: "constraint",
      name: match[2],
      constraint: {
        foreign_key: "foreign key",
        columns: columns(match[3]),
        reference: {
          type: "reference",
          object: { name: match[4] },
          columns: columns(match[5]),
          on_delete: match[6]?.toLowerCase() ?? null,
          on_update: match[7]?.toLowerCase() ?? null,
        },
      },
    },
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
    const token = readSqlProtectedToken(sql, index, "postgres");
    if (token) {
      index = token.end;
      continue;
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
      const oracleComments = bridgeGenericComments(source);
      const identifierBridge = bridgeOracleQuotedIdentifiers(
        oracleComments.sql,
      );
      const emptyTables = bridgeEmptyTables(
        normalizeParserSource(identifierBridge.sql, database),
      );
      const typeBridge = bridgeDeclaredTypes(
        emptyTables.sql,
        database,
      );
      const oracleSource = prepareOracleParserSource(typeBridge.sql);
      for (const statement of splitStatements(oracleSource.sql)) {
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
        } else if (/^ALTER\s+TABLE\b/i.test(code)) {
          const alter = parseOracleForeignKeyAlter(code);
          if (alter) ast.push(alter);
          else parser.parse(`${code};`);
        } else {
          const parsed = parser.parse(`${code};`);
          const statements = (
            Array.isArray(parsed) ? parsed : [parsed]
          ) as ASTNode[];
          attachOracleStringDefaults(statements, oracleSource.defaults);
          ast.push(...statements);
        }
      }
      typeBridge.restore(ast);
      emptyTables.restore(ast);
      identifierBridge.restore(ast);
      oracleComments.restore(ast);
      return ast;
    }

    // The `transactsql` grammar of node-sql-parser cannot express foreign
    // keys, so SQL Server scripts are parsed by the dedicated T-SQL parser.
    if (database === "mssql") {
      const mssqlComments = bridgeMSSQLComments(source);
      const statement = parseMSSQL(mssqlComments.sql);
      mssqlComments.restore(statement);
      return statement;
    }

    const parser = new SqlParser();
    const normalized = normalizeParserSource(source, database);
    const sqliteComments =
      database === "sqlite" ? bridgeSqliteComments(source) : undefined;
    const comments =
      database === "generic"
        ? bridgeGenericComments(normalized)
        : { sql: normalized, restore: () => {} };
    const emptyTables = bridgeEmptyTables(comments.sql);
    const typeBridge = bridgeDeclaredTypes(emptyTables.sql, database);
    // The third-party PostgreSQL/SQLite lexers treat backslashes as escapes
    // inside ordinary quoted values. Protect those characters first, then
    // restore string values (including AST-rendered predicates) afterwards.
    const stringBridge = bridgeStandardStringBackslashes(
      typeBridge.sql,
      database,
    );
    // node-sql-parser's PostgreSQL grammar accepts GIN but not its sibling
    // BRIN access method. Read BRIN through GIN and restore the method on the
    // resulting AST so exporter output using the full capability matrix can
    // be imported again.
    const brinBridge =
      database === "postgres"
        ? bridgePostgresBrin(stringBridge.sql)
        : undefined;
    const parserInput =
      database === "sqlite"
        ? bridgeSqliteILike(brinBridge?.sql ?? stringBridge.sql)
        : (brinBridge?.sql ?? stringBridge.sql);
    const ast = parser.astify(parserInput, {
      database: PARSER_DIALECTS[database],
    });
    const statements: ASTNode[] = stringBridge.restore(
      (Array.isArray(ast) ? ast : [ast]) as ASTNode[],
    );
    typeBridge.restore(statements);
    emptyTables.restore(statements);
    comments.restore(statements);
    if (brinBridge) restorePostgresBrin(statements, brinBridge.flags);
    sqliteComments?.restore(statements);
    attachRawIndexClauses(statements, source, database);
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
