import type { IndexColumn, IndexType } from "../../models/keys.ts";
import type { FieldId } from "../../models/field.ts";
import type { Table } from "../../models/table.ts";
import { RAW_INDEX_EXPRESSION, RAW_INDEX_WHERE } from "./raw-index.ts";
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

function wrapParentheses(node: ASTNode, rendered: string): string {
  return node.parentheses === true ? `(${rendered})` : rendered;
}

function readCollationName(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const name = (value as ASTNode).collate?.name ?? (value as ASTNode).name;
    if (typeof name === "string") return name;
    if (name && typeof name === "object") {
      const text = String(name.value ?? "");
      return name.type === "double_quote_string"
        ? `"${text.replace(/"/g, '""')}"`
        : text;
    }
  }
  return "";
}

function renderCastTarget(target: unknown): string {
  if (typeof target === "string") return target;
  if (!target || typeof target !== "object") {
    throw new Error("Cannot render an empty SQL CAST target");
  }
  const entry = target as ASTNode;
  const name = String(entry.dataType ?? entry.type ?? entry.value ?? "").trim();
  if (!name) throw new Error("Cannot render SQL CAST target without a type name");
  if (entry.length === undefined || entry.length === null) return name;
  const scale =
    entry.scale === undefined || entry.scale === null ? "" : `, ${entry.scale}`;
  return `${name}(${entry.length}${scale})`;
}

/** Render one expression node from a parser AST without discarding clauses. */
export function renderImportedExpression(node: ASTNode | string | undefined): string {
  if (node === undefined || node === null) return "";
  if (typeof node === "string") return node;
  const render = (child: ASTNode | string | undefined) =>
    renderImportedExpression(child);
  let rendered: string;
  switch (node.type) {
    case "column_ref": {
      rendered = readColumnReference(node);
      const collation = readCollationName(node.collate);
      if (collation) rendered += ` COLLATE ${collation}`;
      break;
    }
    case "function": {
      const args = node.args?.value ?? [];
      if (!Array.isArray(args)) {
        throw new Error("Unsupported SQL function argument shape in index expression");
      }
      rendered = `${readFunctionName(node.name)}(${args
        .map((argument: ASTNode) => renderImportedExpression(argument))
        .join(", ")})`;
      break;
    }
    case "binary_expr": {
      const operator = String(node.operator ?? "");
      const upper = operator.toUpperCase();
      let right: string;
      if (upper === "BETWEEN" || upper === "NOT BETWEEN") {
        const bounds: ASTNode[] = node.right?.value ?? [];
        if (bounds.length !== 2) {
          throw new Error(`Cannot render malformed ${operator} predicate`);
        }
        right = `${render(bounds[0])} AND ${render(bounds[1])}`;
      } else if (
        (upper === "IN" || upper === "NOT IN") &&
        node.right?.type === "expr_list"
      ) {
        right = `(${render(node.right)})`;
      } else {
        right = render(node.right);
      }
      rendered = `${render(node.left)} ${operator} ${right}`;
      break;
    }
    case "unary_expr": {
      rendered = `${node.operator ?? ""}${render(node.expr)}`;
      break;
    }
    case "expr_list": {
      const values = node.value ?? [];
      if (!Array.isArray(values)) {
        throw new Error("Unsupported SQL expression list shape in index expression");
      }
      rendered = values
        .map((value: ASTNode) => renderImportedExpression(value))
        .join(", ");
      break;
    }
    case "cast": {
      const target = node.target;
      const targets = Array.isArray(target) ? target : [target];
      const typeText = targets
        .filter((entry: unknown) => entry !== undefined && entry !== null)
        .map(renderCastTarget)
        .join(" ");
      if (!typeText) throw new Error("Cannot render SQL CAST without a target type");
      rendered =
        node.symbol === "::"
          ? `${render(node.expr)}::${typeText}`
          : `CAST(${render(node.expr)} AS ${typeText})`;
      break;
    }
    case "case": {
      let text = "CASE";
      if (node.expr) text += ` ${render(node.expr)}`;
      for (const branch of node.args ?? []) {
        if (branch?.type === "when") {
          text += ` WHEN ${render(branch.cond)} THEN ${render(branch.result)}`;
        } else if (branch?.type === "else") {
          text += ` ELSE ${render(branch.result)}`;
        } else {
          throw new Error("Unsupported CASE branch in index expression");
        }
      }
      rendered = `${text} END`;
      break;
    }
    case "collate": {
      const collation = readCollationName(node);
      if (!collation) throw new Error("Cannot render COLLATE without a collation name");
      rendered = `COLLATE ${collation}`;
      break;
    }
    case "single_quote_string":
    case "double_quote_string":
      // The grammar keeps the SQL-escaped text (e.g. it''s) in value.
      rendered = `'${String(node.value ?? "")}'`;
      break;
    case "null":
      rendered = "NULL";
      break;
    case "number":
    case "bool":
    case "origin":
    case "raw_expression":
    case "var":
      if (node.value === undefined || node.value === null) {
        throw new Error(`Cannot render SQL ${String(node.type)} without a value`);
      }
      rendered = String(node.value);
      break;
    default:
      throw new Error(
        `Unsupported SQL index expression node "${String(node.type ?? typeof node)}"`,
      );
  }
  return wrapParentheses(node, rendered);
}

/** Read one key part, keeping expression and direction as model fields. */
export function readImportedIndexColumn(
  column: ASTNode,
  table: Table,
): IndexColumn {
  const order = readImportedIndexOrder(column);
  const direction = order ? { order } : {};
  const rawExpression = (
    column as unknown as Record<symbol, unknown>
  )[RAW_INDEX_EXPRESSION];
  if (typeof rawExpression === "string" && rawExpression.trim()) {
    return {
      fieldId: table.fields[0]?.id ?? "",
      expression: rawExpression.trim(),
      ...direction,
    };
  }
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
  const rawWhere = (
    statement as unknown as Record<symbol, unknown>
  )[RAW_INDEX_WHERE];
  if (typeof rawWhere === "string" && rawWhere.trim()) {
    return rawWhere.trim();
  }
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
