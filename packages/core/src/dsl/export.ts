import { BUILTIN_FAMILIES } from "../types/builtin-families.ts";
import { emptyTypeScope } from "../types/resolve.ts";
import type {
  FamilyOverride,
  TypeScopeLayer,
  TypeScopeSnapshot,
} from "../types/resolve.ts";
import type { Diagram, DatabaseType } from "../models/diagram.ts";
import type { LogicalDomain } from "../models/domain.ts";
import type { LogicalFamilyId, TypeMapping } from "../types/family.ts";
import { cloneDslValue } from "./clone.ts";
import {
  DRAWDB_DSL_FORMAT,
  DRAWDB_DSL_VERSION,
  type DslDocument,
  type DslDocumentInfo,
  type DslLogicalEntity,
  type DslPhysicalTable,
  type DslPhysicalTableKeys,
  type DslTypeFamily,
  type DslVersion,
  type ExportDslOptions,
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

const OVERRIDE_ORDER = [
  "diagram",
  "workspace",
  "application",
] as const;
const LAYER_ORDER = [
  "application",
  "workspace",
  "diagram",
] as const;

function cloneLayer(layer: TypeScopeLayer | undefined): TypeScopeLayer {
  const clone: TypeScopeLayer = {};
  if (layer?.families !== undefined) {
    clone.families = cloneDslValue(layer.families);
  }
  if (layer?.domains !== undefined) {
    clone.domains = cloneDslValue(layer.domains);
  }
  return clone;
}

/**
 * Capture the three type-scope layers. The diagram's own domains always join
 * its layer, even when the caller did not pre-populate that snapshot.
 */
function captureLayers(
  diagram: Diagram,
  source: TypeScopeSnapshot,
): Record<"application" | "workspace" | "diagram", TypeScopeLayer> {
  const layers = {
    application: cloneLayer(source.application),
    workspace: cloneLayer(source.workspace),
    diagram: cloneLayer(source.diagram),
  };
  if (diagram.domains !== undefined) {
    const domains: Record<string, LogicalDomain> = {
      ...(layers.diagram.domains ?? {}),
    };
    for (const domain of diagram.domains) {
      domains[domain.id] = cloneDslValue(domain);
    }
    layers.diagram.domains = domains;
  }
  // Document-owned overrides are part of the diagram layer, just like domains.
  // They win over a same-family entry a caller passed in `options.scope`.
  if (diagram.typeOverrides?.families !== undefined) {
    layers.diagram.families = {
      ...(layers.diagram.families ?? {}),
      ...cloneDslValue(diagram.typeOverrides.families),
    };
  }
  return layers;
}

function familyOverride(
  layers: Record<"application" | "workspace" | "diagram", TypeScopeLayer>,
  id: LogicalFamilyId,
  level: "diagram" | "workspace" | "application",
): FamilyOverride | undefined {
  return layers[level].families?.[id];
}

/** Resolve the first mapping/defaultParams override into a built-in family. */
function effectiveFamilies(
  layers: Record<"application" | "workspace" | "diagram", TypeScopeLayer>,
): DslTypeFamily[] {
  const ids = new Set<string>(BUILTIN_FAMILIES.map((family) => family.id));
  for (const level of LAYER_ORDER) {
    for (const id of Object.keys(layers[level].families ?? {})) ids.add(id);
  }

  return [...ids].map((rawId) => {
    const id = rawId as LogicalFamilyId;
    const builtin = BUILTIN_FAMILIES.find((family) => family.id === id);
    const mappings: Partial<Record<DatabaseType, TypeMapping>> = {};
    for (const dialect of DIALECTS) {
      let mapping: TypeMapping | undefined;
      for (const level of OVERRIDE_ORDER) {
        const candidate = familyOverride(layers, id, level)?.mappings?.[dialect];
        if (candidate !== undefined) {
          mapping = candidate;
          break;
        }
      }
      if (mapping === undefined) mapping = builtin?.mappings[dialect];
      if (mapping !== undefined) mappings[dialect] = cloneDslValue(mapping);
    }

    let defaultParams = builtin?.defaultParams;
    for (const level of OVERRIDE_ORDER) {
      const candidate = familyOverride(layers, id, level)?.defaultParams;
      if (candidate !== undefined) {
        defaultParams = candidate;
        break;
      }
    }

    const family: DslTypeFamily = {
      id,
      label: builtin?.label ?? rawId,
      params: cloneDslValue(builtin?.params ?? []),
      mappings,
      builtin: builtin?.builtin ?? false,
    };
    if (defaultParams !== undefined) {
      family.defaultParams = cloneDslValue(defaultParams);
    }
    return family;
  });
}

/** Nearest definition wins, independently for each domain id. */
function effectiveDomains(
  layers: Record<"application" | "workspace" | "diagram", TypeScopeLayer>,
): LogicalDomain[] {
  const byId: Record<string, LogicalDomain> = {};
  for (const level of LAYER_ORDER) {
    for (const domain of Object.values(layers[level].domains ?? {})) {
      byId[domain.id] = cloneDslValue(domain);
    }
  }
  return Object.values(byId);
}

function documentInfo(diagram: Diagram): DslDocumentInfo {
  const info: DslDocumentInfo = {};
  if (diagram.id !== undefined) info.id = diagram.id;
  if (diagram.title !== undefined) info.title = diagram.title;
  if (diagram.description !== undefined) info.description = diagram.description;
  if (diagram.sqlHeader !== undefined) info.sqlHeader = diagram.sqlHeader;
  if (diagram.metadata !== undefined) info.metadata = cloneDslValue(diagram.metadata);
  if (diagram.invalidMarkers !== undefined) {
    info.invalidMarkers = cloneDslValue(diagram.invalidMarkers);
  }
  if (diagram.imports !== undefined) info.imports = cloneDslValue(diagram.imports);
  if (diagram.viewState !== undefined) {
    info.viewState = cloneDslValue(diagram.viewState);
  }
  if (diagram.lastModified !== undefined) {
    info.lastModified = cloneDslValue(diagram.lastModified) as string;
  }
  if (diagram.createdAt !== undefined) {
    info.createdAt = cloneDslValue(diagram.createdAt) as string;
  }
  return info;
}

/**
 * Metadata exporter: Diagram + effective type scope -> DSL.
 *
 * This function never renders SQL. It copies only JSON values, never mutates
 * the diagram or the supplied scope, and captures every table key, logical
 * attribute, type, relationship, collection and audit field needed for a
 * reverse import. Domain `parentId` is ordinary DSL data and is preserved.
 */
export function exportDsl(
  diagram: Diagram,
  options: ExportDslOptions = {},
): DslDocument {
  const layers = captureLayers(diagram, options.scope ?? emptyTypeScope());
  const tables = diagram.tables ?? [];

  const entities: DslLogicalEntity[] = tables.map((table) => ({
    ...cloneDslValue(table.logical),
    // The physical owner is authoritative even if an embedded logical object
    // happens to carry a stale link property from an older serializer.
    tableId: table.id,
  }));

  const physicalTables: DslPhysicalTable[] = tables.map((table) => {
    const {
      logical: _logical,
      fields,
      indices,
      primaryKey,
      uniqueKeys,
      foreignKeys,
      ...layout
    } = table;
    const keys: DslPhysicalTableKeys = {};
    if (primaryKey !== undefined) keys.primaryKey = primaryKey;
    if (uniqueKeys !== undefined) keys.uniqueKeys = uniqueKeys;
    if (foreignKeys !== undefined) keys.foreignKeys = foreignKeys;
    if (indices !== undefined) keys.indices = indices;
    return cloneDslValue({
      ...layout,
      fields: fields ?? [],
      keys,
    });
  });

  return cloneDslValue({
    format: DRAWDB_DSL_FORMAT,
    version: DRAWDB_DSL_VERSION as DslVersion,
    scope: {
      dialect: diagram.database,
      layers,
    },
    document: documentInfo(diagram),
    typeSystem: {
      families: effectiveFamilies(layers),
      domains: effectiveDomains(layers),
      composites: diagram.types ?? [],
    },
    logical: { entities },
    physical: { tables: physicalTables },
    relationships: {
      logical: diagram.logicalRelationships ?? [],
      physical: diagram.relationships ?? [],
    },
    collections: {
      notes: diagram.notes ?? [],
      views: diagram.views ?? [],
      enums: diagram.enums ?? [],
      areas: diagram.areas ?? diagram.subjectAreas ?? [],
    },
  });
}
