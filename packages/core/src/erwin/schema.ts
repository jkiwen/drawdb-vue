/**
 * The normalized schema snapshot (2026-12-01).
 *
 * A model and a database describe the same structure in two vocabularies: the
 * erwin model has attributes, key groups and relationships, a live database
 * answers with columns, constraints and types. Comparing them needs one shape
 * that both sides can be projected onto, so this module defines that shape and
 * the projections into it:
 *
 * - {@link snapshotOfErwinDocument}, from the file the reader already parses;
 * - {@link snapshotOfDiagram}, from a diagram the importer produced, which is
 *   what the application actually holds;
 * - {@link snapshotFromColumnRows} / {@link snapshotFromDescribeText}, from the
 *   output of the DBX MCP tools, so a live database can be compared without
 *   this package ever opening a connection.
 *
 * Nothing in this module talks to a database: the MCP side is plain data in.
 */
import type { Diagram } from "../models/diagram.ts";
import type { Table, TableId } from "../models/table.ts";
import type { ErwinAttribute, ErwinDocument, ErwinEntity, ErwinKeyMember, ErwinTypeRef } from "./erwin-model.ts";
import { readDataType, resolvedName } from "./erwin-model.ts";

/** One column of a table, in the words of the side it came from. */
export interface SchemaColumn {
  name: string;
  /** The base type name, uppercase-safe: `VARCHAR2`, `NUMBER`, `DATE`. */
  type: string;
  length?: number;
  precision?: number;
  scale?: number;
  /** `true` when the column accepts NULL; `undefined` when the source did not say. */
  nullable?: boolean;
  comment?: string;
  /** 1-based position, when the source knows it. */
  ordinal?: number;
}

/** A primary key, a unique constraint or a foreign key, named by its columns. */
export interface SchemaKey {
  name?: string;
  columns: string[];
  /** Set on a foreign key: the table the columns point at. */
  referencedTable?: string;
  /** Set on a foreign key: the columns of the referenced table. */
  referencedColumns?: string[];
}

export interface SchemaTable {
  /** The physical table name. */
  name: string;
  /** The logical name, when the source has one (erwin always does). */
  logicalName?: string;
  columns: SchemaColumn[];
  primaryKey?: SchemaKey;
  uniqueKeys?: SchemaKey[];
  foreignKeys?: SchemaKey[];
  comment?: string;
}

export interface SchemaSnapshot {
  /** Where the snapshot came from: a file path, a connection name, a query. */
  source: string;
  /** The database kind, when it is known (`oraclesql`, `postgres`, ...). */
  dialect?: string;
  tables: SchemaTable[];
}

/** The parts of a type the comparison cares about. */
export interface TypeSpec {
  type: string;
  length?: number;
  precision?: number;
  scale?: number;
}

/**
 * Splits a database type into its base name and numbers.
 *
 * Oracle answers with `VARCHAR2(3 BYTE)` and `NUMBER(22)`, MySQL with
 * `varchar(3)`, and erwin writes `VARCHAR2(32)`. The `BYTE`/`CHAR` length
 * semantics are dropped on purpose: they change how the length is measured,
 * not the length the model declares.
 */
export function parseTypeSpec(raw: string): TypeSpec {
  const cleaned = raw
    .replace(/\s*\b(BYTE|CHAR)\b\s*(?=\))/gi, "")
    .replace(/\s*UNSIGNED\b/gi, "")
    .trim();
  const parsed = readDataType(cleaned);
  if (!parsed) return { type: cleaned.toUpperCase() };
  // Only the numbers the type actually states: `undefined` keys would show up
  // in a projection and make a JSON snapshot noisy.
  return {
    type: parsed.name.toUpperCase(),
    ...(parsed.length === undefined ? {} : { length: parsed.length }),
    ...(parsed.precision === undefined ? {} : { precision: parsed.precision }),
    ...(parsed.scale === undefined ? {} : { scale: parsed.scale }),
  };
}

/**
 * The type numbers of a ref the reader already parsed.
 *
 * `readDataType` keeps the numbers next to the name, so re-parsing `name`
 * alone would drop `NUMBER(10)`. The raw text is the fallback for a ref that
 * carries only a spelling.
 */
function typeSpecOf(ref: ErwinTypeRef | undefined): TypeSpec {
  if (!ref) return { type: "" };
  const name = ref.name.trim().toUpperCase();
  if (ref.length !== undefined) return { type: name, length: ref.length };
  if (ref.precision !== undefined) {
    return { type: name, precision: ref.precision, ...(ref.scale === undefined ? {} : { scale: ref.scale }) };
  }
  const parsed = parseTypeSpec(ref.raw ?? ref.name);
  return parsed.type === name ? parsed : { ...parsed, type: name };
}

/** The first of the values that is not blank, trimmed. */
function firstText(...values: readonly (string | undefined)[]): string | undefined {
  for (const value of values) {
    const text = value?.trim();
    if (text !== undefined && text.length > 0) return text;
  }
  return undefined;
}

/**
 * SQLite's SQL projection preserves non-blank comment whitespace verbatim, so
 * its diagram snapshot must keep the same bytes. Other diagram dialects, the
 * ERwin document projection and database rows keep the normalized text policy.
 * A blank-only value is still absence, never a meaningful comment.
 */
function projectedComment(preserveWhitespace: boolean, ...values: readonly (string | undefined)[]): string | undefined {
  if (preserveWhitespace) {
    const [comment] = values;
    if (comment !== undefined && comment.trim().length > 0) return comment;
  }
  return firstText(...values);
}

/** A snapshot of the structure an erwin document declares. */
export function snapshotOfErwinDocument(
  document: ErwinDocument,
  options: { source?: string; dialect?: string } = {},
): SchemaSnapshot {
  const attributeNames = new Map<string, string>();
  for (const entity of document.entities) {
    for (const attribute of entity.attributes) {
      attributeNames.set(attribute.id, firstText(attribute.physicalName, attribute.name) ?? attribute.id);
    }
  }
  const keyGroups = new Map(document.keyGroups.map((group) => [group.id, group]));
  const domains = new Map(document.domains.map((domain) => [domain.id, domain]));
  const typeOf = (attribute: ErwinAttribute): TypeSpec => {
    // An attribute typed by a domain states no physical type of its own: the
    // domain carries the spelling the database knows (`金额` → `NUMBER(14,2)`),
    // so resolve through it instead of reporting the logical domain name.
    if (attribute.physicalType) return typeSpecOf(attribute.physicalType);
    const domain = attribute.domainId ? domains.get(attribute.domainId) : undefined;
    const domainType = domain?.physicalType ?? domain?.logicalType;
    if (domainType) return typeSpecOf(domainType);
    return typeSpecOf(attribute.logicalType);
  };

  const tables = document.entities.map((entity) => tableOfErwinEntity(entity, document, keyGroups, attributeNames, typeOf));
  return {
    source: options.source ?? "erwin",
    dialect: options.dialect,
    tables,
  };
}

function columnNamesOf(members: readonly ErwinKeyMember[], attributeNames: Map<string, string>): string[] {
  return members
    .map((member) => attributeNames.get(member.attributeId))
    .filter((name): name is string => name !== undefined);
}

function tableOfErwinEntity(
  entity: ErwinEntity,
  document: ErwinDocument,
  keyGroups: Map<string, ErwinDocument["keyGroups"][number]>,
  attributeNames: Map<string, string>,
  typeOf: (attribute: ErwinAttribute) => TypeSpec,
): SchemaTable {
  const table: SchemaTable = {
    name: resolvedName(entity.physicalName, entity.name, entity.id),
    logicalName: firstText(entity.name),
    comment: firstText(entity.comment, entity.definition),
    columns: entity.attributes.map((attribute, index) => {
      const spec = typeOf(attribute);
      const comment = firstText(attribute.comment);
      const nullable = attribute.notNull === true ? false : attribute.notNull === false ? true : undefined;
      return {
        name: resolvedName(attribute.physicalName, attribute.name, attribute.id),
        ...spec,
        ...(nullable === undefined ? {} : { nullable }),
        ...(comment === undefined ? {} : { comment }),
        ordinal: index + 1,
      };
    }),
  };

  const own = new Set(entity.attributes.map((attribute) => attribute.id));
  for (const group of document.keyGroups) {
    // A key group belongs to the entity that owns all of its members; the
    // document lists them flat, so ownership is decided by the attribute ids.
    if (group.members.length === 0) continue;
    if (!group.members.every((member) => own.has(member.attributeId))) continue;
    const columns = columnNamesOf(group.members, attributeNames);
    if (columns.length === 0) continue;
    if (group.kind === "primary") {
      table.primaryKey ??= { name: firstText(group.constraintName, group.name), columns };
    } else if (group.kind === "unique") {
      table.uniqueKeys = [...(table.uniqueKeys ?? []), { name: firstText(group.constraintName, group.name), columns }];
    }
  }

  const foreignKeys: SchemaKey[] = [];
  for (const relationship of document.relationships) {
    if (relationship.childEntityId !== entity.id) continue;
    const group = relationship.keyGroupId === undefined ? undefined : keyGroups.get(relationship.keyGroupId);
    const columns = group ? columnNamesOf(group.members, attributeNames) : [];
    if (columns.length === 0) continue;
    const parent = relationship.parentEntityId === undefined ? undefined : byEntityId(document, relationship.parentEntityId);
    const parentKeys = parent ? keyGroupsOfEntity(parent, document, attributeNames) : { primary: [] as string[] };
    foreignKeys.push({
      name: firstText(relationship.physicalName, relationship.name, group?.constraintName),
      columns,
      referencedTable: parent ? firstText(parent.physicalName, parent.name) : undefined,
      referencedColumns: parentKeys.primary,
    });
  }
  if (foreignKeys.length > 0) table.foreignKeys = foreignKeys;
  return table;
}

function byEntityId(document: ErwinDocument, id: string): ErwinEntity | undefined {
  return document.entities.find((entity) => entity.id === id);
}

function keyGroupsOfEntity(
  entity: ErwinEntity,
  document: ErwinDocument,
  attributeNames: Map<string, string>,
): { primary: string[] } {
  const own = new Set(entity.attributes.map((attribute) => attribute.id));
  for (const group of document.keyGroups) {
    if (group.kind !== "primary") continue;
    if (!group.members.every((member) => own.has(member.attributeId))) continue;
    return { primary: columnNamesOf(group.members, attributeNames) };
  }
  return { primary: [] };
}

/** The field name a key column points at, or undefined when the field is gone. */
function fieldName(table: Table, fieldId: string | number): string | undefined {
  return table.fields.find((field) => field.id === fieldId)?.name;
}

/** A snapshot of the structure a diagram holds (what the application works with). */
export function snapshotOfDiagram(
  diagram: Diagram,
  options: { source?: string } = {},
): SchemaSnapshot {
  const byId = new Map<TableId, Table>(diagram.tables.map((table) => [table.id, table]));
  const preserveCommentWhitespace = diagram.database === "sqlite";
  // Oracle's importer resolves these documented type aliases to their native
  // spelling. A diagram snapshot must use the same vocabulary on both sides of
  // a round trip, otherwise a NUMERIC column looks changed to NUMBER.
  const oracleAliases: Record<string, string> = {
    INT: "INTEGER",
    NUMERIC: "NUMBER",
    DECIMAL: "NUMBER",
    CHARACTER: "CHAR",
  };
  const tables = diagram.tables.map((table): SchemaTable => {
    const snapshot: SchemaTable = {
      name: table.name,
      logicalName: firstText(table.logical?.name),
      // Imports without an explicit physical comment carry the entity definition
      // on the logical layer only; the file projection uses that same fallback.
      comment: projectedComment(preserveCommentWhitespace, table.comment, table.logical?.description),
      columns: table.fields.map((field, index) => {
        const spec = parseTypeSpec(field.fieldType?.type ?? "");
        if (diagram.database === "oraclesql" && oracleAliases[spec.type]) {
          spec.type = oracleAliases[spec.type];
        }
        const length = field.fieldType?.length ?? spec.length;
        const precision = field.fieldType?.precision ?? spec.precision;
        const scale = field.fieldType?.scale ?? spec.scale;
        const comment = projectedComment(preserveCommentWhitespace, field.comment);
        const nullable = field.notNull === true ? false : field.nullable;
        return {
          name: field.name,
          ...spec,
          ...(length === undefined ? {} : { length }),
          ...(precision === undefined ? {} : { precision }),
          ...(scale === undefined ? {} : { scale }),
          ...(nullable === undefined ? {} : { nullable }),
          ...(comment === undefined ? {} : { comment }),
          ordinal: index + 1,
        };
      }),
    };
    if (table.primaryKey) {
      snapshot.primaryKey = {
        name: firstText(table.primaryKey.name),
        columns: table.primaryKey.columns.map((column) => fieldName(table, column.fieldId)).filter((name): name is string => name !== undefined),
      };
    }
    const uniqueKeys = (table.uniqueKeys ?? []).map((key) => ({
      name: firstText(key.name),
      columns: key.columns.map((column) => fieldName(table, column.fieldId)).filter((name): name is string => name !== undefined),
    }));
    if (uniqueKeys.length > 0) snapshot.uniqueKeys = uniqueKeys;

    const foreignKeys: SchemaKey[] = [];
    const relationshipIds = new Set<string>();
    const declaredForeignKeys = new Map(
      (table.foreignKeys ?? []).map((key) => [key.relationshipId, key]),
    );
    // SQL importers record foreign keys as relationships rather than duplicating
    // them in `table.foreignKeys`. Read the canonical relationship list so an
    // exported diagram does not look as if all of its foreign keys disappeared.
    for (const relationship of diagram.relationships ?? []) {
      if (relationship.startTableId !== table.id) continue;
      const pairs = relationship.fields && relationship.fields.length > 0
        ? relationship.fields
        : [{ startFieldId: relationship.startFieldId, endFieldId: relationship.endFieldId }];
      const parent = byId.get(relationship.endTableId);
      relationshipIds.add(String(relationship.id));
      const declared = declaredForeignKeys.get(String(relationship.id));
      foreignKeys.push({
        name: firstText(declared?.name, relationship.name),
        columns: pairs.map((pair) => fieldName(table, pair.startFieldId)).filter((name): name is string => name !== undefined),
        referencedTable: parent?.name,
        referencedColumns: parent
          ? pairs.map((pair) => fieldName(parent, pair.endFieldId)).filter((name): name is string => name !== undefined)
          : [],
      });
    }
    for (const key of table.foreignKeys ?? []) {
      if (relationshipIds.has(key.relationshipId)) continue;
      const relationship = diagram.relationships.find((entry) => entry.id === key.relationshipId);
      if (!relationship) continue;
      const pairs = relationship.fields && relationship.fields.length > 0
        ? relationship.fields
        : [{ startFieldId: relationship.startFieldId, endFieldId: relationship.endFieldId }];
      // A relationship starts at the child (the table that carries the key)
      // and ends at the parent it references. The diagram importer and the
      // SQL/DBML exporters all use that orientation.
      const parent = byId.get(relationship.endTableId);
      foreignKeys.push({
        name: firstText(key.name),
        columns: pairs.map((pair) => fieldName(table, pair.startFieldId)).filter((name): name is string => name !== undefined),
        referencedTable: parent?.name,
        referencedColumns: parent
          ? pairs.map((pair) => fieldName(parent, pair.endFieldId)).filter((name): name is string => name !== undefined)
          : [],
      });
    }
    if (foreignKeys.length > 0) snapshot.foreignKeys = foreignKeys;
    return snapshot;
  });
  return { source: options.source ?? firstText(diagram.title) ?? "diagram", dialect: diagram.database, tables };
}

/** One row of `all_tab_columns`-like output: any casing, extra columns ignored. */
export type SchemaColumnRow = Record<string, unknown>;

function cell(row: SchemaColumnRow, ...names: readonly string[]): string | undefined {
  const wanted = names.map((name) => name.replace(/[_\-\s]/g, "").toLowerCase());
  for (const [key, value] of Object.entries(row)) {
    if (!wanted.includes(key.replace(/[_\-\s]/g, "").toLowerCase())) continue;
    if (value === null || value === undefined) return undefined;
    const text = String(value).trim();
    return text.length > 0 ? text : undefined;
  }
  return undefined;
}

function numberOf(text: string | undefined): number | undefined {
  if (text === undefined) return undefined;
  const value = Number(text);
  return Number.isFinite(value) ? value : undefined;
}

/**
 * Projects column rows (SQL output, or the JSON a person saved from it) into a
 * snapshot.
 *
 * The rows are grouped by `table_name`; `column_id` orders them; an Oracle
 * `data_length`/`data_precision`/`data_scale` triple or a plain
 * `type`/`length`/`precision`/`scale` set both work. `nullable` accepts the
 * Oracle `Y`/`N`, a boolean, or the words `yes`/`no`. A `pk`/`primary_key`
 * column, when present, marks the primary key of its table.
 */
export function snapshotFromColumnRows(
  rows: readonly SchemaColumnRow[],
  options: { source?: string; dialect?: string } = {},
): SchemaSnapshot {
  const tables = new Map<string, SchemaTable>();
  for (const row of rows) {
    const tableName = cell(row, "table_name", "tableName", "table");
    if (tableName === undefined) continue;
    let table = tables.get(tableName);
    if (!table) {
      table = { name: tableName, logicalName: cell(row, "table_comment", "tableComment"), columns: [] };
      tables.set(tableName, table);
    }
    const columnName = cell(row, "column_name", "columnName", "column");
    if (columnName === undefined) continue;
    const rawType = cell(row, "data_type", "dataType", "type", "column_type", "columnType") ?? "";
    const spec = parseTypeSpec(rawType);
    const length = numberOf(cell(row, "data_length", "dataLength", "char_length", "length")) ?? spec.length;
    const precision = numberOf(cell(row, "data_precision", "dataPrecision", "precision", "numeric_precision")) ?? spec.precision;
    const scale = numberOf(cell(row, "data_scale", "dataScale", "scale", "numeric_scale")) ?? spec.scale;
    const nullableText = cell(row, "nullable", "is_nullable", "isNullable");
    const comment = cell(row, "column_comment", "columnComment", "comment");
    const ordinal = numberOf(cell(row, "column_id", "columnId", "ordinal_position", "position"));
    const column: SchemaColumn = {
      name: columnName,
      type: spec.type,
      ...(length === undefined ? {} : { length }),
      ...(precision === undefined ? {} : { precision }),
      ...(scale === undefined ? {} : { scale }),
      ...(nullableText === undefined
        ? {}
        : /^(y|yes|true|1|null)$/i.test(nullableText)
          ? { nullable: true }
          : /^(n|no|false|0|not null)$/i.test(nullableText)
            ? { nullable: false }
            : {}),
      ...(comment === undefined ? {} : { comment }),
      ...(ordinal === undefined ? {} : { ordinal }),
    };
    table.columns.push(column);
    const pkText = cell(row, "pk", "primary_key", "primaryKey", "is_primary_key");
    if (pkText !== undefined && /^(y|yes|true|1|pk)$/i.test(pkText)) {
      table.primaryKey ??= { columns: [] };
      table.primaryKey.columns.push(columnName);
    }
  }
  const snapshotTables = [...tables.values()].map((table) => ({
    ...table,
    columns: [...table.columns].sort((left, right) => (left.ordinal ?? 0) - (right.ordinal ?? 0)),
  }));
  return {
    source: options.source ?? "rows",
    dialect: options.dialect,
    tables: snapshotTables.sort((left, right) => left.name.localeCompare(right.name)),
  };
}

/**
 * Reads the markdown table `dbx_describe_table` answers with.
 *
 * The MCP tool returns a table whose first column is `COLUMN` (a `(PK)` suffix
 * marks the primary key), then `TYPE`, `NULLABLE`, `DEFAULT` and `COMMENT`.
 * Parsing that text keeps the skill from needing a second query just to learn
 * the shape it already received.
 */
export function snapshotFromDescribeText(
  text: string,
  options: { table: string; source?: string; dialect?: string },
): SchemaSnapshot {
  const table: SchemaTable = { name: options.table, columns: [] };
  const primaryKeyColumns: string[] = [];
  let header: string[] | undefined;
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) continue;
    const cells = trimmed
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((value) => value.trim());
    if (header === undefined) {
      header = cells.map((value) => value.toLowerCase());
      continue;
    }
    if (cells.every((value) => /^:?-{2,}:?$/.test(value))) continue;
    const columnIndex = header.indexOf("column");
    const typeIndex = header.indexOf("type");
    const nullableIndex = header.indexOf("nullable");
    const commentIndex = header.indexOf("comment");
    if (columnIndex < 0 || typeIndex < 0) continue;
    const rawName = cells[columnIndex] ?? "";
    const isPrimary = /\(pk\)/i.test(rawName);
    const name = rawName.replace(/\s*\(pk\)\s*/i, "").trim();
    if (name.length === 0) continue;
    const spec = parseTypeSpec(cells[typeIndex] ?? "");
    const nullableText = nullableIndex >= 0 ? cells[nullableIndex] : undefined;
    table.columns.push({
      name,
      ...spec,
      nullable: nullableText === undefined || nullableText.length === 0
        ? undefined
        : /^(y|yes)$/i.test(nullableText)
          ? true
          : /^(n|no)$/i.test(nullableText)
            ? false
            : undefined,
      ...(commentIndex >= 0 && cells[commentIndex] ? { comment: cells[commentIndex] } : {}),
      ordinal: table.columns.length + 1,
    });
    if (isPrimary) primaryKeyColumns.push(name);
  }
  if (primaryKeyColumns.length > 0) table.primaryKey = { columns: primaryKeyColumns };
  return {
    source: options.source ?? "describe_table",
    dialect: options.dialect,
    tables: [table],
  };
}

/** Adds the tables of `extra` to `base`, replacing a table of the same name. */
export function mergeSnapshots(base: SchemaSnapshot, extra: SchemaSnapshot): SchemaSnapshot {
  const tables = new Map(base.tables.map((table) => [table.name, table]));
  for (const table of extra.tables) tables.set(table.name, table);
  return {
    ...base,
    tables: [...tables.values()].sort((left, right) => left.name.localeCompare(right.name)),
  };
}
