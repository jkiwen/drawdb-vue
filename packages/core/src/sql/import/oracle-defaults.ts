import { readSqlProtectedToken } from "./sql-lexical.ts";
import type { ASTNode } from "./shared.ts";

/**
 * The Oracle grammar accepts numeric column defaults but rejects quoted string
 * defaults. Read the exported literal through a unique numeric placeholder,
 * then put the original, unquoted value back on that column's AST node.
 */
export const RAW_ORACLE_STRING_DEFAULT = Symbol("drawdb.oracle.stringDefault");

const PLACEHOLDER_BASE = -9_000_000_000;

interface OracleDefaultBridge {
  sql: string;
  defaults: Map<number, string>;
}

function decodeOracleString(raw: string): string {
  return raw.slice(1, -1).replace(/''/g, "'");
}

/**
 * Replace only string literals that are the value of a DEFAULT clause in
 * executable SQL. Keyword-looking text in defaults and comments is protected
 * by the lexer and remains untouched.
 */
function bridgeOracleStringDefaults(sql: string): OracleDefaultBridge {
  const occupied = new Set(sql.match(/\d+/g) ?? []);
  let nextPlaceholder = PLACEHOLDER_BASE;
  const freshPlaceholder = () => {
    while (occupied.has(String(Math.abs(nextPlaceholder)))) nextPlaceholder -= 1;
    const placeholder = nextPlaceholder;
    occupied.add(String(Math.abs(placeholder)));
    nextPlaceholder -= 1;
    return placeholder;
  };

  const defaults = new Map<number, string>();
  let output = "";
  let cursor = 0;
  while (cursor < sql.length) {
    const protectedToken = readSqlProtectedToken(sql, cursor, "oraclesql");
    if (protectedToken) {
      output += sql.slice(cursor, protectedToken.end);
      cursor = protectedToken.end;
      continue;
    }
    if (!/[A-Za-z_]/.test(sql[cursor])) {
      output += sql[cursor];
      cursor += 1;
      continue;
    }

    let wordEnd = cursor + 1;
    while (wordEnd < sql.length && /[A-Za-z0-9_$#]/.test(sql[wordEnd])) {
      wordEnd += 1;
    }
    const word = sql.slice(cursor, wordEnd);
    output += word;
    cursor = wordEnd;
    if (word.toUpperCase() !== "DEFAULT") continue;

    let valueStart = cursor;
    while (valueStart < sql.length && /\s/.test(sql[valueStart])) valueStart += 1;
    const valueToken = readSqlProtectedToken(sql, valueStart, "oraclesql");
    if (valueToken?.kind !== "single-quoted") continue;

    const rawValue = sql.slice(valueStart, valueToken.end);
    // Keep the whitespace between DEFAULT and its value; swap only the value.
    const placeholder = freshPlaceholder();
    defaults.set(placeholder, decodeOracleString(rawValue));
    output += sql.slice(cursor, valueStart);
    output += String(placeholder);
    cursor = valueToken.end;
  }
  return { sql: output, defaults };
}

/** Parse through the literal-default bridge before dispatching to Oracle. */
export function prepareOracleParserSource(sql: string): OracleDefaultBridge {
  return bridgeOracleStringDefaults(stripOracleComments(sql));
}

/** The Oracle grammar rejects comments; omit them without touching quoted text. */
function stripOracleComments(sql: string): string {
  let output = "";
  let cursor = 0;
  while (cursor < sql.length) {
    const token = readSqlProtectedToken(sql, cursor, "oraclesql");
    if (!token) {
      output += sql[cursor];
      cursor += 1;
    } else if (token.kind === "line-comment") {
      output += "\n";
      cursor = token.end;
    } else if (token.kind === "block-comment") {
      output += " ";
      cursor = token.end;
    } else {
      output += sql.slice(cursor, token.end);
      cursor = token.end;
    }
  }
  return output;
}

/** Restore the original string values on the columns the Oracle parser read. */
export function attachOracleStringDefaults(
  ast: ASTNode[],
  defaults: ReadonlyMap<number, string>,
): void {
  if (defaults.size === 0) return;
  for (const statement of ast) {
    const properties = statement?.table?.relational_properties;
    if (!Array.isArray(properties)) continue;
    for (const property of properties as ASTNode[]) {
      if (property.resource !== "column") continue;
      const placeholder = property.default?.expr;
      if (placeholder === undefined || placeholder === null) continue;
      const original = defaults.get(Number(placeholder));
      if (original === undefined) continue;
      Object.defineProperty(property, RAW_ORACLE_STRING_DEFAULT, {
        value: original,
        enumerable: false,
      });
    }
  }
}
