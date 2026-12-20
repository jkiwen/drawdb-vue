import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  readSqlProtectedToken,
  rewriteSqlSource,
} from "./sql-lexical.ts";

const BACKSLASH = "\\";

function protectedTokens(sql: string, database: "mysql" | "mariadb"): string[] {
  const tokens: string[] = [];
  let cursor = 0;
  while (cursor < sql.length) {
    const token = readSqlProtectedToken(sql, cursor, database);
    if (token) {
      tokens.push(sql.slice(cursor, token.end));
      cursor = token.end;
    } else {
      cursor += 1;
    }
  }
  return tokens;
}

describe("dialect-aware SQL protected-token lexing", () => {
  it("keeps MySQL/MariaDB backslash escapes, doubled quotes and comment boundaries intact", () => {
    const literals = [
      `'it${BACKSLASH}'s'`,
      `'C:${BACKSLASH}${BACKSLASH}'`,
      "'it''s'",
      `"a${BACKSLASH}"b"`,
    ];
    const blockComment = `/* ; ' SELECT ${BACKSLASH} */`;
    const lineComment = `-- SELECT 'it${BACKSLASH}'s' ${BACKSLASH}\n`;
    const hashComment = `# SELECT 'C:${BACKSLASH}' ;\n`;
    const sql = `SELECT 'SELECT' AS ignored, ${literals.join(", ")}, ${
      blockComment
    } 1 ${lineComment}${hashComment}; SELECT 'next'`;

    for (const database of ["mysql", "mariadb"] as const) {
      assert.deepEqual(
        protectedTokens(sql, database),
        [
          "'SELECT'",
          ...literals,
          blockComment,
          lineComment,
          hashComment,
          "'next'",
        ],
        database,
      );
      const rewritten = rewriteSqlSource(
        sql,
        (code) => code.replace(/\bSELECT\b/g, "select"),
        { database },
      );
      assert.equal(
        rewritten,
        sql.replace(/^SELECT/, "select").replace(/; SELECT/, "; select"),
        database,
      );
    }
  });

  it("treats backslashes in standard strings as ordinary characters", () => {
    for (const database of ["postgres", "sqlite", "mssql", "generic"] as const) {
      const sql = `SELECT 'C:${BACKSLASH}' AS trailing, 'next' AS value;`;
      let cursor = 0;
      const tokens: string[] = [];
      while (cursor < sql.length) {
        const token = readSqlProtectedToken(sql, cursor, database);
        if (token) {
          tokens.push(sql.slice(cursor, token.end));
          cursor = token.end;
        } else {
          cursor += 1;
        }
      }
      assert.deepEqual(
        tokens,
        [`'C:${BACKSLASH}'`, "'next'"],
        database,
      );
    }
  });

  it("honors backslash escapes only in PostgreSQL E-prefixed strings", () => {
    const sql = `SELECT E'it${BACKSLASH}'s', e'C:${BACKSLASH}${BACKSLASH}', 'C:${BACKSLASH}', next;`;
    const tokens: string[] = [];
    let cursor = 0;
    while (cursor < sql.length) {
      const token = readSqlProtectedToken(sql, cursor, "postgres");
      if (token) {
        tokens.push(sql.slice(cursor, token.end));
        cursor = token.end;
      } else {
        cursor += 1;
      }
    }
    assert.deepEqual(tokens, [
      `'it${BACKSLASH}'s'`,
      `'C:${BACKSLASH}${BACKSLASH}'`,
      `'C:${BACKSLASH}'`,
    ]);
  });
});
