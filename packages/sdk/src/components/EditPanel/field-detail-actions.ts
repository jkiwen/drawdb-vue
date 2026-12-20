import { BUILTIN_FAMILIES } from "@drawdb/core";
import type {
  Field,
  FieldId,
  LogicalAttribute,
  Table,
  TypeParamKey,
  TypeParams,
} from "@drawdb/core";
import type { useDiagramStore } from "../../stores/diagram.ts";

/**
 * Commit helpers of the single-field detail panel (design section 4.1). The
 * logical side writes only the attribute of the logical entity; the physical
 * side writes only the physical field through `updateField`. Neither side
 * copies values to the other one, so renaming a column never renames its
 * logical attribute and the other way round.
 */

type DiagramStore = ReturnType<typeof useDiagramStore>;
type AttributePatch = Partial<Omit<LogicalAttribute, "id">>;
type PhysicalPatch = Partial<
  Pick<Field, "comment" | "default" | "check" | "unique" | "notNull">
>;

const KEY_ROLES = new Set(["primary", "alternate", "foreign"]);

function text(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

function updateAttribute(
  store: DiagramStore,
  table: Table,
  attributeId: string,
  patch: AttributePatch,
): void {
  const attribute = table.logical.attributes.find((item) => item.id === attributeId);
  if (!attribute) return;
  const changed = (Object.keys(patch) as Array<keyof AttributePatch>).some(
    (key) => attribute[key] !== patch[key],
  );
  if (!changed) return;
  store.updateTable(table.id, {
    logical: {
      ...table.logical,
      attributes: table.logical.attributes.map((item) =>
        item.id === attributeId ? { ...item, ...patch, id: item.id } : item,
      ),
    },
  });
}

function updatePhysical(
  store: DiagramStore,
  table: Table,
  fieldId: FieldId,
  patch: PhysicalPatch,
): void {
  const field = table.fields.find((item) => item.id === fieldId);
  if (!field) return;
  const changed = (Object.keys(patch) as Array<keyof PhysicalPatch>).some(
    (key) => field[key] !== patch[key],
  );
  if (changed) store.updateField(table.id, fieldId, patch);
}

/**
 * Switches the logical type between a family and a domain. Parameter
 * overrides belong to the previous type, so they are cleared with it.
 */
export function commitLogicalType(
  store: DiagramStore,
  table: Table,
  attributeId: string,
  value: string,
  familyIds?: readonly string[],
): void {
  const attribute = table.logical.attributes.find((item) => item.id === attributeId);
  if (!attribute) return;
  if (value.startsWith("domain:")) {
    const domainId = value.slice("domain:".length);
    if (domainId === "" || ("domainId" in attribute.logicalType && attribute.logicalType.domainId === domainId)) {
      return;
    }
    store.updateTable(table.id, {
      logical: {
        ...table.logical,
        attributes: table.logical.attributes.map((item) =>
          item.id === attributeId ? { ...item, logicalType: { domainId }, params: undefined } : item,
        ),
      },
    });
    return;
  }
  const isBuiltin = BUILTIN_FAMILIES.some((family) => family.id === value);
  if (!isBuiltin && !(familyIds ?? []).includes(value)) return;
  if ("family" in attribute.logicalType && attribute.logicalType.family === value) return;
  store.updateTable(table.id, {
    logical: {
      ...table.logical,
      attributes: table.logical.attributes.map((item) =>
        item.id === attributeId ? { ...item, logicalType: { family: value }, params: undefined } : item,
      ),
    },
  });
}

/** Changes the logical description of one attribute (empty clears it). */
export function commitLogicalDescription(
  store: DiagramStore,
  table: Table,
  attributeId: string,
  value: string,
): void {
  updateAttribute(store, table, attributeId, { description: text(value) });
}

/**
 * Removes one field-level parameter override. An empty or invalid value is
 * ignored here; the panel only calls this with a non-negative integer or
 * undefined.
 */
export function commitLogicalParam(
  store: DiagramStore,
  table: Table,
  attributeId: string,
  key: TypeParamKey,
  value: number | undefined,
): void {
  const attribute = table.logical.attributes.find((item) => item.id === attributeId);
  if (!attribute) return;
  if (value !== undefined && (!Number.isInteger(value) || value < 0)) return;
  const next: TypeParams = { ...(attribute.params ?? {}) };
  if (value === undefined) {
    delete next[key];
  } else {
    next[key] = value;
  }
  const params = Object.values(next).some((item) => item !== undefined) ? next : undefined;
  const current = attribute.params;
  if (!params && !current) return;
  updateAttribute(store, table, attributeId, { params });
}

/** Sets or clears the logical key role (primary / alternate / foreign). */
export function commitKeyRole(
  store: DiagramStore,
  table: Table,
  attributeId: string,
  value: string,
): void {
  const attribute = table.logical.attributes.find((item) => item.id === attributeId);
  if (!attribute) return;
  if (value === "") {
    updateAttribute(store, table, attributeId, { keyRole: undefined });
    return;
  }
  if (!KEY_ROLES.has(value)) return;
  updateAttribute(store, table, attributeId, {
    keyRole: value as LogicalAttribute["keyRole"],
  });
}

/** Marks the attribute as business-required or optional. */
export function commitRequired(
  store: DiagramStore,
  table: Table,
  attributeId: string,
  required: boolean,
): void {
  updateAttribute(store, table, attributeId, { required: required ? true : undefined });
}

/** Replaces the business value domain of an enum attribute. */
export function commitLogicalValues(
  store: DiagramStore,
  table: Table,
  attributeId: string,
  raw: string,
): void {
  const values = [
    ...new Set(
      raw
        .split(/[,，\n]/)
        .map((item) => item.trim())
        .filter((item) => item !== ""),
    ),
  ];
  const next = values.length > 0 ? values : undefined;
  const attribute = table.logical.attributes.find((item) => item.id === attributeId);
  if (!attribute) return;
  const current = attribute.values;
  if (next === undefined && current === undefined) return;
  if (
    next &&
    current &&
    next.length === current.length &&
    next.every((item, index) => item === current[index])
  ) {
    return;
  }
  updateAttribute(store, table, attributeId, { values: next });
}

/** Toggles NOT NULL on the physical column. */
export function commitNotNull(
  store: DiagramStore,
  table: Table,
  fieldId: FieldId,
  value: boolean,
): void {
  updatePhysical(store, table, fieldId, { notNull: value ? true : undefined });
}

/** Toggles UNIQUE on the physical column. */
export function commitUnique(
  store: DiagramStore,
  table: Table,
  fieldId: FieldId,
  value: boolean,
): void {
  updatePhysical(store, table, fieldId, { unique: value ? true : undefined });
}

/** Edits the DEFAULT expression of the physical column. */
export function commitDefault(
  store: DiagramStore,
  table: Table,
  fieldId: FieldId,
  raw: string,
): void {
  const field = table.fields.find((item) => item.id === fieldId);
  if (!field) return;
  const next = text(raw);
  if (String(field.default ?? "") === (next ?? "")) return;
  updatePhysical(store, table, fieldId, { default: next });
}

/** Edits the CHECK expression of the physical column. */
export function commitCheck(
  store: DiagramStore,
  table: Table,
  fieldId: FieldId,
  raw: string,
): void {
  const field = table.fields.find((item) => item.id === fieldId);
  if (!field) return;
  const next = text(raw);
  if ((field.check ?? "") === (next ?? "")) return;
  updatePhysical(store, table, fieldId, { check: next });
}

/** Edits the physical comment of the column. */
export function commitPhysicalComment(
  store: DiagramStore,
  table: Table,
  fieldId: FieldId,
  raw: string,
): void {
  const field = table.fields.find((item) => item.id === fieldId);
  if (!field) return;
  const next = text(raw);
  if ((field.comment ?? "") === (next ?? "")) return;
  updatePhysical(store, table, fieldId, { comment: next });
}
