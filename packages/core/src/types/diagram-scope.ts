import type { Diagram } from "../models/diagram.ts";
import type { LogicalDomain } from "../models/domain.ts";
import type { TypeScopeLayer, TypeScopeSnapshot } from "./resolve.ts";

/**
 * The type scope layer a diagram defines itself: its domains (`diagram.domains`)
 * and its mapping overrides (`diagram.typeOverrides`). The resolver reads them
 * as the diagram layer, the closest layer to the attribute (spec section 5).
 * Empty lists and empty override maps mean "no diagram layer"; `{}` is returned
 * so callers can keep the snapshot they already had.
 */
export function diagramScopeOf(
  diagram: Pick<Diagram, "domains" | "typeOverrides"> | undefined,
): TypeScopeLayer {
  const domains: Record<string, LogicalDomain> = {};
  const families = diagram?.typeOverrides?.families ?? {};
  for (const domain of diagram?.domains ?? []) {
    if (domain.name === "") {
      continue;
    }
    // Keyed by id: the attributes of an imported diagram name the domain
    // they were typed by, and that name has to survive a rename of the type.
    domains[domain.id] = domain;
  }
  const layer: TypeScopeLayer = {};
  if (Object.keys(domains).length > 0) {
    layer.domains = domains;
  }
  if (Object.keys(families).length > 0) {
    layer.families = families;
  }
  return layer;
}

/**
 * The snapshot with the diagram's own domains laid into its diagram layer.
 * The callers that resolve a type (the panel's suggestion, the dialect lint)
 * go through here so the diagram is never resolved without them.
 */
export function scopeWithDiagram(
  snapshot: TypeScopeSnapshot,
  diagram: Pick<Diagram, "domains" | "typeOverrides"> | undefined,
): TypeScopeSnapshot {
  const layer = diagramScopeOf(diagram);
  if (layer.domains === undefined && layer.families === undefined) {
    return snapshot;
  }
  return {
    ...snapshot,
    diagram: {
      ...snapshot.diagram,
      ...(layer.domains === undefined
        ? {}
        : { domains: { ...(snapshot.diagram.domains ?? {}), ...layer.domains } }),
      ...(layer.families === undefined
        ? {}
        : { families: { ...(snapshot.diagram.families ?? {}), ...layer.families } }),
    },
  };
}
