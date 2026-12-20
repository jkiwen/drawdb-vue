import type { IndexColumn, IndexType } from "../../models/keys.ts";
import type { FieldId } from "../../models/field.ts";
import type { Table } from "../../models/table.ts";
import type { ASTNode } from "./shared.ts";

const INDEX_TYPES: readonly IndexType[] = [
  "btree",
  "hash",
  "gist",
  "gin",
  "brin",
  "fulltext",
  "spatial",
];

function asIndexType(value: unknown): IndexType | undefined {
  const normalized = String(value ?? "").trim().toLowerCase();
  return INDEX_TYPES.includes(normalized as IndexType)
    ? (normalized as IndexType)
    : undefined;
}

/**
 * Read the uniqueness and optional method from a parsed CREATE INDEX node.
 * MySQL/MariaDB expose FULLTEXT/SPATIAL in `index_type`; PostgreSQL exposes
 * the method in `index_using.type`.
 */
export function readImportedIndexKind(statement: ASTNode): {
  unique: boolean;
  type?: IndexType;
} {
  const keyword = String(statement.index_type ?? "").toLowerCase();
  const method =
    asIndexType(statement.index_using?.type) ??
    asIndexType(statement.index_using_type) ??
    asIndexType(keyword);
  return {
    unique: keyword === "unique" || statement.unique === true,
    ...(method ? { type: method } : {}),
  };
}

/** Read an optional ASC/DESC direction from an imported index key. */
export function readImportedIndexOrder(
  column: ASTNode,
): "asc" | "desc" | undefined {
  const order = String(column.order_by ?? column.order ?? "").toLowerCase();
  return order === "asc" || order === "desc" ? order : undefined;
}

function readColumnReference(node: ASTNode | undefined): string {
  const column = node?.column;
  if (typeof column === "string") return column;
  if (column && typeof column === "object") {
    if (typeof column.expr?.value === "string") return column.expr.value;
    if (typeof column.value === "string") return column.value;
  }
  if (typeof node?.value === "string") return node.value;
  return "";
}

function readFunctionName(name: ASTNode | string | undefined): string {
  if (typeof name === "string") return name;
  if (Array.isArray(name?.name)) {
    return name.name
      .map((part: ASTNode) => String(part?.value ?? part?.name ?? ""))
      .join(".");
  }
  return String(name?.value ?? name?.name ?? "");
}

/**
 * Rebuild a key-part or predicate expression from a parser node. Exporters
 * store expressions as text, so a round trip needs stable canonical SQL
 * instead of the parser's nested objects.
 */
export function renderImportedExpression(node: ASTNode | string | undefined): string {
  if (node === undefined || node === null) return "";
  if (typeof node === "string") return node;
  switch (node.type) {
    case "column_ref":
      return readColumnReference(node);
    case "function":
      return `${readFunctionName(node.name)}(${(node.args?.value ?? [])
        .map((argument: ASTNode) => renderImportedExpression(argument))
        .join(", ")})`;
    case "binary_expr": {
      const operator = String(node.operator ?? "");
      const right =
        operator.toUpperCase() === "IN" && node.right?.type === "expr_list"
          ? `(${renderImportedExpression(node.right)})`
          : renderImportedExpression(node.right);
      const rendered = `${renderImportedExpression(node.left)} ${operator} ${right}`;
      return node.parentheses ? `(${rendered})` : rendered;
    }
    case "unary_expr": {
      const rendered = `${node.operator ?? ""}${renderImportedExpression(node.expr)}`;
      return node.parentheses ? `(${rendered})` : rendered;
    }
    case "expr_list":
      return (node.value ?? [])
        .map((value: ASTNode) => renderImportedExpression(value))
        .join(", ");
    case "single_quote_string":
    case "double_quote_string":
      return `'${String(node.value ?? "").replace(/'/g, "''")}'`;
    case "null":
      return "NULL";
    case "number":
    case "bool":
    case "origin":
    case "raw_expression":
    case "var":
      return String(node.value ?? "");
    default:
      return typeof node.value === "string" || typeof node.value === "number"
        ? String(node.value)
        : "";
  }
}

/** Read one key part, keeping expression and direction as model fields. */
export function readImportedIndexColumn(
  column: ASTNode,
  table: Table,
): IndexColumn {
  const order = readImportedIndexOrder(column);
  const direction = order ? { order } : {};
  const type = typeof column.type === "string" ? column.type : "";
  // SQLite reports a double-quoted column in an index key as
  // `double_quote_string`; at the top level that node is an identifier, not
  // a string literal inside an expression.
  const plainColumn =
    type === "" || type === "column_ref" || type === "double_quote_string";
  if (!plainColumn) {
    return {
      fieldId:
        table.fields[0]?.id ??
        "",
      expression: renderImportedExpression(column).trim(),
      ...direction,
    };
  }
  const name = readColumnReference(column);
  return {
    fieldId: table.fields.find((field) => field.name === name)?.id ?? name,
    ...direction,
  };
}

/** Read the predicate of a partial index as SQL text. */
export function readImportedIndexWhere(statement: ASTNode): string | undefined {
  const where = statement.where;
  if (!where) return undefined;
  const text = renderImportedExpression(where).trim();
  return text || undefined;
}

/** Read the non-key columns of a covering index. */
export function readImportedIndexInclude(
  statement: ASTNode,
  table: Table,
): FieldId[] | undefined {
  const columns: ASTNode[] =
    statement.include?.columns ?? statement.index_include ?? [];
  const ids = columns
    .map((column) => readColumnReference(column))
    .filter(Boolean)
    .map(
      (name) =>
        table.fields.find((field) => field.name === name)?.id ?? name,
    );
  return ids.length > 0 ? ids : undefined;
}
