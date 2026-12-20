import type { TypeScopeLayer, TypeScopeSnapshot } from "@drawdb/core";
import { emptyTypeScope } from "@drawdb/core";

/**
 * The key of the persisted application/workspace scope. The diagram layer is
 * never persisted here: it belongs to the document (`diagram.domains` and
 * `diagram.typeOverrides`) and travels with save/load, undo/redo and the DSL.
 */
export const TYPE_SCOPE_STORAGE_KEY = "drawdb:type-scope";

/**
 * Reads the persisted application/workspace scope. A broken entry falls back
 * to the builtins rather than throwing: a user whose storage holds garbage can
 * still open the editor.
 */
export function readTypeScope(storage: Pick<Storage, "getItem"> = localStorage): TypeScopeSnapshot {
  const raw = storage.getItem(TYPE_SCOPE_STORAGE_KEY);
  if (!raw) {
    return emptyTypeScope();
  }
  try {
    const parsed = JSON.parse(raw) as Partial<TypeScopeSnapshot> | null;
    if (!parsed || typeof parsed !== "object") {
      return emptyTypeScope();
    }
    return {
      application: normalizeLayer(parsed.application),
      workspace: normalizeLayer(parsed.workspace),
      diagram: {},
    };
  } catch {
    return emptyTypeScope();
  }
}

function normalizeLayer(value: unknown): TypeScopeLayer {
  if (!value || typeof value !== "object") {
    return {};
  }
  const layer = value as TypeScopeLayer;
  return {
    families: layer.families && typeof layer.families === "object" ? layer.families : undefined,
    domains: layer.domains && typeof layer.domains === "object" ? layer.domains : undefined,
  };
}

export function persistTypeScope(snapshot: TypeScopeSnapshot): void {
  const payload: TypeScopeSnapshot = {
    application: snapshot.application,
    workspace: snapshot.workspace,
    diagram: {},
  };
  try {
    localStorage.setItem(TYPE_SCOPE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // A full or blocked storage keeps the in-memory scope working for this session.
  }
}
