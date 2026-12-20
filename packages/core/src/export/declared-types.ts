import type { CustomType } from "../models/type.ts";
import type { DatabaseType, Diagram } from "../models/diagram.ts";
import type { Enum } from "../models/enum.ts";
import type { LogicalDomain } from "../models/domain.ts";
import type { PhysicalField } from "../models/physical.ts";
import type { Table } from "../models/table.ts";
import { escapeQuotes, fieldSizeSuffix } from "./shared.ts";
import { isKnownTypeName } from "../types/registry.ts";
import {
  domainMaterialization,
  resolveMaterialization,
  type MaterializationDecision,
  type MaterializationPolicy,
} from "../types/materialization.ts";
import {
  emptyTypeScope,
  findDomainInScope,
  resolveType,
  upsertScopeLayer,
} from "../types/resolve.ts";

/**
 * What a caller must do with one physical field. When `intercepts` is true
 * the declared-type path owns the SQL type (including any size suffix);
 * `checks` are additional column CHECK expressions. `trace` is a ready to
 * emit, indented SQL line comment recording inline expansion / fallback.
 */
export interface DeclaredFieldRender {
  intercepts: boolean;
  sql: string;
  checks: string[];
  trace: string;
}

export interface DeclaredTypeRenderer {
  readonly database: DatabaseType;
  renderField(table: Table, field: PhysicalField): DeclaredFieldRender;
  /**
   * Native declarations when supported, plus an inline/fallback trace for every
   * other domain, enum and composite. Place before the tables: inline types
   * without a referencing column must not disappear from the export.
   */
  definitions(): string;
}

type Quote = (identifier: string) => string;

const ENUM_SCALAR: Record<DatabaseType, (length: number) => string> = {
  postgres: (length) => `VARCHAR(${length})`,
  generic: (length) => `VARCHAR(${length})`,
  sqlite: () => "TEXT",
  mysql: (length) => `VARCHAR(${length})`,
  mariadb: (length) => `VARCHAR(${length})`,
  mssql: (length) => `NVARCHAR(${length})`,
  oraclesql: (length) => `VARCHAR2(${length})`,
};

/**
 * A composite value cannot be split into several physical columns without
 * changing every key, index and relationship that names the field. Inline
 * storage therefore uses one structural scalar: JSON in dialects that have
 * it, portable large text where they do not. The trace beside the column
 * carries the original record layout, so the loss of the named type is
 * visible and the author can opt into `materialize` on PostgreSQL instead.
 */
const COMPOSITE_SCALAR: Record<DatabaseType, string> = {
  postgres: "JSONB",
  generic: "JSON",
  sqlite: "TEXT",
  mysql: "JSON",
  mariadb: "JSON",
  mssql: "NVARCHAR(MAX)",
  oraclesql: "CLOB",
};

function sameName(a: string | undefined, b: string | undefined): boolean {
  return String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
}

function safeTrace(value: string): string {
  return String(value).replace(/[\r\n]+/g, " ").trim();
}

function traceLine(text: string): string {
  return text ? `\t-- drawdb:${safeTrace(text)}\n` : "";
}

function policyOf(definition: MaterializationPolicy): MaterializationPolicy {
  return {
    materialization: definition.materialization,
    provenance: definition.provenance,
  };
}

function sourceLabel(policy: MaterializationPolicy): string {
  const origin = policy.provenance?.origin ?? "manual";
  const dialect = policy.provenance?.dialect;
  return dialect ? `${origin}/${dialect}` : origin;
}

function header(
  kind: "domain" | "enum" | "composite",
  name: string,
  policy: MaterializationPolicy,
): string {
  return `-- drawdb:materialize ${kind} "${safeTrace(name)}" [source: ${sourceLabel(policy)}, strategy: materialize]`;
}

function fallbackSuffix(decision: MaterializationDecision): string {
  return decision.fallback
    ? ` (fallback from materialize: ${decision.reason})`
    : "";
}

function escapedValues(values: readonly unknown[]): string {
  return values.map((value) => `'${escapeQuotes(String(value))}'`).join(", ");
}

/**
 * The one declared-type path shared by all seven SQL exporters. It resolves
 * domains through `table.logical.attributes[].fieldId`, then enum/composite
 * names from `diagram.enums` / `diagram.types`, always after built-ins so a
 * dialect type called `text` keeps its built-in meaning.
 */
export function createDeclaredTypeRenderer(
  diagram: Diagram,
  database: DatabaseType,
  quote: Quote,
): DeclaredTypeRenderer {
  const scope = upsertScopeLayer(emptyTypeScope(), "diagram", {
    domains: Object.fromEntries((diagram.domains ?? []).map((domain) => [domain.id, domain])),
  });
  const enums = diagram.enums ?? [];
  const composites = diagram.types ?? [];
  const domains = diagram.domains ?? [];

  const findEnum = (name: string): Enum | undefined =>
    enums.find((item) => sameName(item.name, name));
  const findComposite = (name: string): CustomType | undefined =>
    composites.find((item) => sameName(item.name, name));

  const domainFor = (table: Table, field: PhysicalField): LogicalDomain | undefined => {
    const attribute = table.logical?.attributes?.find(
      (item) => item.fieldId === field.id && item.logicalType?.domainId !== undefined,
    );
    const id = attribute?.logicalType?.domainId;
    return id === undefined ? undefined : findDomainInScope(scope, id);
  };

  const domainType = (domain: LogicalDomain, target: DatabaseType): string | undefined => {
    const result = resolveType(
      { id: domain.id, name: domain.name, logicalType: { domainId: domain.id } },
      target,
      scope,
    );
    const spec = result.suggested;
    if (!spec || result.unmapped || !spec.type) return undefined;
    return `${spec.type}${fieldSizeSuffix(spec)}`;
  };

  const compositeLayout = (type: CustomType): string =>
    type.fields
      .map((field) => `${safeTrace(field.name)} ${safeTrace(field.type)}`)
      .join(", ");

  const nativeTrace = (
    kind: "domain" | "enum" | "composite",
    name: string,
    policy: MaterializationPolicy,
  ): string =>
    traceLine(
      `materialize ${kind} "${safeTrace(name)}" [source: ${sourceLabel(policy)}, strategy: materialize] -> ${quote(name)}`,
    );

  const inlineEnum = (
    definition: Enum,
    policy: MaterializationPolicy,
    decision: MaterializationDecision,
    field: PhysicalField,
    isArray: boolean,
  ): DeclaredFieldRender => {
    const values = definition.values ?? [];
    const nativeEnum = (database === "mysql" || database === "mariadb") && values.length > 0;
    const length = Math.max(1, ...values.map((value) => [...String(value)].length));
    const scalar = nativeEnum ? `ENUM(${escapedValues(values)})` : ENUM_SCALAR[database](length);
    const sql = isArray && !nativeEnum ? `${scalar}[]` : scalar;
    const arrayCheck = values.length > 0
      ? `${quote(field.name)} <@ ARRAY[${escapedValues(values)}]::VARCHAR(${length})[]`
      : `cardinality(${quote(field.name)}) = 0`;
    const checks = nativeEnum
      ? []
      : [isArray
          ? arrayCheck
          : values.length > 0 ? `${quote(field.name)} IN (${escapedValues(values)})` : "1 = 0"];
    const storage = checks.length > 0 ? `${sql} CHECK(${checks[0]})` : sql;
    return {
      intercepts: true,
      sql,
      checks,
      trace: traceLine(
        `inline enum "${safeTrace(definition.name)}" [source: ${sourceLabel(policy)}, strategy: ${decision.requested}]${fallbackSuffix(decision)} -> ${storage}`,
      ),
    };
  };

  const renderField = (table: Table, field: PhysicalField): DeclaredFieldRender => {
    // `isArray` is a legacy Postgres physical marker (not part of the common
    // PhysicalField shape); native and inline declarations must preserve it.
    const isArray = database === "postgres" && Boolean((field as { isArray?: boolean }).isArray);
    const arraySuffix = isArray ? " ARRAY" : "";
    const domain = domainFor(table, field);
    if (domain) {
      const decision = domainMaterialization(domain, database);
      if (decision.effective === "materialize") {
        return {
          intercepts: true,
          sql: `${quote(domain.name)}${arraySuffix}`,
          checks: [],
          trace: nativeTrace("domain", domain.name, domain),
        };
      }
      const raw = field.fieldType?.type ?? "";
      const base = raw && isKnownTypeName(database, raw)
        ? `${safeTrace(raw)}${fieldSizeSuffix(field.fieldType)}`
        : (domainType(domain, database) ?? "unresolved");
      const scalar = `${base}${arraySuffix}`;
      return {
        intercepts: true,
        sql: scalar,
        checks: [],
        trace: traceLine(
          `inline domain "${safeTrace(domain.name)}" [source: ${sourceLabel(domain)}, strategy: ${decision.requested}]${fallbackSuffix(decision)} -> ${scalar}`,
        ),
      };
    }

    const raw = field.fieldType?.type;
    if (!raw || isKnownTypeName(database, raw)) {
      return { intercepts: false, sql: "", checks: [], trace: "" };
    }

    const definition = findEnum(raw);
    if (definition) {
      const policy = policyOf(definition);
      const decision = resolveMaterialization(policy, database);
      if (decision.effective === "materialize") {
        return {
          intercepts: true,
          sql: `${quote(definition.name)}${arraySuffix}`,
          checks: [],
          trace: nativeTrace("enum", definition.name, policy),
        };
      }
      return inlineEnum(definition, policy, decision, field, isArray);
    }

    const composite = findComposite(raw);
    if (composite) {
      const policy = policyOf(composite);
      const decision = resolveMaterialization(policy, database);
      if (decision.effective === "materialize") {
        return {
          intercepts: true,
          sql: `${quote(composite.name)}${arraySuffix}`,
          checks: [],
          trace: nativeTrace("composite", composite.name, policy),
        };
      }
      const sql = `${COMPOSITE_SCALAR[database]}${isArray ? "[]" : ""}`;
      return {
        intercepts: true,
        sql,
        checks: [],
        trace: traceLine(
          `inline composite "${safeTrace(composite.name)}" [source: ${sourceLabel(policy)}, strategy: ${decision.requested}]${fallbackSuffix(decision)} -> ${sql}; fields: ${compositeLayout(composite)}`,
        ),
      };
    }

    return { intercepts: false, sql: "", checks: [], trace: "" };
  };

  const definitions = (): string => {
    const units: string[] = [];
    const inlineTrace = (text: string): string => `-- drawdb:${safeTrace(text)}`;

    for (const domain of domains) {
      if (domain.builtin) continue;
      const decision = domainMaterialization(domain, database);
      if (decision.effective === "materialize" && database === "postgres") {
        const base = domainType(domain, database);
        if (base) {
          units.push(
            `${header("domain", domain.name, domain)}\nCREATE DOMAIN ${quote(domain.name)} AS ${base};`,
          );
        }
      } else {
        const base = domainType(domain, database) ?? "unresolved";
        units.push(
          inlineTrace(
            `inline domain "${safeTrace(domain.name)}" [source: ${sourceLabel(domain)}, strategy: ${decision.requested}]${fallbackSuffix(decision)} -> ${base}`,
          ),
        );
      }
    }

    for (const definition of enums) {
      const policy = policyOf(definition);
      const decision = resolveMaterialization(policy, database);
      if (decision.effective === "materialize" && database === "postgres") {
        units.push(
          `${header("enum", definition.name, policy)}\nCREATE TYPE ${quote(definition.name)} AS ENUM (\n${(definition.values ?? [])
            .map((value) => `\t'${escapeQuotes(String(value))}'`)
            .join(",\n")}\n);`,
        );
      } else {
        const values = definition.values ?? [];
        const nativeEnum = (database === "mysql" || database === "mariadb") && values.length > 0;
        const scalar = ENUM_SCALAR[database](
          Math.max(1, ...values.map((value) => [...String(value)].length)),
        );
        const storage = nativeEnum
          ? `ENUM(${escapedValues(values)})`
          : `${scalar} CHECK(<column> ${values.length > 0 ? `IN (${escapedValues(values)})` : "-> 1 = 0"})`;
        units.push(
          inlineTrace(
            `inline enum "${safeTrace(definition.name)}" [source: ${sourceLabel(policy)}, strategy: ${decision.requested}]${fallbackSuffix(decision)} -> ${storage}`,
          ),
        );
      }
    }

    for (const definition of composites) {
      const policy = policyOf(definition);
      const decision = resolveMaterialization(policy, database);
      if (decision.effective === "materialize" && database === "postgres") {
        const attributes = definition.fields.map((field) => {
          const raw = field.type ?? "";
          const enumDefinition = !isKnownTypeName(database, raw) ? findEnum(raw) : undefined;
          const nested = !isKnownTypeName(database, raw) ? findComposite(raw) : undefined;
          let sql = raw;
          if (enumDefinition && resolveMaterialization(enumDefinition, database).effective === "materialize") {
            sql = quote(enumDefinition.name);
          } else if (enumDefinition) {
            const length = Math.max(1, ...(enumDefinition.values ?? []).map((v) => [...String(v)].length));
            sql = `${ENUM_SCALAR[database](length)} /* inline enum ${safeTrace(enumDefinition.name)} */`;
          } else if (nested && resolveMaterialization(nested, database).effective === "materialize") {
            sql = quote(nested.name);
          } else if (nested) {
            sql = `${COMPOSITE_SCALAR[database]} /* inline composite ${safeTrace(nested.name)} */`;
          }
          return `\t${quote(field.name)} ${sql}`;
        });
        const declaration = `CREATE TYPE ${quote(definition.name)} AS (\n${attributes.join(",\n")}\n);`;
        const comment = definition.comment?.trim()
          ? `\nCOMMENT ON TYPE ${quote(definition.name)} IS '${escapeQuotes(definition.comment)}';`
          : "";
        units.push(`${header("composite", definition.name, policy)}\n${declaration}${comment}`);
      } else {
        units.push(
          inlineTrace(
            `inline composite "${safeTrace(definition.name)}" [source: ${sourceLabel(policy)}, strategy: ${decision.requested}]${fallbackSuffix(decision)} -> ${COMPOSITE_SCALAR[database]}; fields: ${compositeLayout(definition)}`,
          ),
        );
      }
    }

    return units.join("\n\n");
  };

  return { database, renderField, definitions };
}
