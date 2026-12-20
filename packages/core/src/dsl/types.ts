import type { Area } from "../models/area.ts";
import type { Diagram, DatabaseType } from "../models/diagram.ts";
import type { LogicalDomain } from "../models/domain.ts";
import type { Enum } from "../models/enum.ts";
import type { ImportSession } from "../models/import-session.ts";
import type { InvalidMarker } from "../models/invalid-marker.ts";
import type { ForeignKey, Index, PrimaryKey, UniqueKey } from "../models/keys.ts";
import type { LogicalEntity } from "../models/logical.ts";
import type { LogicalRelationship } from "../models/logical-relationship.ts";
import type { Metadata } from "../models/metadata.ts";
import type { Note } from "../models/note.ts";
import type { PhysicalField } from "../models/physical.ts";
import type { Relationship } from "../models/relationship.ts";
import type { Table, TableId } from "../models/table.ts";
import type { CustomType } from "../models/type.ts";
import type { View } from "../models/view.ts";
import type { ViewState } from "../models/view-state.ts";
import type {
  LogicalFamilyId,
  ParamSpec,
  TypeMapping,
  TypeParams,
} from "../types/family.ts";
import type { TypeScopeLayer, TypeScopeSnapshot } from "../types/resolve.ts";

/** The discriminator of a drawDB metadata document. */
export const DRAWDB_DSL_FORMAT = "drawdb-dsl" as const;
/** The only DSL layout this version of the core reads and writes. */
export const DRAWDB_DSL_VERSION = 1 as const;

export type DslVersion = typeof DRAWDB_DSL_VERSION;
export type DslScopeLevel = "application" | "workspace" | "diagram";

/**
 * The target and the effective type-scope layers the metadata was read with.
 * Layers are kept separate so a caller can hand the same snapshot back to
 * `exportDsl` after `importDslWithScope` without flattening workspace or
 * application overrides into the diagram.
 */
export interface DslScope {
  dialect: DatabaseType;
  layers: Record<DslScopeLevel, TypeScopeLayer>;
}

/** Document identity, presentation state and provenance that are not SQL. */
export interface DslDocumentInfo {
  id?: string;
  title?: string;
  description?: string;
  sqlHeader?: string;
  metadata?: Metadata;
  invalidMarkers?: InvalidMarker[];
  imports?: ImportSession[];
  viewState?: ViewState;
  lastModified?: string;
  createdAt?: string;
}

/**
 * An effective logical family: the built-in definition with the first
 * diagram > workspace > application override applied for every dialect.
 * The map is partial because application code may override an unknown
 * family id without supplying all seven built-in mappings.
 */
export interface DslTypeFamily {
  id: LogicalFamilyId;
  label: string;
  params: ParamSpec[];
  defaultParams?: TypeParams;
  mappings: Partial<Record<DatabaseType, TypeMapping>>;
  builtin: boolean;
}

/** Logical definitions carried by a metadata document. */
export interface DslTypeSystem {
  families: DslTypeFamily[];
  /** Domains effective in the captured scope (diagram > workspace > application). */
  domains: LogicalDomain[];
  /** Declared composite types (`Diagram.types`). */
  composites: CustomType[];
}

/** A logical entity stays linked to its physical table by its id. */
export interface DslLogicalEntity extends LogicalEntity {
  tableId: TableId;
}

export interface DslLogicalLayer {
  entities: DslLogicalEntity[];
}

/** Primary/unique/foreign/access-path objects, detached from physical layout. */
export interface DslPhysicalTableKeys {
  primaryKey?: PrimaryKey;
  uniqueKeys?: UniqueKey[];
  foreignKeys?: ForeignKey[];
  indices?: Index[];
}

/**
 * A physical table without its embedded logical twin. Coordinates and canvas
 * flags remain beside the physical metadata so a reverse import is lossless;
 * generators only read `name` and `fields`.
 */
export interface DslPhysicalTable
  extends Omit<
    Table,
    | "logical"
    | "fields"
    | "indices"
    | "primaryKey"
    | "uniqueKeys"
    | "foreignKeys"
  > {
  fields: PhysicalField[];
  keys: DslPhysicalTableKeys;
}

export interface DslPhysicalLayer {
  tables: DslPhysicalTable[];
}

export interface DslRelationships {
  logical: LogicalRelationship[];
  physical: Relationship[];
}

/** Diagram-level collection items, including declared enums (P1a types). */
export interface DslCollections {
  notes: Note[];
  views: View[];
  enums: Enum[];
  areas: Area[];
}

/**
 * drawDB's own metadata IR. It contains no SQL: a dialect generator consumes
 * this document plus a target dialect and renders the script.
 */
export interface DslDocument {
  format: typeof DRAWDB_DSL_FORMAT;
  version: DslVersion;
  scope: DslScope;
  document: DslDocumentInfo;
  typeSystem: DslTypeSystem;
  logical: DslLogicalLayer;
  physical: DslPhysicalLayer;
  relationships: DslRelationships;
  collections: DslCollections;
}

export interface ExportDslOptions {
  /**
   * Effective type scope to capture. Omitted means the built-in families and
   * an empty workspace/application layer, plus domains owned by the diagram.
   */
  scope?: TypeScopeSnapshot;
}

/** Reverse import result, including the non-diagram scope layers. */
export interface DslImportResult {
  diagram: Diagram;
  scope: TypeScopeSnapshot;
}
