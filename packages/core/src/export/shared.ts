import type { Diagram } from "../models/diagram.ts";
import type { Field } from "../models/field.ts";
import type { PhysicalSpec } from "../models/physical.ts";
import type { Relationship } from "../models/relationship.ts";
import type { Table } from "../models/table.ts";
import type { Index, UniqueKey } from "../models/keys.ts";
import { keyColumns } from "../models/keys.ts";
import { getTypeMetadata } from "./dialect-meta.ts";

/**
 * Render the size/precision suffix of a physical type, e.g. `(255)` or
 * `(10,2)`. Prefers `length`, then `precision`/`scale`. Empty when the
 * spec carries no size at all.
 */
export function fieldSizeSuffix(spec: PhysicalSpec): string {
  if (spec.length !== undefined && spec.length !== null) {
    return `(${spec.length})`;
  }
  if (spec.precision !== undefined && spec.precision !== null) {
    return spec.scale !== undefined && spec.scale !== null
      ? `(${spec.precision},${spec.scale})`
      : `(${spec.precision})`;
  }
  return "";
}

export interface FkColumnNames {
  startColumns: (string | undefined)[];
  endColumns: (string | undefined)[];
}

export function getRelationshipFields(
  relationship: Relationship,
): Array<{ startFieldId: Relationship["startFieldId"]; endFieldId: Relationship["endFieldId"] }> {
  if (Array.isArray(relationship.fields) && relationship.fields.length > 0) {
    return relationship.fields;
  }
  return [
    {
      startFieldId: relationship.startFieldId,
      endFieldId: relationship.endFieldId,
    },
  ];
}

export function getFkColumnNames(
  relationship: Relationship,
  startTable: Table | { fields: Table["fields"] },
  endTable: Table | { fields: Table["fields"] } | undefined,
): FkColumnNames {
  const pairs = getRelationshipFields(relationship);
  const startColumns = pairs.map(
    (p) => startTable.fields.find((f) => f.id === p.startFieldId)?.name,
  );
  const endColumns = pairs.map(
    (p) => endTable?.fields.find((f) => f.id === p.endFieldId)?.name,
  );
  return { startColumns, endColumns };
}

const SQL_KEYWORDS = new Set([
  "NULL",
  "TRUE",
  "FALSE",
  "CURRENT_DATE",
  "CURRENT_TIME",
  "CURRENT_TIMESTAMP",
  "LOCALTIME",
  "LOCALTIMESTAMP",
  "SYSDATE",
  "SYSTIMESTAMP",
]);

export function isKeyword(str: string): boolean {
  if (typeof str !== "string") return false;
  return SQL_KEYWORDS.has(str.toUpperCase());
}

export function isFunction(str: string): boolean {
  return /\w+\([^)]*\)$/.test(str);
}

export function escapeQuotes(str: string): string {
  return str.replace(/[']/g, "'$&");
}

/**
 * Escape a value for a single-quoted SQL string literal.
 *
 * Every dialect doubles a single quote. MySQL and MariaDB additionally treat
 * a backslash as an escape introducer in their default SQL mode, so a literal
 * backslash must be doubled there or sequences such as `\n` or `\t` change
 * the value. Raw newlines are valid inside quoted strings in both modes and
 * need no escape.
 */
export function escapeSqlString(str: string, database?: string): string {
  const standard = str.replace(/[']/g, "'$&");
  if (database !== "mysql" && database !== "mariadb") return standard;
  return standard.replace(/\\/g, "\\\\");
}

export function parseDefault(
  field: Field,
  database: string,
): string | number | boolean | undefined {
  if (typeof field.default !== "string") {
    return field.default;
  }

  const typeInfo = getTypeMetadata(database, field.fieldType.type);
  if (
    isFunction(field.default) ||
    isKeyword(field.default) ||
    (typeInfo && !typeInfo.hasQuotes)
  ) {
    return field.default;
  }

  return `'${escapeSqlString(field.default, database)}'`;
}

export function exportFieldComment(comment: string): string {
  if (comment === "") {
    return "";
  }

  return comment
    .split("\n")
    .map((commentLine) => `\t-- ${commentLine}\n`)
    .join("");
}

/**
 * SQLite has no COMMENT ON syntax. Keep field comments as line comments with
 * an explicit prefix so the importer can tell them apart from the trace and
 * logical-name comments that precede a column.
 */
export function exportSqliteFieldComment(comment: string): string {
  if (comment === "") return "";
  return comment
    .split("\n")
    .map((line) => `\t-- drawdb:comment: ${escapeSqliteCommentLine(line)}\n`)
    .join("");
}

/**
 * A line comment cannot contain a line break. Escape backslashes first so the
 * decoder can distinguish a literal `\r` from an encoded carriage return.
 */
export function escapeSqliteCommentLine(line: string): string {
  return line.replace(/\\/g, "\\\\").replace(/\r/g, "\\r");
}

/**
 * SQLite table descriptions are block comments: an embedded star-slash pair
 * would end the comment early. Escape it with a backslash before the slash;
 * literal backslashes are doubled so the escape remains reversible.
 */
export function escapeSqliteBlockComment(comment: string): string {
  return comment.replace(/\\/g, "\\\\").replace(/\*\//g, "*\\/");
}

/**
 * Comment line carrying the logical attribute name when it diverges from the
 * physical field name (spec Q7). Empty when there is no pairing or the names
 * are identical, so existing diagrams keep byte-identical output.
 */
export function exportLogicalNameComment(table: Table, field: Field): string {
  const attribute = table.logical?.attributes?.find(
    (a) => a.fieldId === field.id,
  );
  if (!attribute || attribute.name === field.name) {
    return "";
  }
  return `\t-- ${attribute.name}\n`;
}

/**
 * The columns of an index, in index order, quoted for the dialect. A
 * column that names a direction carries it; a reader that dropped it would
 * export an index the database builds in the wrong order.
 */
export function indexColumnList(
  table: Table,
  index: Index,
  quote: (s: string) => string,
): string {
  return keyColumns(index)
    .map((column) => {
      const name =
        table.fields.find((field) => String(field.id) === String(column.fieldId))
          ?.name ?? String(column.fieldId);
      const quoted = quote(name);
      return column.order ? `${quoted} ${column.order.toUpperCase()}` : quoted;
    })
    .join(", ");
}

/**
 * The primary key of a table, read from its key object.
 *
 * The name is printed when it is known: a named constraint is what an erwin
 * document carries and what a DBA looks for in a script.
 */
export function primaryKeyFragment(
  table: Table,
  quote: (s: string) => string,
): string {
  const key = table.primaryKey;
  if (!key) return "";
  const columns = keyColumns(key)
    .map((column) => table.fields.find((f) => String(f.id) === String(column.fieldId))?.name)
    .filter((name): name is string => Boolean(name));
  if (columns.length === 0) return "";

  const name = String(key.name ?? "").trim();
  const constraint = name ? `CONSTRAINT ${quote(name)} ` : "";
  return `,
	${constraint}PRIMARY KEY(${columns.map((column) => quote(column)).join(", ")})`;
}

export function uniqueConstraintClause(
  table: Table,
  quote: (s: string) => string,
): string {
  const namesOf = (key: UniqueKey): string[] =>
    keyColumns(key)
      .map((column) => table.fields.find((f) => String(f.id) === String(column.fieldId))?.name)
      .filter((name): name is string => Boolean(name));

  const keys = (table.uniqueKeys ?? []).filter((key) => namesOf(key).length > 0);
  if (keys.length === 0) return "";

  const rows = keys.map(
    (key) =>
      `\tCONSTRAINT ${quote(String(key.name ?? ""))} UNIQUE (${namesOf(key)
        .map((name) => quote(name))
        .join(", ")})`,
  );
  return "," + "\n" + rows.join("," + "\n");
}

export function getInlineFK(
  table: Table,
  diagram: Diagram,
  quote: (s: string) => string,
): string {
  const fks: string[] = [];
  for (const r of diagram.relationships) {
    if (r.startTableId === table.id) {
      const endTable = diagram.tables.find((t) => t.id === r.endTableId);
      if (!endTable) continue;
      const { startColumns, endColumns } = getFkColumnNames(r, table, endTable);
      const name = r.name?.trim();
      fks.push(
        `\t${name ? `CONSTRAINT ${quote(name)} ` : ""}FOREIGN KEY (${startColumns
          .map((c) => quote(String(c)))
          .join(", ")}) REFERENCES ${quote(endTable.name)}(${endColumns
          .map((c) => quote(String(c)))
          .join(", ")})\n\tON UPDATE ${r.updateConstraint?.toUpperCase() ?? "NO ACTION"} ON DELETE ${r.deleteConstraint?.toUpperCase() ?? "NO ACTION"}`,
      );
    }
  }
  return fks.join(",\n");
}
