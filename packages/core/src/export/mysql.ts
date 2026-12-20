import type { Diagram } from "../models/diagram.ts";
import type { Field } from "../models/field.ts";
import { getTypeMetadata } from "./dialect-meta.ts";
import { createDeclaredTypeRenderer } from "./declared-types.ts";
import {
  escapeSqlString,
  exportLogicalNameComment,
  fieldSizeSuffix,
  getFkColumnNames,
  indexColumnList,
  parseDefault,
  primaryKeyFragment,
  uniqueConstraintClause,
} from "./shared.ts";
import { appendViews } from "./views.ts";

function quoteIdentifier(s: string): string {
  return `\`${s}\``;
}

function parseType(field: Field): string {
  let res = field.fieldType.type;

  if (field.fieldType.type === "SET" || field.fieldType.type === "ENUM") {
    res += `${field.values ? "(" + field.values.map((value) => "'" + escapeSqlString(String(value), "mysql") + "'").join(", ") + ")" : ""}`;
  }

  const meta = getTypeMetadata("mysql", field.fieldType.type);
  if (meta?.isSized || meta?.hasPrecision) {
    res += fieldSizeSuffix(field.fieldType);
  }

  return res;
}

function tablesToMySQL(diagram: Diagram): string {
  const declared = createDeclaredTypeRenderer(diagram, "mysql", quoteIdentifier);
  const sql = `${diagram.tables
    .map(
      (table) => {
        const fields = table.fields
          .map(
            (field) => {
              const rendered = declared.renderField(table, field);
              return `${rendered.trace}${exportLogicalNameComment(table, field)}\t${quoteIdentifier(field.name)} ${rendered.intercepts ? rendered.sql : parseType(field)}${rendered.checks.map((check) => ` CHECK(${check})`).join("")}${
                getTypeMetadata("mysql", field.fieldType.type)?.signed && field.unsigned
                  ? " UNSIGNED"
                  : ""
              }${field.notNull ? " NOT NULL" : ""}${
                field.increment ? " AUTO_INCREMENT" : ""
              }${field.unique ? " UNIQUE" : ""}${
                field.default !== undefined && field.default !== ""
                  ? ` DEFAULT ${parseDefault(field, "mysql")}`
                  : ""
              }${
                field.check === "" ||
                field.check == null ||
                !getTypeMetadata("mysql", field.fieldType.type)?.hasCheck
                  ? ""
                  : ` CHECK(${field.check})`
              }${field.comment ? ` COMMENT '${escapeSqlString(field.comment, "mysql")}'` : ""}`;
            },
          )
          .join(",\n");
        return `CREATE TABLE IF NOT EXISTS ${quoteIdentifier(table.name)} (\n${fields}${primaryKeyFragment(table, quoteIdentifier)}${uniqueConstraintClause(table, quoteIdentifier)}\n)${table.comment ? ` COMMENT='${escapeSqlString(table.comment, "mysql")}'` : ""};\n${table.indices?.length ? `\n${table.indices
          .map(
            (i) =>
              `\nCREATE ${i.unique ? "UNIQUE " : ""}INDEX ${quoteIdentifier(
                i.name,
              )}\nON ${quoteIdentifier(table.name)} (${indexColumnList(table, i, quoteIdentifier)});`,
          )
          .join("")}` : ""}`;
      },
    )
    .join("\n")}\n${diagram.relationships
    .map((r) => {
      const startTable = diagram.tables.find((t) => t.id === r.startTableId);
      const endTable = diagram.tables.find((t) => t.id === r.endTableId);
      if (!startTable || !endTable) return "";
      const { startColumns, endColumns } = getFkColumnNames(
        r,
        startTable,
        endTable,
      );
      return `ALTER TABLE ${quoteIdentifier(startTable.name)}\nADD FOREIGN KEY(${startColumns
        .map((c) => quoteIdentifier(String(c)))
        .join(", ")}) REFERENCES ${quoteIdentifier(endTable.name)}(${endColumns
        .map((c) => quoteIdentifier(String(c)))
        .join(", ")})\nON UPDATE ${r.updateConstraint?.toUpperCase() ?? "NO ACTION"} ON DELETE ${r.deleteConstraint?.toUpperCase() ?? "NO ACTION"};`;
    })
    .filter(Boolean)
    .join("\n")}`;
  const declarations = declared.definitions();
  return declarations ? `${declarations}\n\n${sql}` : sql;
}

export function toMySQL(diagram: Diagram): string {
  return appendViews(tablesToMySQL(diagram), diagram);
}
