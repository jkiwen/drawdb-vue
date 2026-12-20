import type { DatabaseType, DiagramTypeOverrides } from "../models/diagram.ts";
import type { PhysicalFlags } from "../models/physical.ts";
import type {
  LogicalFamilyId,
  TypeMapping,
  TypeParams,
} from "../types/family.ts";
import type { FamilyOverride } from "../types/resolve.ts";
import { ImportError } from "./types.ts";

const PARAM_KEYS = ["length", "precision", "scale"] as const;
const FLAG_KEYS = ["unicode", "unsigned", "autoincrement"] as const;
const DATABASE_TYPES: readonly DatabaseType[] = [
  "mysql",
  "postgres",
  "sqlite",
  "mariadb",
  "mssql",
  "oraclesql",
  "generic",
];

function invalid(path: string, message: string): never {
  throw new ImportError(
    "json.invalid_shape",
    `Invalid diagram JSON at ${path}: ${message}.`,
  );
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    invalid(path, "expected an object");
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    invalid(path, "expected a plain object");
  }
  return value as Record<string, unknown>;
}

function knownKeys(
  source: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
): void {
  for (const key of Object.keys(source)) {
    if (!allowed.includes(key)) invalid(`${path}.${key}`, "unsupported property");
  }
}

function readParams(value: unknown, path: string): TypeParams {
  const source = record(value, path);
  knownKeys(source, PARAM_KEYS, path);
  const entries: Array<[string, number]> = [];
  for (const key of PARAM_KEYS) {
    const item = source[key];
    if (item === undefined) continue;
    if (typeof item !== "number" || !Number.isFinite(item)) {
      invalid(`${path}.${key}`, "expected a finite number");
    }
    entries.push([key, item]);
  }
  return Object.fromEntries(entries) as TypeParams;
}

function readFlags(value: unknown, path: string): PhysicalFlags {
  const source = record(value, path);
  knownKeys(source, FLAG_KEYS, path);
  const entries: Array<[string, boolean]> = [];
  for (const key of FLAG_KEYS) {
    const item = source[key];
    if (item === undefined) continue;
    if (typeof item !== "boolean") invalid(`${path}.${key}`, "expected a boolean");
    entries.push([key, item]);
  }
  return Object.fromEntries(entries) as PhysicalFlags;
}

function readMapping(value: unknown, path: string): TypeMapping {
  const source = record(value, path);
  knownKeys(source, ["type", "params", "flags"], path);
  if (typeof source.type !== "string") invalid(`${path}.type`, "expected a string");
  const mapping: TypeMapping = { type: source.type };
  if (source.params !== undefined) {
    mapping.params = readParams(source.params, `${path}.params`);
  }
  if (source.flags !== undefined) {
    mapping.flags = readFlags(source.flags, `${path}.flags`);
  }
  return mapping;
}

function readMappings(
  value: unknown,
  path: string,
): Partial<Record<DatabaseType, TypeMapping>> {
  const source = record(value, path);
  const entries: Array<[string, TypeMapping]> = [];
  for (const [dialect, item] of Object.entries(source)) {
    if (!(DATABASE_TYPES as readonly string[]).includes(dialect)) {
      invalid(`${path}.${dialect}`, "unsupported dialect");
    }
    if (item === undefined) continue;
    entries.push([dialect, readMapping(item, `${path}.${dialect}`)]);
  }
  return Object.fromEntries(entries) as Partial<Record<DatabaseType, TypeMapping>>;
}

function readFamilyOverride(value: unknown, path: string): FamilyOverride {
  const source = record(value, path);
  knownKeys(source, ["defaultParams", "mappings"], path);
  const override: FamilyOverride = {};
  if (source.defaultParams !== undefined) {
    override.defaultParams = readParams(source.defaultParams, `${path}.defaultParams`);
  }
  if (source.mappings !== undefined) {
    override.mappings = readMappings(source.mappings, `${path}.mappings`);
  }
  return override;
}

function readFamilies(
  value: unknown,
  path: string,
): Partial<Record<LogicalFamilyId, FamilyOverride>> {
  const source = record(value, path);
  const entries: Array<[string, FamilyOverride]> = [];
  for (const [family, item] of Object.entries(source)) {
    if (item === undefined) continue;
    entries.push([family, readFamilyOverride(item, `${path}.${family}`)]);
  }
  return Object.fromEntries(entries) as Partial<Record<LogicalFamilyId, FamilyOverride>>;
}

/**
 * Reads the document-owned type overrides of a diagram JSON document.
 *
 * The shape mirrors the type-scope layer of the DSL: a family override may
 * carry default parameters and per-dialect mappings, a mapping carries its
 * physical type name, parameters and flags. Unknown properties, unknown
 * dialects and malformed values are rejected as structured ImportErrors
 * instead of being copied into the live diagram. A document without the
 * property stays without it, so older files remain compatible.
 */
export function readTypeOverrides(value: unknown): DiagramTypeOverrides | undefined {
  if (value === undefined) return undefined;
  const source = record(value, "typeOverrides");
  knownKeys(source, ["families"], "typeOverrides");
  const overrides: DiagramTypeOverrides = {};
  if (source.families !== undefined) {
    overrides.families = readFamilies(source.families, "typeOverrides.families");
  }
  return overrides;
}
