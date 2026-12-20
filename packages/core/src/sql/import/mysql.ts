import type { DatabaseType } from "../../models/diagram.ts";
import { Cardinality } from "../../models/constants.ts";
import type { Field } from "../../models/field.ts";
import type {
  Relationship,
  RelationshipFieldPair,
} from "../../models/relationship.ts";
import type { Table } from "../../models/table.ts";
import { canonicalDeclaredTypeName } from "../../types/registry.ts";
import { createId } from "../../utils/id.ts";
import { isRestoredGenericComment } from "./generic-comments.ts";
import {
  readImportedIndexColumn,
  readImportedIndexKind,
} from "./index-helpers.ts";
import type { ASTNode, ImportedDiagramFragment } from "./shared.ts";
import {
  addPrimaryKeyColumns,
  addUniqueKey,
  buildSQLFromAST,
  capitalize,
  constraintNameOf,
  decodeSqlComment,
  fieldIdsOf,
  findFieldByName,
  findReferencedTable,
  readDefaultValue,
} from "./shared.ts";

const MYSQL_TABLE_COLOR = "#175e7a";

/**
 * Convert a MySQL AST into tables and relationships.
 *
 * Mirrors the behaviour of the React drawDB MySQL importer, but works on the
 * SDK data model and uses the shared type registry for type canonicalisation.
 */
export function fromMySQL(
  ast: ASTNode | ASTNode[],
  diagramDb: DatabaseType = "mysql",
): ImportedDiagramFragment {
  const tables: Table[] = [];
  const relationships: Relationship[] = [];

  const parseSingleStatement = (statement: ASTNode) => {
    if (statement.type === "create") {
      if (statement.keyword === "table") {
        const table: Table = {
          id: createId(),
          name: statement.table[0].table,
          logical: {
            id: createId(),
            name: statement.table[0].table,
            attributes: [],
          },
          x: 0,
          y: 0,
          comment: "",
          color: MYSQL_TABLE_COLOR,
          fields: [],
          indices: [],
        };

        (statement.create_definitions ?? []).forEach((definition: ASTNode) => {
          if (definition.resource === "column") {
            const field = parseColumn(definition, diagramDb);
            table.fields.push(field);
            if (definition.primary_key) addPrimaryKeyColumns(table, [field.id]);
          } else if (definition.resource === "constraint") {
            applyConstraint(definition, table, tables, relationships);
          }
        });

        statement.table_options?.forEach((option: ASTNode) => {
          if (option.keyword === "comment") {
            table.comment = decodeSqlComment(
              String(option.value).replace(/^["']|["']$/g, ""),
              true,
            );
          }
        });
        if (typeof statement.tableComment === "string") {
          table.comment = statement.tableComment;
        }

        tables.push(table);
      } else if (statement.keyword === "index") {
        const table = tables.find((t) => t.name === statement.table.table);
        if (table) {
          const index = {
            name: statement.index,
            ...readImportedIndexKind(statement),
            columns: (statement.index_columns ?? []).map((column: ASTNode) =>
              readImportedIndexColumn(column, table),
            ),
          };

          table.indices = table.indices ?? [];
          table.indices.push(index);
          table.indices.forEach((entry, indexPosition) => {
            entry.id = indexPosition;
          });
        }
      }
    } else if (statement.type === "alter") {
      // In an ALTER statement the target table lives on the statement node,
      // not on the individual expression.
      const alteredTableName = statement.table?.[0]?.table;

      (statement.expr ?? []).forEach((expression: ASTNode) => {
        const definition = expression.create_definitions;
        if (
          expression.action === "add" &&
          definition?.constraint_type?.toLowerCase() === "foreign key"
        ) {
          const startTable = tables.find(
            (table) => table.name === alteredTableName,
          );
          if (!startTable) return;

          const relationship = buildRelationship(definition, startTable, tables);
          if (relationship) relationships.push(relationship);
        }
      });
    }
  };

  if (Array.isArray(ast)) {
    ast.forEach(parseSingleStatement);
  } else {
    parseSingleStatement(ast);
  }

  return { tables, relationships };
}

function parseColumn(definition: ASTNode, diagramDb: DatabaseType): Field {
  const commentNode = definition.comment;
  const field: Field = {
    id: createId(),
    name: definition.column.column,
    fieldType: {
      type: canonicalDeclaredTypeName(diagramDb, definition.definition.dataType),
    },
    fieldTypeSource: "imported",
    comment: isRestoredGenericComment(commentNode)
      ? String(commentNode?.value?.value ?? "")
      : decodeSqlComment(commentNode?.value?.value, true),
    unique: Boolean(definition.unique),
    increment: Boolean(definition.auto_increment),
    notNull: Boolean(definition.nullable),
    default: "",
  };

  if (definition.definition.expr?.type === "expr_list") {
    field.values = definition.definition.expr.value.map(
      (value: ASTNode) => value.value,
    );
  }

  if (definition.default_val) {
    field.default = readDefaultValue(definition.default_val);
  }

  const length = definition.definition["length"];
  if (length !== undefined && length !== null) {
    const scale = definition.definition.scale;
    if (scale !== undefined && scale !== null) {
      field.fieldType.precision = Number(length);
      field.fieldType.scale = Number(scale);
    } else {
      field.fieldType.length = Number(length);
    }
  }

  field.check = definition.check
    ? buildSQLFromAST(definition.check.definition[0], diagramDb)
    : "";

  return field;
}

function applyConstraint(
  definition: ASTNode,
  table: Table,
  tables: Table[],
  relationships: Relationship[],
) {
  const constraintType = String(definition.constraint_type ?? "").toLowerCase();

  if (constraintType === "primary key") {
    const names = (definition.definition ?? []).map(
      (column: ASTNode) => column.column,
    );
    addPrimaryKeyColumns(
      table,
      fieldIdsOf(table, names),
      constraintNameOf(definition.constraint),
    );
    return;
  }

  if (constraintType === "foreign key") {
    const relationship = buildRelationship(definition, table, tables);
    if (relationship) relationships.push(relationship);
    return;
  }

  if (constraintType.includes("unique")) {
    const names = (definition.definition ?? []).map(
      (column: ASTNode) => column.column,
    );
    const fieldIds = fieldIdsOf(table, names);
    const name =
      constraintNameOf(definition.constraint) ||
      definition.index ||
      `${table.name}_unique_${(table.uniqueKeys ?? []).length}`;
    addUniqueKey(table, name, fieldIds);
  }
}

/**
 * Build a relationship from a foreign key constraint definition.
 *
 * `startTable` owns the foreign key columns, `lookupTables` holds the
 * candidate target tables (self references resolve to `startTable`).
 */
function buildRelationship(
  definition: ASTNode,
  startTable: Table,
  lookupTables: Table[],
): Relationship | undefined {
  const startFieldNames = (definition.definition ?? []).map(
    (column: ASTNode) => column.column,
  );
  const endTableName = definition.reference_definition?.table?.[0]?.table;
  const endFieldNames = (definition.reference_definition?.definition ?? []).map(
    (column: ASTNode) => column.column,
  );

  if (!endTableName || startFieldNames.length === 0) return undefined;

  const endTable = findReferencedTable(lookupTables, startTable, endTableName);
  if (!endTable) return undefined;

  const fieldPairs: RelationshipFieldPair[] = [];
  for (let i = 0; i < startFieldNames.length; i++) {
    const startField = findFieldByName(startTable.fields, startFieldNames[i]);
    const endField = findFieldByName(endTable.fields, endFieldNames[i]);
    if (!startField || !endField) break;
    fieldPairs.push({ startFieldId: startField.id, endFieldId: endField.id });
  }
  if (fieldPairs.length !== startFieldNames.length) return undefined;

  const startFieldName = startFieldNames[0];
  const startField = findFieldByName(startTable.fields, startFieldName);

  let updateConstraint = "No action";
  let deleteConstraint = "No action";
  (
    definition.reference_definition?.on_action ?? []
  ).forEach((action: ASTNode) => {
    if (action.type === "on update") {
      updateConstraint = capitalize(String(action.value.value));
    } else if (action.type === "on delete") {
      deleteConstraint = capitalize(String(action.value.value));
    }
  });

  return {
    id: createId(),
    name:
      constraintNameOf(definition.constraint) ??
      `fk_${startTable.name}_${startFieldName}_${endTable.name}`,
    startTableId: startTable.id,
    endTableId: endTable.id,
    startFieldId: fieldPairs[0].startFieldId,
    endFieldId: fieldPairs[0].endFieldId,
    fields: fieldPairs,
    updateConstraint,
    deleteConstraint,
    cardinality: startField?.unique
      ? Cardinality.ONE_TO_ONE
      : Cardinality.MANY_TO_ONE,
  };
}
