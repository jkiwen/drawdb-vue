import type {
  DatabaseType,
  DialectDiagnostic,
  DiagramProperties,
  LogicalDomain,
  LogicalFamilyId,
  LogicalTypeFamily,
  TypeMapping,
  TypeScopeLayer,
  TypeScopeLevel,
  TypeScopeSnapshot,
} from "@drawdb/core";
import {
  diagramScopeOf,
  emptyTypeScope,
  registerDomain as registerDomainIn,
  scopeWithDiagram,
  updateFamilyMapping as updateMappingIn,
} from "@drawdb/core";
import { defineStore } from "pinia";
import { computed, ref } from "vue";

import { useDiagramStore } from "./diagram.ts";
import { TYPE_SCOPE_STORAGE_KEY, persistTypeScope, readTypeScope } from "./type-scope-storage.ts";
import {
  EDITABLE_LEVELS,
  SCOPE_NEAREST_FIRST,
  cloneScopeData,
  domainOrigin as originOfDomain,
  domainsAt as domainsFor,
  familiesAt as familiesFor,
  hasMappingOverride as hasOverride,
  mergeDomains,
  mergeFamilies,
  withoutMappingOverride,
} from "./type-scope-model.ts";

export { EDITABLE_LEVELS };

export { TYPE_SCOPE_STORAGE_KEY, readTypeScope };

/** The outcome of an edit: refused edits carry the diagnostic to show. */
export type TypeScopeOutcome =
  | { ok: true }
  | { ok: false; diagnostic: DialectDiagnostic };

export const useTypeScopeStore = defineStore("type-scope", () => {
  const local = ref<TypeScopeSnapshot>(readTypeScope());
  const diagramStore = useDiagramStore();

  /** Application + workspace from storage, diagram from the open document. */
  const snapshot = computed<TypeScopeSnapshot>(() => scopeWithDiagram(local.value, diagramStore.diagram));
  const families = computed(() => mergeFamilies(snapshot.value));
  const domains = computed(() => mergeDomains(snapshot.value));
  const storageKey = TYPE_SCOPE_STORAGE_KEY;

  function commitLocal(next: Pick<TypeScopeSnapshot, "application" | "workspace">): void {
    local.value = { application: next.application, workspace: next.workspace, diagram: {} };
    persistTypeScope(local.value);
  }

  function replaceLocalLayer(level: "application" | "workspace", layer: TypeScopeLayer): TypeScopeOutcome {
    commitLocal({ ...local.value, [level]: layer });
    return { ok: true };
  }

  function diagramHasOverrides(): boolean {
    const own = diagramScopeOf(diagramStore.diagram);
    return own.domains !== undefined || own.families !== undefined;
  }

  function updateDiagramOverrides(updates: DiagramProperties): void {
    diagramStore.updateDiagram(updates);
  }

  /** Persist the full override map as document-owned diagram families. */
  function applyDiagramFamilies(familiesLayer: TypeScopeLayer["families"] | undefined): void {
    const current = diagramStore.diagram.typeOverrides ?? {};
    updateDiagramOverrides({
      typeOverrides: { ...cloneScopeData(current), families: cloneScopeData(familiesLayer ?? {}) },
    });
  }

  function clearDiagramScope(): void {
    updateDiagramOverrides({ domains: [], typeOverrides: { families: {} } });
  }

  function layer(level: TypeScopeLevel): TypeScopeLayer {
    return snapshot.value[level];
  }

  function familiesAt(level: TypeScopeLevel): LogicalTypeFamily[] {
    return familiesFor(snapshot.value, level);
  }

  function domainsAt(level: TypeScopeLevel): LogicalDomain[] {
    return domainsFor(snapshot.value, level);
  }

  function domainOrigin(name: string, at: TypeScopeLevel): TypeScopeLevel | undefined {
    return originOfDomain(snapshot.value, name, at);
  }

  function hasMappingOverride(familyId: LogicalFamilyId, database: DatabaseType, at: TypeScopeLevel = "application"): boolean {
    return hasOverride(snapshot.value, at, familyId, database);
  }

  /** Registers a domain at the chosen layer (application by default). */
  function registerDomain(domain: LogicalDomain, at: TypeScopeLevel = "application"): TypeScopeOutcome {
    const result = registerDomainIn(snapshot.value, at, domain);
    if (!result.ok) {
      return { ok: false, diagnostic: result.diagnostic };
    }
    if (at === "diagram") {
      const existing = (diagramStore.diagram.domains ?? []).map((item) => cloneScopeData(item));
      updateDiagramOverrides({ domains: [...existing, cloneScopeData(domain)] });
      return { ok: true };
    }
    return replaceLocalLayer(at, result.scope[at]);
  }

  function ownDomain(level: TypeScopeLevel, name: string): { key: string; domain: LogicalDomain } | undefined {
    for (const [key, candidate] of Object.entries(snapshot.value[level].domains ?? {})) {
      if (key === name || candidate.name === name) {
        return { key, domain: candidate };
      }
    }
    return undefined;
  }

  /** Renames a domain in place, keeping its family and parameters. */
  function renameDomain(name: string, nextName: string, at?: TypeScopeLevel): TypeScopeOutcome {
    for (const level of at ? [at] : SCOPE_NEAREST_FIRST) {
      const found = ownDomain(level, name);
      if (!found) {
        continue;
      }
      if (level === "diagram") {
        const next = (diagramStore.diagram.domains ?? []).map((domain) =>
          domain.id === found.domain.id && domain.name === found.domain.name
            ? { ...cloneScopeData(domain), name: nextName }
            : cloneScopeData(domain),
        );
        updateDiagramOverrides({ domains: next });
        return { ok: true };
      }
      const domains = { ...local.value[level].domains };
      delete domains[found.key];
      domains[nextName] = { ...cloneScopeData(found.domain), name: nextName };
      return replaceLocalLayer(level, { ...local.value[level], domains });
    }
    return { ok: false, diagnostic: missingDomain(name) };
  }

  /** Removes a domain from the chosen layer, or the nearest layer holding it. */
  function removeDomain(name: string, at?: TypeScopeLevel): TypeScopeOutcome {
    for (const level of at ? [at] : SCOPE_NEAREST_FIRST) {
      const found = ownDomain(level, name);
      if (!found) {
        continue;
      }
      if (level === "diagram") {
        const next = (diagramStore.diagram.domains ?? [])
          .filter((domain) => domain.id !== found.domain.id || domain.name !== found.domain.name)
          .map((domain) => cloneScopeData(domain));
        updateDiagramOverrides({ domains: next });
        return { ok: true };
      }
      const domains = { ...local.value[level].domains };
      delete domains[found.key];
      return replaceLocalLayer(level, { ...local.value[level], domains });
    }
    return { ok: false, diagnostic: missingDomain(name) };
  }

  /** Overrides one mapping item (family + dialect) of one layer. */
  function updateMapping(
    familyId: LogicalFamilyId,
    database: DatabaseType,
    mapping: TypeMapping,
    at: TypeScopeLevel = "application",
  ): TypeScopeOutcome {
    const result = updateMappingIn(snapshot.value, at, familyId, database, mapping);
    if (!result.ok) {
      return { ok: false, diagnostic: result.diagnostic };
    }
    if (at === "diagram") {
      applyDiagramFamilies(result.scope.diagram.families);
      return { ok: true };
    }
    return replaceLocalLayer(at, result.scope[at]);
  }

  /** Drops one mapping override so that dialect inherits from the next layer. */
  function removeMappingOverride(
    familyId: LogicalFamilyId,
    database: DatabaseType,
    at: TypeScopeLevel = "application",
  ): TypeScopeOutcome {
    if (at === "diagram") {
      const next = withoutMappingOverride(snapshot.value.diagram, familyId, database);
      if (next !== snapshot.value.diagram) {
        applyDiagramFamilies(next.families);
      }
      return { ok: true };
    }
    const next = withoutMappingOverride(local.value[at], familyId, database);
    return next === local.value[at] ? { ok: true } : replaceLocalLayer(at, next);
  }

  /** Replaces one layer (the DSM imports a draft through this). */
  function setLayer(level: TypeScopeLevel, data: TypeScopeLayer): TypeScopeOutcome {
    if (level === "diagram") {
      const updates: DiagramProperties = {};
      if (data.families !== undefined) {
        updates.typeOverrides = {
          ...(diagramStore.diagram.typeOverrides ?? {}),
          families: cloneScopeData(data.families),
        };
      }
      if (data.domains !== undefined) {
        updates.domains = cloneScopeData(Object.values(data.domains));
      }
      if (updates.typeOverrides !== undefined || updates.domains !== undefined) {
        updateDiagramOverrides(updates);
      }
      return { ok: true };
    }
    commitLocal({ ...local.value, [level]: { ...local.value[level], ...data } });
    return { ok: true };
  }

  /** Clears the overrides and domains of one layer only. */
  function resetLayer(level: TypeScopeLevel): void {
    if (level === "diagram") {
      if (diagramHasOverrides()) {
        clearDiagramScope();
      }
      return;
    }
    commitLocal({ ...local.value, [level]: {} });
  }

  /** Drops every override in all three layers, returning to builtins. */
  function resetToBuiltins(): void {
    commitLocal(emptyTypeScope());
    if (diagramHasOverrides()) {
      clearDiagramScope();
    }
  }

  /** The effective snapshot the resolver and the linter should read. */
  function getSnapshot(): TypeScopeSnapshot {
    return snapshot.value;
  }

  return {
    snapshot,
    storageKey,
    families,
    domains,
    layer,
    familiesAt,
    domainsAt,
    domainOrigin,
    hasMappingOverride,
    getSnapshot,
    registerDomain,
    renameDomain,
    removeDomain,
    updateMapping,
    removeMappingOverride,
    setLayer,
    resetLayer,
    resetToBuiltins,
  };
});

function missingDomain(name: string): DialectDiagnostic {
  return {
    severity: "error",
    code: "UNRESOLVED_TYPE",
    scope: {},
    message: `there is no domain named "${name}"`,
    fixable: false,
  };
}
