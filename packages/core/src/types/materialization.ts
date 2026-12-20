import type { DatabaseType } from "../models/diagram.ts";
import type { LogicalDomain } from "../models/domain.ts";

/**
 * How a declared logical type reaches SQL (spec §8).
 *
 * `inline` is the default: the definition is expanded into physical types at
 * each use site. `materialize` is opt-in: the target database receives a
 * native declaration and columns reference it by name.
 */
export type MaterializationStrategy = "inline" | "materialize";

/**
 * Where a `diagram.enums` / `diagram.types` definition came from. Manual
 * definitions inline by default; definitions imported from a database retain
 * their native storage unless the author asks for inline explicitly.
 *
 * `import/apply.ts` (cross-diagram merge) and document serialization copy
 * provenance together with the definition. SQL import is the producer of
 * `"imported"` definitions. Explicit `materialization` always wins.
 */
export type TypeDefinitionOrigin = "manual" | "imported" | "domain";

export interface TypeProvenance {
  origin: TypeDefinitionOrigin;
  /** The database whose native type the definition mirrors, when known. */
  dialect?: DatabaseType;
}

/** The strategy inputs accepted by enums, composite types and domains. */
export interface MaterializationPolicy {
  materialization?: MaterializationStrategy;
  provenance?: TypeProvenance;
}

export interface MaterializationCapability {
  readonly supported: boolean;
  readonly reason?: string;
}

/**
 * The single capability matrix for exporters and lint (spec §8). Only
 * PostgreSQL can declare native logical types: domains, enum labels and
 * composite records all live in its `CREATE TYPE` / `CREATE DOMAIN` forms.
 * Other dialects use their own inline scalar/check representation.
 */
export const MATERIALIZATION_CAPABILITIES: Readonly<
  Record<DatabaseType, MaterializationCapability>
> = Object.freeze({
  postgres: Object.freeze({ supported: true }),
  mysql: Object.freeze({
    supported: false,
    reason: "mysql has no native logical type declaration",
  }),
  sqlite: Object.freeze({
    supported: false,
    reason: "sqlite has no native logical type declaration",
  }),
  mariadb: Object.freeze({
    supported: false,
    reason: "mariadb has no native logical type declaration",
  }),
  mssql: Object.freeze({
    supported: false,
    reason: "mssql has no native logical type declaration",
  }),
  oraclesql: Object.freeze({
    supported: false,
    reason: "oraclesql has no supported logical type declaration",
  }),
  generic: Object.freeze({
    supported: false,
    reason: "generic has no native logical type declaration",
  }),
});

export function canMaterializeTypes(database: DatabaseType): boolean {
  return MATERIALIZATION_CAPABILITIES[database]?.supported === true;
}

/**
 * The strategy the author asked for, before looking at the target dialect.
 * Explicit choice wins; imported native definitions keep their storage unless
 * told otherwise; everything else starts inline.
 */
export function requestedMaterialization(
  policy: MaterializationPolicy | undefined,
): MaterializationStrategy {
  if (policy?.materialization !== undefined) {
    return policy.materialization;
  }
  const origin = policy?.provenance?.origin;
  return origin === "imported" ? "materialize" : "inline";
}

export interface MaterializationDecision {
  /** What the author or provenance asked for. */
  requested: MaterializationStrategy;
  /** What the exporter must actually do in this dialect. */
  effective: MaterializationStrategy;
  supported: boolean;
  /** True only when `materialize` was requested on a non-supporting target. */
  fallback: boolean;
  /** Diagnostic code when the requested strategy cannot be honoured. */
  reason?: "MATERIALIZATION_UNSUPPORTED";
}

/**
 * Resolve a request against the capability matrix. An unsupported request is
 * never an error at export time: it falls back to inline and carries the
 * diagnostic code so lint and the emitted trace report the same decision.
 */
export function resolveMaterialization(
  policy: MaterializationPolicy | undefined,
  database: DatabaseType,
): MaterializationDecision {
  const requested = requestedMaterialization(policy);
  const supported = canMaterializeTypes(database);
  if (requested === "materialize" && !supported) {
    return {
      requested,
      effective: "inline",
      supported,
      fallback: true,
      reason: "MATERIALIZATION_UNSUPPORTED",
    };
  }
  return { requested, effective: requested, supported, fallback: false };
}

/**
 * Domains are authored logical objects, so only an explicit strategy (or the
 * legacy per-dialect `physical[dialect].materialized` flag) opts in.
 */
export function domainMaterialization(
  domain: LogicalDomain,
  database: DatabaseType,
): MaterializationDecision {
  const legacy = domain.physical?.[database]?.materialized === true;
  return resolveMaterialization(
    {
      materialization: domain.materialization ?? (legacy ? "materialize" : "inline"),
      provenance: domain.provenance,
    },
    database,
  );
}
