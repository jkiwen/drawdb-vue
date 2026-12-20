import { ImportError } from "../serialize/types.ts";
import {
  DRAWDB_DSL_FORMAT,
  DRAWDB_DSL_VERSION,
  type DslDocument,
} from "./types.ts";

const DIALECTS = [
  "mysql",
  "postgres",
  "sqlite",
  "mariadb",
  "mssql",
  "oraclesql",
  "generic",
] as const;
const PARAM_KEYS = ["length", "precision", "scale"] as const;
const TOGGLE_KEYS = ["description", "fields", "pkUkFk", "indexes"] as const;

function invalid(path: string, message: string): never {
  throw new ImportError("dsl.invalid_shape", `Invalid DSL at ${path}: ${message}`);
}

function plainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (!plainObject(value)) invalid(path, "expected an object");
  return value;
}

function array(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) invalid(path, "expected an array");
  return value;
}

function string(value: unknown, path: string): asserts value is string {
  if (typeof value !== "string") invalid(path, "expected a string");
}

function boolean(value: unknown, path: string): asserts value is boolean {
  if (typeof value !== "boolean") invalid(path, "expected a boolean");
}

function number(value: unknown, path: string): asserts value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    invalid(path, "expected a finite number");
  }
}

function integer(value: unknown, path: string): void {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    invalid(path, "expected a non-negative integer");
  }
}

function identifier(value: unknown, path: string): void {
  if (typeof value === "string") return;
  number(value, path);
}

function oneOf(value: unknown, path: string, allowed: readonly string[]): void {
  if (typeof value !== "string" || !allowed.includes(value)) {
    invalid(path, `expected one of ${allowed.join(", ")}`);
  }
}

function required(
  source: Record<string, unknown>,
  key: string,
  path: string,
  check: (value: unknown, path: string) => void,
): void {
  check(source[key], `${path}.${key}`);
}

function optional(
  source: Record<string, unknown>,
  key: string,
  path: string,
  check: (value: unknown, path: string) => void,
): void {
  if (source[key] !== undefined) check(source[key], `${path}.${key}`);
}

function strings(value: unknown, path: string): void {
  array(value, path).forEach((item, index) => string(item, `${path}[${index}]`));
}

function each(
  value: unknown,
  path: string,
  check: (value: unknown, path: string) => void,
): void {
  array(value, path).forEach((item, index) => check(item, `${path}[${index}]`));
}

function optionalStrings(
  source: Record<string, unknown>,
  key: string,
  path: string,
): void {
  optional(source, key, path, strings);
}

function metadataValue(
  value: unknown,
  path: string,
  ancestors: Set<object>,
): void {
  if (typeof value === "undefined" || typeof value === "string" || typeof value === "boolean") {
    return;
  }
  if (typeof value === "number") {
    number(value, path);
    return;
  }
  if (value === null) return;
  if (typeof value !== "object") invalid(path, "expected a JSON-safe metadata value");
  if (ancestors.has(value)) invalid(path, "metadata must not contain circular references");
  ancestors.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => metadataValue(item, `${path}[${index}]`, ancestors));
  } else if (plainObject(value)) {
    for (const [key, item] of Object.entries(value)) {
      metadataValue(item, `${path}.${key}`, ancestors);
    }
  } else {
    invalid(path, "expected a JSON-safe metadata value");
  }
  ancestors.delete(value);
}

function metadata(value: unknown, path: string): void {
  if (!plainObject(value)) invalid(path, "expected a metadata object");
  metadataValue(value, path, new Set<object>());
}

function materialization(source: Record<string, unknown>, path: string): void {
  optional(source, "materialization", path, (value, at) =>
    oneOf(value, at, ["inline", "materialize"]),
  );
  optional(source, "provenance", path, provenance);
}

function provenance(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "origin", path, (item, at) =>
    oneOf(item, at, ["manual", "imported", "domain"]),
  );
  optional(source, "dialect", path, (item, at) => oneOf(item, at, DIALECTS));
}

function typeParams(value: unknown, path: string): void {
  const source = object(value, path);
  for (const key of PARAM_KEYS) {
    optional(source, key, path, number);
  }
}

function flags(value: unknown, path: string): void {
  const source = object(value, path);
  for (const key of ["unicode", "unsigned", "autoincrement"]) {
    optional(source, key, path, boolean);
  }
}

function mapping(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "type", path, string);
  optional(source, "params", path, typeParams);
  optional(source, "flags", path, flags);
}

function familyOverride(value: unknown, path: string): void {
  const source = object(value, path);
  optional(source, "defaultParams", path, typeParams);
  optional(source, "mappings", path, (item, at) => {
    for (const [dialect, mappingValue] of Object.entries(object(item, at))) {
      mapping(mappingValue, `${at}.${dialect}`);
    }
  });
}

function scopeLayer(value: unknown, path: string): void {
  const source = object(value, path);
  optional(source, "families", path, (item, at) => {
    for (const [family, override] of Object.entries(object(item, at))) {
      familyOverride(override, `${at}.${family}`);
    }
  });
  optional(source, "domains", path, (item, at) => {
    for (const [domain, definition] of Object.entries(object(item, at))) {
      logicalDomain(definition, `${at}.${domain}`);
    }
  });
}

function logicalType(value: unknown, path: string): void {
  const source = object(value, path);
  const hasFamily = source.family !== undefined;
  const hasDomain = source.domainId !== undefined;
  if (hasFamily) string(source.family, `${path}.family`);
  if (hasDomain) string(source.domainId, `${path}.domainId`);
  if (hasFamily === hasDomain) {
    invalid(path, "expected exactly one of family or domainId");
  }
}

function logicalAttribute(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "id", path, string);
  required(source, "name", path, string);
  required(source, "logicalType", path, logicalType);
  optional(source, "description", path, string);
  optional(source, "params", path, typeParams);
  optional(source, "fieldId", path, string);
  optional(source, "logicalOnly", path, boolean);
  optional(source, "keyRole", path, (item, at) =>
    oneOf(item, at, ["primary", "alternate", "foreign"]),
  );
  optional(source, "required", path, boolean);
  optionalStrings(source, "values", path);
}

function logicalEntity(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "id", path, string);
  required(source, "name", path, string);
  required(source, "tableId", path, identifier);
  optional(source, "description", path, string);
  optional(source, "logicalOnly", path, boolean);
  required(source, "attributes", path, (item, at) => each(item, at, logicalAttribute));
}

function logicalDomain(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "id", path, string);
  required(source, "name", path, string);
  required(source, "family", path, string);
  optional(source, "params", path, typeParams);
  optional(source, "physical", path, (item, at) => {
    for (const [dialect, definition] of Object.entries(object(item, at))) {
      const physical = object(definition, `${at}.${dialect}`);
      required(physical, "type", `${at}.${dialect}`, string);
      optional(physical, "params", `${at}.${dialect}`, typeParams);
      optional(physical, "schema", `${at}.${dialect}`, string);
      optional(physical, "materialized", `${at}.${dialect}`, boolean);
    }
  });
  optional(source, "parentId", path, string);
  optional(source, "comment", path, string);
  optional(source, "builtin", path, boolean);
  materialization(source, path);
}

function typeField(value: unknown, path: string): void {
  const source = object(value, path);
  optional(source, "id", path, identifier);
  required(source, "name", path, string);
  required(source, "type", path, string);
  for (const key of PARAM_KEYS) optional(source, key, path, number);
  optionalStrings(source, "values", path);
  optional(source, "metadata", path, metadata);
}

function compositeType(value: unknown, path: string): void {
  const source = object(value, path);
  optional(source, "id", path, identifier);
  required(source, "name", path, string);
  required(source, "fields", path, (item, at) => each(item, at, typeField));
  optional(source, "comment", path, string);
  optional(source, "metadata", path, metadata);
  materialization(source, path);
}

function enumType(value: unknown, path: string): void {
  const source = object(value, path);
  optional(source, "id", path, identifier);
  required(source, "name", path, string);
  required(source, "values", path, strings);
  optional(source, "metadata", path, metadata);
  materialization(source, path);
}

function paramSpec(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "key", path, (item, at) => oneOf(item, at, PARAM_KEYS));
  required(source, "label", path, string);
  for (const key of ["default", "min", "max"]) optional(source, key, path, number);
}

function typeFamily(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "id", path, string);
  required(source, "label", path, string);
  required(source, "params", path, (item, at) => each(item, at, paramSpec));
  required(source, "mappings", path, (item, at) => {
    for (const [dialect, definition] of Object.entries(object(item, at))) {
      mapping(definition, `${at}.${dialect}`);
    }
  });
  required(source, "builtin", path, boolean);
  optional(source, "defaultParams", path, typeParams);
}

function physicalSpec(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "type", path, string);
  for (const key of PARAM_KEYS) optional(source, key, path, number);
  optional(source, "flags", path, flags);
  optional(source, "materialized", path, boolean);
}

function physicalField(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "id", path, string);
  required(source, "name", path, string);
  required(source, "fieldType", path, physicalSpec);
  required(source, "fieldTypeSource", path, (item, at) =>
    oneOf(item, at, ["mapped", "explicit", "imported"]),
  );
  optional(source, "comment", path, string);
  optional(source, "physicalOnly", path, boolean);
  optional(source, "default", path, (item, at) => {
    if (typeof item === "string" || typeof item === "boolean") return;
    if (typeof item === "number") return number(item, at);
    invalid(at, "expected a string, finite number or boolean");
  });
  optional(source, "check", path, string);
  optional(source, "unique", path, boolean);
  optional(source, "nullable", path, boolean);
  optional(source, "notNull", path, boolean);
  optional(source, "unsigned", path, boolean);
  optional(source, "increment", path, boolean);
  optionalStrings(source, "values", path);
  optional(source, "metadata", path, metadata);
}

function indexColumn(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "fieldId", path, identifier);
  optional(source, "order", path, (item, at) => oneOf(item, at, ["asc", "desc"]));
  optional(source, "expression", path, string);
}

function columns(value: unknown, path: string): void {
  each(value, path, indexColumn);
}

function primaryKey(value: unknown, path: string): void {
  const source = object(value, path);
  for (const key of ["id", "logicalName", "name"]) required(source, key, path, string);
  required(source, "columns", path, columns);
  optional(source, "indexId", path, string);
  optional(source, "comment", path, string);
}

function uniqueKey(value: unknown, path: string): void {
  const source = object(value, path);
  for (const key of ["id", "logicalName", "name"]) required(source, key, path, string);
  required(source, "columns", path, columns);
  optional(source, "comment", path, string);
}

function foreignKey(value: unknown, path: string): void {
  const source = object(value, path);
  for (const key of ["id", "logicalName", "name", "relationshipId"]) {
    required(source, key, path, string);
  }
  optional(source, "comment", path, string);
}

function index(value: unknown, path: string): void {
  const source = object(value, path);
  optional(source, "id", path, identifier);
  optional(source, "logicalName", path, string);
  required(source, "name", path, string);
  required(source, "columns", path, columns);
  required(source, "unique", path, boolean);
  optional(source, "type", path, (item, at) =>
    oneOf(item, at, ["btree", "hash", "gist", "gin", "brin", "fulltext", "spatial"]),
  );
  optional(source, "where", path, string);
  optional(source, "include", path, (item, at) => each(item, at, identifier));
  optional(source, "comment", path, string);
  optional(source, "supportsRelationshipId", path, string);
}

function physicalTable(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "id", path, identifier);
  required(source, "name", path, string);
  required(source, "x", path, number);
  required(source, "y", path, number);
  optional(source, "width", path, number);
  optional(source, "comment", path, string);
  for (const key of ["locked", "hidden", "collapsed", "details"]) {
    optional(source, key, path, boolean);
  }
  optional(source, "color", path, string);
  optionalStrings(source, "inherits", path);
  optional(source, "metadata", path, metadata);
  required(source, "fields", path, (item, at) => each(item, at, physicalField));
  required(source, "keys", path, (item, at) => {
    const keys = object(item, at);
    optional(keys, "primaryKey", at, primaryKey);
    optional(keys, "uniqueKeys", at, (list, where) => each(list, where, uniqueKey));
    optional(keys, "foreignKeys", at, (list, where) => each(list, where, foreignKey));
    optional(keys, "indices", at, (list, where) => each(list, where, index));
  });
}

function relationshipFieldPair(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "startFieldId", path, identifier);
  required(source, "endFieldId", path, identifier);
}

function physicalRelationship(value: unknown, path: string): void {
  const source = object(value, path);
  for (const key of [
    "id",
    "startTableId",
    "startFieldId",
    "endTableId",
    "endFieldId",
  ]) {
    required(source, key, path, identifier);
  }
  for (const key of ["name", "cardinality", "updateConstraint", "deleteConstraint"]) {
    optional(source, key, path, string);
  }
  optional(source, "fields", path, (item, at) =>
    each(item, at, relationshipFieldPair),
  );
}

function logicalRelationship(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "id", path, identifier);
  for (const key of ["name", "parentRole", "childRole", "cardinality"]) {
    optional(source, key, path, string);
  }
  optional(source, "relationshipType", path, (item, at) =>
    oneOf(item, at, ["identifying", "non-identifying", "many-to-many", "subtype"]),
  );
  optional(source, "physicalPending", path, boolean);
}

function note(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "id", path, identifier);
  required(source, "x", path, number);
  required(source, "y", path, number);
  required(source, "title", path, string);
  required(source, "content", path, string);
  optional(source, "color", path, string);
  optional(source, "height", path, number);
  optional(source, "width", path, number);
  optional(source, "locked", path, boolean);
  optional(source, "metadata", path, metadata);
}

function nullableIdentifier(value: unknown, path: string): void {
  if (value !== null) identifier(value, path);
}

function viewJoin(value: unknown, path: string): void {
  const source = object(value, path);
  optional(source, "id", path, identifier);
  required(source, "type", path, string);
  optional(source, "tableId", path, nullableIdentifier);
  optional(source, "on", path, (item, at) => {
    if (item === null) return;
    const join = object(item, at);
    for (const key of ["leftTableId", "leftFieldId", "rightFieldId"]) {
      required(join, key, at, identifier);
    }
  });
}

function viewColumn(value: unknown, path: string): void {
  const source = object(value, path);
  optional(source, "id", path, identifier);
  for (const key of ["tableId", "fieldId"]) optional(source, key, path, nullableIdentifier);
  optional(source, "alias", path, string);
}

function viewCondition(value: unknown, path: string): void {
  const source = object(value, path);
  optional(source, "id", path, identifier);
  for (const key of ["connector", "operator"]) optional(source, key, path, string);
  for (const key of ["tableId", "fieldId"]) optional(source, key, path, nullableIdentifier);
  optional(source, "value", path, (item, at) => {
    if (typeof item === "string") return;
    number(item, at);
  });
}

function view(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "id", path, identifier);
  required(source, "name", path, string);
  required(source, "x", path, number);
  required(source, "y", path, number);
  optional(source, "width", path, number);
  optional(source, "baseTableId", path, nullableIdentifier);
  optional(source, "joins", path, (item, at) => each(item, at, viewJoin));
  optional(source, "columns", path, (item, at) => each(item, at, viewColumn));
  optional(source, "conditions", path, (item, at) => each(item, at, viewCondition));
  for (const key of ["comment", "color"]) optional(source, key, path, string);
  for (const key of ["materialized", "locked", "hidden"]) {
    optional(source, key, path, boolean);
  }
  optional(source, "metadata", path, metadata);
}

function area(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "id", path, identifier);
  required(source, "name", path, string);
  optional(source, "description", path, string);
  for (const key of ["x", "y", "width", "height"]) required(source, key, path, number);
  optional(source, "locked", path, boolean);
  optional(source, "color", path, string);
  optional(source, "opacity", path, number);
  optional(source, "collapsed", path, boolean);
  optional(source, "metadata", path, metadata);
}

function invalidMarker(value: unknown, path: string): void {
  const source = object(value, path);
  for (const key of ["ownerId", "path", "sourceName"]) required(source, key, path, string);
  required(source, "reason", path, (item, at) =>
    oneOf(item, at, ["unsupported", "unparsable", "unknown-element", "asymmetric"]),
  );
  optional(source, "original", path, string);
}

function auditEntry(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "level", path, (item, at) =>
    oneOf(item, at, ["error", "warning", "info"]),
  );
  for (const key of ["code", "path", "message"]) required(source, key, path, string);
  optional(source, "subject", path, (item, at) => {
    const subject = object(item, at);
    required(subject, "kind", at, (kind, where) =>
      oneOf(kind, where, ["table", "field", "key", "relationship", "domain"]),
    );
    for (const key of ["id", "name"]) optional(subject, key, at, string);
  });
}

function importSession(value: unknown, path: string): void {
  const source = object(value, path);
  for (const key of ["id", "startedAt"]) required(source, key, path, string);
  optional(source, "finishedAt", path, string);
  required(source, "source", path, (item, at) => {
    const input = object(item, at);
    required(input, "kind", at, (kind, where) =>
      oneOf(kind, where, ["file", "text", "host"]),
    );
    required(input, "format", at, (format, where) =>
      oneOf(format, where, ["sql", "dbml", "json", "erwin"]),
    );
    optional(input, "fileName", at, string);
    required(input, "bytes", at, integer);
    optional(input, "version", at, string);
  });
  required(source, "target", path, (item, at) => {
    const target = object(item, at);
    required(target, "kind", at, (kind, where) =>
      oneOf(kind, where, ["new", "current"]),
    );
    optional(target, "diagramId", at, string);
    required(target, "title", at, string);
  });
  required(source, "decisions", path, (item, at) => {
    const decisions = object(item, at);
    required(decisions, "conflicts", at, (list, where) =>
      each(list, where, (entry, conflictPath) => {
        const conflict = object(entry, conflictPath);
        for (const key of ["id", "action"]) {
          required(conflict, key, conflictPath, string);
        }
      }),
    );
    for (const key of ["registerDomains", "keepCoordinates"]) {
      required(decisions, key, at, boolean);
    }
  });
  required(source, "counts", path, (item, at) => {
    const counts = object(item, at);
    for (const key of [
      "tables",
      "fields",
      "keys",
      "relationships",
      "domains",
      "notes",
      "areas",
      "skipped",
    ]) {
      required(counts, key, at, integer);
    }
  });
  required(source, "entries", path, (item, at) => each(item, at, auditEntry));
  required(source, "outcome", path, (item, at) =>
    oneOf(item, at, ["applied", "aborted", "failed"]),
  );
  optional(source, "error", path, string);
}

function viewStateToggles(value: unknown, path: string): void {
  const source = object(value, path);
  for (const key of TOGGLE_KEYS) required(source, key, path, boolean);
}

function viewState(value: unknown, path: string): void {
  const source = object(value, path);
  required(source, "viewLayer", path, (item, at) =>
    oneOf(item, at, ["logical", "physical"]),
  );
  required(source, "displayMode", path, (item, at) =>
    oneOf(item, at, ["entity", "definition", "attributes", "all", "custom"]),
  );
  required(source, "toggles", path, viewStateToggles);
  required(source, "overrides", path, (item, at) => {
    for (const [tableId, entry] of Object.entries(object(item, at))) {
      const toggles = object(entry, `${at}.${tableId}`);
      for (const key of TOGGLE_KEYS) optional(toggles, key, `${at}.${tableId}`, boolean);
    }
  });
}

function documentInfo(value: unknown, path: string): void {
  const source = object(value, path);
  for (const key of ["id", "title", "description", "sqlHeader", "lastModified", "createdAt"]) {
    optional(source, key, path, string);
  }
  optional(source, "metadata", path, metadata);
  optional(source, "invalidMarkers", path, (item, at) =>
    each(item, at, invalidMarker),
  );
  optional(source, "imports", path, (item, at) => each(item, at, importSession));
  optional(source, "viewState", path, viewState);
}

/** Validate the complete v1 metadata document shape without coercing input. */
export function assertDslDocument(value: unknown): asserts value is DslDocument {
  const root = object(value, "$");
  if (root.format !== DRAWDB_DSL_FORMAT) invalid("format", `expected "${DRAWDB_DSL_FORMAT}"`);
  if (root.version !== DRAWDB_DSL_VERSION) {
    throw new ImportError(
      "dsl.unsupported_version",
      `Unsupported DSL version: ${String(root.version)}. This reader accepts version ${DRAWDB_DSL_VERSION}.`,
    );
  }

  required(root, "scope", "$", (item, at) => {
    const scope = object(item, at);
    required(scope, "dialect", at, (dialect, where) => oneOf(dialect, where, DIALECTS));
    required(scope, "layers", at, (layersValue, layersAt) => {
      const layers = object(layersValue, layersAt);
      for (const level of ["application", "workspace", "diagram"]) {
        required(layers, level, layersAt, scopeLayer);
      }
    });
  });
  required(root, "document", "$", documentInfo);
  required(root, "typeSystem", "$", (item, at) => {
    const system = object(item, at);
    required(system, "families", at, (list, where) => each(list, where, typeFamily));
    required(system, "domains", at, (list, where) => each(list, where, logicalDomain));
    required(system, "composites", at, (list, where) => each(list, where, compositeType));
  });
  required(root, "logical", "$", (item, at) => {
    const logical = object(item, at);
    required(logical, "entities", at, (list, where) => each(list, where, logicalEntity));
  });
  required(root, "physical", "$", (item, at) => {
    const physical = object(item, at);
    required(physical, "tables", at, (list, where) => each(list, where, physicalTable));
  });
  required(root, "relationships", "$", (item, at) => {
    const relationships = object(item, at);
    required(relationships, "logical", at, (list, where) =>
      each(list, where, logicalRelationship),
    );
    required(relationships, "physical", at, (list, where) =>
      each(list, where, physicalRelationship),
    );
  });
  required(root, "collections", "$", (item, at) => {
    const collections = object(item, at);
    required(collections, "notes", at, (list, where) => each(list, where, note));
    required(collections, "views", at, (list, where) => each(list, where, view));
    required(collections, "enums", at, (list, where) => each(list, where, enumType));
    required(collections, "areas", at, (list, where) => each(list, where, area));
  });
}
