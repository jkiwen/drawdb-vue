import type { Area } from "../models/area.ts";
import type { Diagram } from "../models/diagram.ts";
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
import { assertDslDocument } from "./validate.ts";
import {
  type DslCollections,
  type DslDocument,
  type DslDocumentInfo,
  type DslImportResult,
  type DslLogicalEntity,
  type DslPhysicalTable,
  type DslScope,
  type DslTypeSystem,
} from "./types.ts";

/** Parse JSON, then validate the complete document shape with paths. */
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

  assertDslDocument(raw);
  return raw;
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
  return hydrateExportedDsl(document);
}

/**
 * Internal hydration for a document freshly produced by `exportDsl`.
 *
 * Legacy SQL export accepts runtime Diagrams whose physical metadata may still
 * contain unnormalized values (for example an index `type` such as `"BTREE"` or
 * `"bitmap"`). The physical renderer owns the compatibility fallback and its
 * diagnostic for those values, so the compatibility path must not re-validate
 * its own export as though it were external input. Never use this helper for
 * user-supplied text or objects: `importDslWithScope` and `generateSql` always
 * validate through `readDocument` / `assertDslDocument` first.
 */
export function hydrateExportedDsl(document: DslDocument): DslImportResult {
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
  // Only diagram-owned family overrides enter the Diagram; application and
  // workspace layers stay in the returned scope snapshot.
  if (Object.prototype.hasOwnProperty.call(scope.layers.diagram, "families")) {
    const families = scope.layers.diagram.families ?? {};
    diagram.typeOverrides = { families: cloneDslValue(families) };
  }
  return { diagram, scope: layers };
}

/** Reverse import: JSON DSL -> Diagram. Only diagram-owned domains enter it. */
export function importDsl(source: string | DslDocument): Diagram {
  return importDslWithScope(source).diagram;
}
