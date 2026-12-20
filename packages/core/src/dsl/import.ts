import type { Area } from "../models/area.ts";
import type { DatabaseType, Diagram } from "../models/diagram.ts";
import type { LogicalDomain } from "../models/domain.ts";
import type { Enum } from "../models/enum.ts";
import type { ImportSession } from "../models/import-session.ts";
import type { InvalidMarker } from "../models/invalid-marker.ts";
import type { LogicalEntity } from "../models/logical.ts";
import type { LogicalRelationship } from "../models/logical-relationship.ts";
import type { Metadata } from "../models/metadata.ts";
import type { Note } from "../models/note.ts";
import type { PhysicalField } from "../models/physical.ts";
import type { Relationship } from "../models/relationship.ts";
import type { Table } from "../models/table.ts";
import type { CustomType } from "../models/type.ts";
import type { View } from "../models/view.ts";
import type { ViewState } from "../models/view-state.ts";
import { ImportError } from "../serialize/types.ts";
import { emptyTypeScope } from "../types/resolve.ts";
import type { TypeScopeLayer, TypeScopeSnapshot } from "../types/resolve.ts";
import { cloneDslValue } from "./clone.ts";
import {
  DRAWDB_DSL_FORMAT,
  DRAWDB_DSL_VERSION,
  type DslCollections,
  type DslDocument,
  type DslDocumentInfo,
  type DslImportResult,
  type DslLogicalEntity,
  type DslPhysicalTable,
  type DslScope,
  type DslTypeSystem,
} from "./types.ts";

const DIALECTS: readonly DatabaseType[] = [
  "mysql",
  "postgres",
  "sqlite",
  "mariadb",
  "mssql",
  "oraclesql",
  "generic",
];

function invalid(path: string, message: string): never {
  throw new ImportError("dsl.invalid_shape", `Invalid DSL at ${path}: ${message}`);
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    invalid(path, "expected an object");
  }
  return value as Record<string, unknown>;
}

function list(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) invalid(path, "expected an array");
  return value;
}

function identifier(value: unknown, path: string): string | number {
  if (typeof value !== "string" && typeof value !== "number") {
    invalid(path, "expected a string or numeric id");
  }
  return value;
}

function optionalRecord(
  source: Record<string, unknown>,
  key: string,
  path: string,
): void {
  if (source[key] !== undefined) record(source[key], `${path}.${key}`);
}

/** Check the minimum shape needed to read every section without guessing. */
function readDocument(source: string | DslDocument | unknown): DslDocument {
  let raw: unknown = source;
  if (typeof source === "string") {
    try {
      raw = JSON.parse(source);
    } catch (error) {
      throw new ImportError("dsl.parse_failed", "The DSL document is not valid JSON.", [
        { message: error instanceof Error ? error.message : String(error) },
      ]);
    }
  }

  const root = record(raw, "$");
  if (root.format !== DRAWDB_DSL_FORMAT) {
    invalid("format", `expected "${DRAWDB_DSL_FORMAT}"`);
  }
  if (root.version !== DRAWDB_DSL_VERSION) {
    throw new ImportError(
      "dsl.unsupported_version",
      `Unsupported DSL version: ${String(root.version)}. This reader accepts version ${DRAWDB_DSL_VERSION}.`,
    );
  }

  const scope = record(root.scope, "$.scope");
  if (
    typeof scope.dialect !== "string" ||
    !(DIALECTS as readonly string[]).includes(scope.dialect)
  ) {
    invalid("$.scope.dialect", "expected one of the seven supported dialects");
  }
  const layers = record(scope.layers, "$.scope.layers");
  for (const level of ["application", "workspace", "diagram"]) {
    const layer = record(layers[level], `$.scope.layers.${level}`);
    optionalRecord(layer, "families", `$.scope.layers.${level}`);
    optionalRecord(layer, "domains", `$.scope.layers.${level}`);
  }

  record(root.document, "$.document");
  const typeSystem = record(root.typeSystem, "$.typeSystem");
  list(typeSystem.families, "$.typeSystem.families");
  list(typeSystem.domains, "$.typeSystem.domains");
  list(typeSystem.composites, "$.typeSystem.composites");

  const logical = record(root.logical, "$.logical");
  for (const [index, rawEntity] of list(logical.entities, "$.logical.entities").entries()) {
    const path = `$.logical.entities[${index}]`;
    const entity = record(rawEntity, path);
    identifier(entity.tableId, `${path}.tableId`);
    if (typeof entity.id !== "string") invalid(`${path}.id`, "expected a string");
    if (typeof entity.name !== "string") invalid(`${path}.name`, "expected a string");
    list(entity.attributes, `${path}.attributes`);
  }

  const physical = record(root.physical, "$.physical");
  for (const [index, rawTable] of list(physical.tables, "$.physical.tables").entries()) {
    const path = `$.physical.tables[${index}]`;
    const table = record(rawTable, path);
    identifier(table.id, `${path}.id`);
    if (typeof table.name !== "string") invalid(`${path}.name`, "expected a string");
    if (typeof table.x !== "number" || typeof table.y !== "number") {
      invalid(`${path}.x/y`, "expected numeric coordinates");
    }
    list(table.fields, `${path}.fields`);
    const keys = record(table.keys, `${path}.keys`);
    optionalRecord(keys, "primaryKey", `${path}.keys`);
    for (const key of ["uniqueKeys", "foreignKeys", "indices"]) {
      if (keys[key] !== undefined) list(keys[key], `${path}.keys.${key}`);
    }
  }

  const relationships = record(root.relationships, "$.relationships");
  list(relationships.logical, "$.relationships.logical");
  list(relationships.physical, "$.relationships.physical");
  const collections = record(root.collections, "$.collections");
  for (const key of ["notes", "views", "enums", "areas"]) {
    list(collections[key], `$.collections.${key}`);
  }
  return raw as DslDocument;
}

/**
 * Read the JSON DSL into a Diagram and restore the scope it was exported with.
 * Application and workspace overrides are not Diagram fields; callers that
 * need a lossless DSL roundtrip use this result's `scope` on re-export.
 */
export function importDslWithScope(
  source: string | DslDocument,
): DslImportResult {
  const document = readDocument(source);
  const scope: DslScope = cloneDslValue(document.scope);
  const layers: TypeScopeSnapshot = {
    ...emptyTypeScope(),
    application: cloneDslValue(scope.layers.application) as TypeScopeLayer,
    workspace: cloneDslValue(scope.layers.workspace) as TypeScopeLayer,
    diagram: cloneDslValue(scope.layers.diagram) as TypeScopeLayer,
  };

  const entities = new Map<string, LogicalEntity>();
  for (const rawEntity of document.logical.entities) {
    const { tableId, ...logical } = cloneDslValue(rawEntity) as DslLogicalEntity;
    const key = String(tableId);
    if (entities.has(key)) {
      throw new ImportError(
        "dsl.invalid_reference",
        `The DSL has more than one logical entity for table ${key}.`,
      );
    }
    entities.set(key, logical);
  }

  const tables: Table[] = document.physical.tables.map((rawTable) => {
    const { fields, keys, ...layout } = cloneDslValue(rawTable as DslPhysicalTable);
    const key = String(layout.id);
    const logical = entities.get(key);
    if (!logical) {
      throw new ImportError(
        "dsl.invalid_reference",
        `The physical table ${layout.name} (${key}) has no logical entity.`,
      );
    }
    entities.delete(key);
    const table: Table = {
      ...layout,
      fields: fields as PhysicalField[],
      logical,
      ...(keys.primaryKey !== undefined ? { primaryKey: keys.primaryKey } : {}),
      ...(keys.uniqueKeys !== undefined ? { uniqueKeys: keys.uniqueKeys } : {}),
      ...(keys.foreignKeys !== undefined ? { foreignKeys: keys.foreignKeys } : {}),
      ...(keys.indices !== undefined ? { indices: keys.indices } : {}),
    };
    return table;
  });
  if (entities.size > 0) {
    throw new ImportError(
      "dsl.invalid_reference",
      `The DSL has logical entities without a physical table: ${[...entities.keys()].join(", ")}.`,
    );
  }

  const info = cloneDslValue(document.document) as DslDocumentInfo;
  const typeSystem = cloneDslValue(document.typeSystem) as DslTypeSystem;
  const relationships = cloneDslValue(document.relationships) as {
    logical: LogicalRelationship[];
    physical: Relationship[];
  };
  const collections = cloneDslValue(document.collections) as DslCollections;
  const diagram: Diagram = {
    database: scope.dialect,
    tables,
    relationships: relationships.physical,
    logicalRelationships: relationships.logical,
    notes: collections.notes as Note[],
    subjectAreas: collections.areas as Area[],
    types: typeSystem.composites as CustomType[],
    enums: collections.enums as Enum[],
    views: collections.views as View[],
  };
  if (info.id !== undefined) diagram.id = info.id;
  if (info.title !== undefined) diagram.title = info.title;
  if (info.description !== undefined) diagram.description = info.description;
  if (info.sqlHeader !== undefined) diagram.sqlHeader = info.sqlHeader;
  if (info.metadata !== undefined) diagram.metadata = info.metadata as Metadata;
  if (info.invalidMarkers !== undefined) {
    diagram.invalidMarkers = info.invalidMarkers as InvalidMarker[];
  }
  if (info.imports !== undefined) diagram.imports = info.imports as ImportSession[];
  if (info.viewState !== undefined) diagram.viewState = info.viewState as ViewState;
  if (info.lastModified !== undefined) diagram.lastModified = info.lastModified;
  if (info.createdAt !== undefined) diagram.createdAt = info.createdAt;

  if (Object.prototype.hasOwnProperty.call(scope.layers.diagram, "domains")) {
    const domains = scope.layers.diagram.domains ?? {};
    diagram.domains = Object.values(domains).map((domain) =>
      cloneDslValue(domain as LogicalDomain),
    );
  }
  return { diagram, scope: layers };
}

/** Reverse import: JSON DSL -> Diagram. Only diagram-owned domains enter it. */
export function importDsl(source: string | DslDocument): Diagram {
  return importDslWithScope(source).diagram;
}
