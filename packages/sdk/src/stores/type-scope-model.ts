import type {
  DatabaseType,
  LogicalDomain,
  LogicalFamilyId,
  LogicalTypeFamily,
  TypeScopeLayer,
  TypeScopeLevel,
  TypeScopeSnapshot,
} from "@drawdb/core";
import { BUILTIN_FAMILIES } from "@drawdb/core";

/** Scope layers from outermost (lowest precedence) to innermost. */
export const SCOPE_LEVELS: readonly TypeScopeLevel[] = ["application", "workspace", "diagram"];
/** Every layer the DSM may edit, kept as an alias for existing callers. */
export const EDITABLE_LEVELS = SCOPE_LEVELS;
/** Lookup order: diagram > workspace > application. */
export const SCOPE_NEAREST_FIRST: readonly TypeScopeLevel[] = ["diagram", "workspace", "application"];

/** JSON-safe copy: diagram documents and persisted layers hold plain data only. */
export function cloneScopeData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Applies all three layers on top of the builtins, innermost winning. */
export function mergeFamilies(snapshot: TypeScopeSnapshot): LogicalTypeFamily[] {
  return BUILTIN_FAMILIES.map((family) => {
    let merged = family;
    for (const level of SCOPE_LEVELS) {
      const override = snapshot[level].families?.[family.id];
      if (!override) {
        continue;
      }
      merged = {
        ...merged,
        ...(override.defaultParams ? { defaultParams: override.defaultParams } : {}),
        mappings: { ...merged.mappings, ...(override.mappings ?? {}) },
      };
    }
    return merged;
  });
}

/** Every domain a scope answers with, nearest layer first, sorted by name. */
export function mergeDomains(snapshot: TypeScopeSnapshot): LogicalDomain[] {
  const byName = new Map<string, LogicalDomain>();
  for (const level of SCOPE_NEAREST_FIRST) {
    for (const domain of Object.values(snapshot[level].domains ?? {})) {
      if (!byName.has(domain.name)) {
        byName.set(domain.name, domain);
      }
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The layers that take part when resolving a type at `level` (it and its ancestors). */
export function scopeAt(snapshot: TypeScopeSnapshot, level: TypeScopeLevel): TypeScopeSnapshot {
  const index = SCOPE_LEVELS.indexOf(level);
  return {
    application: snapshot.application,
    workspace: index >= 1 ? snapshot.workspace : {},
    diagram: index >= 2 ? snapshot.diagram : {},
  };
}

/** Effective families as seen from one layer; inner layers are excluded. */
export function familiesAt(snapshot: TypeScopeSnapshot, level: TypeScopeLevel): LogicalTypeFamily[] {
  return mergeFamilies(scopeAt(snapshot, level));
}

/** Effective domains as seen from one layer; inner layers are excluded. */
export function domainsAt(snapshot: TypeScopeSnapshot, level: TypeScopeLevel): LogicalDomain[] {
  return mergeDomains(scopeAt(snapshot, level));
}

/** Which layer within `at` (and its ancestors) defines the effective domain. */
export function domainOrigin(
  snapshot: TypeScopeSnapshot,
  name: string,
  at: TypeScopeLevel,
): TypeScopeLevel | undefined {
  const limit = SCOPE_LEVELS.indexOf(at);
  for (const level of SCOPE_NEAREST_FIRST) {
    if (SCOPE_LEVELS.indexOf(level) > limit) {
      continue;
    }
    const found = Object.values(snapshot[level].domains ?? {}).find((domain) => domain.name === name);
    if (found) {
      return level;
    }
  }
  return undefined;
}

/** True when the layer itself (not an ancestor or builtin) declares this mapping. */
export function hasMappingOverride(
  snapshot: TypeScopeSnapshot,
  level: TypeScopeLevel,
  familyId: LogicalFamilyId,
  database: DatabaseType,
): boolean {
  return snapshot[level].families?.[familyId]?.mappings?.[database] !== undefined;
}

/** Pure removal of one dialect mapping override from one layer. */
export function withoutMappingOverride(
  layer: TypeScopeLayer,
  familyId: LogicalFamilyId,
  database: DatabaseType,
): TypeScopeLayer {
  const existing = layer.families?.[familyId];
  const mappings = existing?.mappings;
  if (!existing || !mappings || !Object.prototype.hasOwnProperty.call(mappings, database)) {
    return layer;
  }
  const nextMappings = { ...mappings };
  delete nextMappings[database];
  const nextFamily = { ...existing };
  if (Object.keys(nextMappings).length > 0) {
    nextFamily.mappings = nextMappings;
  } else {
    delete nextFamily.mappings;
  }
  const families = { ...(layer.families ?? {}) };
  if (nextFamily.mappings === undefined && nextFamily.defaultParams === undefined) {
    delete families[familyId];
  } else {
    families[familyId] = nextFamily;
  }
  return { ...layer, families };
}

/** i18n key of a layer's display label. */
export function scopeLabelKey(level: TypeScopeLevel): string {
  return `type_system_scope_${level}`;
}
