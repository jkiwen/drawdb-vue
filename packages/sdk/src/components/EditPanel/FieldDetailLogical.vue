<script setup lang="ts">
import { computed, reactive, watch } from "vue";
import {
  BUILTIN_FAMILIES,
  findDomainInScope,
  scopeWithDiagram,
} from "@drawdb/core";
import type {
  DatabaseType,
  LogicalAttribute,
  ParamSpec,
  Table,
  TypeParamKey,
} from "@drawdb/core";
import { t } from "../../i18n/index.ts";
import styles from "./edit-panel.module.css";
import { useDiagramStore } from "../../stores/diagram.ts";
import { useTypeScopeStore } from "../../stores/type-scope.ts";
import { commitLogicalName } from "./edit-actions.ts";
import {
  commitKeyRole,
  commitLogicalDescription,
  commitLogicalParam,
  commitLogicalType,
  commitLogicalValues,
  commitRequired,
} from "./field-detail-actions.ts";

/**
 * Logical half of the single-field detail panel (design section 4.1):
 * name, description, family/domain with its parameter overrides, key role,
 * business-required flag and business value domain. Every edit writes the
 * logical attribute only.
 */
const props = defineProps<{
  table: Table;
  attribute: LogicalAttribute;
  database: DatabaseType;
}>();

const store = useDiagramStore();
const typeScope = useTypeScopeStore();

const typeRef = computed(() => props.attribute.logicalType);
const domain = computed(() => {
  const ref = typeRef.value;
  if (!("domainId" in ref) || ref.domainId === undefined) return undefined;
  return findDomainInScope(
    scopeWithDiagram(typeScope.getSnapshot(), store.diagram),
    String(ref.domainId),
  );
});
const family = computed(() => {
  const ref = typeRef.value;
  const id = "family" in ref && ref.family !== undefined ? ref.family : domain.value?.family;
  return (
    typeScope.families.find((item) => item.id === id) ??
    BUILTIN_FAMILIES.find((item) => item.id === id)
  );
});
const familyValue = computed(() => {
  const ref = typeRef.value;
  return "domainId" in ref && ref.domainId !== undefined
    ? `domain:${String(ref.domainId)}`
    : "family" in ref
      ? (ref.family ?? "")
      : "";
});
const domainOptions = computed(() => {
  const scope = scopeWithDiagram(typeScope.getSnapshot(), store.diagram);
  const found = new Map<string, { id: string; name: string }>();
  for (const level of ["diagram", "workspace", "application"] as const) {
    for (const item of Object.values(scope[level].domains ?? {})) {
      if (!found.has(item.name)) found.set(item.name, { id: item.id, name: item.name });
    }
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
});
const familyOptions = computed(() =>
  typeScope.families.length > 0 ? typeScope.families : BUILTIN_FAMILIES,
);
const params = computed<ParamSpec[]>(() => family.value?.params ?? []);

// Parameter inputs keep a local draft while the user types. The committed
// value stays in the diagram store until `change` proves the draft valid.
const paramDrafts = reactive<Record<string, string>>({});
const paramErrors = reactive<Record<string, string>>({});

function paramValue(key: TypeParamKey): string {
  const value = props.attribute.params?.[key];
  return value === undefined ? "" : String(value);
}

/** Re-seeds every local draft and clears errors from the committed attribute. */
function resetParamDrafts(): void {
  for (const key of Object.keys(paramErrors)) delete paramErrors[key];
  for (const spec of params.value) paramDrafts[spec.key] = paramValue(spec.key);
}

// Switching field, type family, domain or a committed override makes the
// previous drafts obsolete; the inputs must show the new model value.
watch(
  () => [props.attribute.id, props.attribute.params, family.value?.id, domain.value?.id],
  resetParamDrafts,
  { immediate: true },
);

function paramDraft(key: TypeParamKey): string {
  return paramDrafts[key] ?? paramValue(key);
}

function onParamInput(key: TypeParamKey, event: Event): void {
  paramDrafts[key] = (event.target as HTMLInputElement).value;
  delete paramErrors[key];
}

function paramPlaceholder(spec: ParamSpec): string {
  const value =
    props.attribute.params?.[spec.key] ??
    family.value?.defaultParams?.[spec.key] ??
    domain.value?.params?.[spec.key] ??
    spec.default;
  return value === undefined ? "" : String(value);
}

function onLabel(event: Event): void {
  const value = (event.target as HTMLInputElement).value;
  // Reuse the pair-row commit so trimming and no-op rules stay identical.
  commitLogicalName(store, props.table, props.attribute.id, value);
}

function onDescription(event: Event): void {
  commitLogicalDescription(store, props.table, props.attribute.id, (event.target as HTMLTextAreaElement).value);
}

function onType(event: Event): void {
  const value = (event.target as HTMLSelectElement).value;
  commitLogicalType(
    store,
    props.table,
    props.attribute.id,
    value,
    familyOptions.value.map((item) => item.id),
  );
}

function onParam(key: TypeParamKey, spec: ParamSpec, event: Event): void {
  const input = event.target as HTMLInputElement;
  const raw = input.value.trim();
  if (raw === "") {
    commitLogicalParam(store, props.table, props.attribute.id, key, undefined);
    paramDrafts[key] = "";
    delete paramErrors[key];
    input.value = "";
    return;
  }
  const value = Number(raw);
  // Lengths and precisions are whole, non-negative counts (spec §3.2).
  if (
    !Number.isInteger(value) ||
    value < 0 ||
    (spec.min !== undefined && value < spec.min) ||
    (spec.max !== undefined && value > spec.max)
  ) {
    // Never leave an unsaved draft on screen: restore the committed value
    // and explain why the input was rejected instead of dropping it silently.
    const committed = paramValue(key);
    paramDrafts[key] = committed;
    input.value = committed;
    paramErrors[key] = t("edit_panel_param_invalid");
    return;
  }
  commitLogicalParam(store, props.table, props.attribute.id, key, value);
  paramDrafts[key] = String(value);
  delete paramErrors[key];
  input.value = String(value);
}

function onKeyRole(event: Event): void {
  commitKeyRole(store, props.table, props.attribute.id, (event.target as HTMLSelectElement).value);
}

function onRequired(event: Event): void {
  commitRequired(store, props.table, props.attribute.id, (event.target as HTMLInputElement).checked);
}

function onValues(event: Event): void {
  commitLogicalValues(store, props.table, props.attribute.id, (event.target as HTMLInputElement).value);
}
</script>

<template>
  <fieldset :class="styles['detail-side']" data-testid="field-detail-logical">
    <legend :class="styles['detail-side-title']">{{ t("edit_panel_logical_attribute") }}</legend>
    <label :class="styles['field']">
      <span>{{ t("name") }}</span>
      <input
        :class="styles['input']"
        data-testid="field-detail-logical-name"
        :value="props.attribute.name"
        @change="onLabel"
      />
    </label>
    <label :class="styles['field']">
      <span>{{ t("edit_panel_logical_type") }}</span>
      <select
        :class="styles['select']"
        data-testid="field-detail-logical-type"
        :value="familyValue"
        @change="onType"
      >
        <option v-for="item in familyOptions" :key="item.id" :value="item.id">
          {{ t(item.label) }}
        </option>
        <option
          v-for="item in domainOptions"
          :key="`domain-${item.id}`"
          :value="`domain:${item.id}`"
        >
          {{ t("edit_panel_domain_option", { name: item.name }) }}
        </option>
      </select>
    </label>
    <div v-if="params.length > 0" :class="styles['detail-params']" data-testid="field-detail-params">
      <label v-for="spec in params" :key="spec.key" :class="styles['field']">
        <span>{{ t(spec.label) }}</span>
        <input
          :class="styles['input']"
          type="number"
          :min="Math.max(0, spec.min ?? 0)"
          :max="spec.max"
          step="1"
          :placeholder="paramPlaceholder(spec)"
          :aria-invalid="paramErrors[spec.key] ? 'true' : undefined"
          :aria-describedby="paramErrors[spec.key] ? `field-detail-param-error-${spec.key}` : undefined"
          :data-testid="`field-detail-param-${spec.key}`"
          :value="paramDraft(spec.key)"
          @input="onParamInput(spec.key, $event)"
          @change="onParam(spec.key, spec, $event)"
        />
        <span
          v-if="paramErrors[spec.key]"
          :id="`field-detail-param-error-${spec.key}`"
          :class="[styles['error'], styles['field-error']]"
          role="alert"
          :data-testid="`field-detail-param-error-${spec.key}`"
        >{{ paramErrors[spec.key] }}</span>
      </label>
    </div>
    <label :class="styles['field']">
      <span>{{ t("edit_panel_logical_description") }}</span>
      <textarea
        :class="styles['input']"
        rows="2"
        data-testid="field-detail-logical-description"
        :value="props.attribute.description ?? ''"
        @change="onDescription"
      />
    </label>
    <div :class="styles['detail-params']">
      <label :class="styles['field']">
        <span>{{ t("edit_panel_key_role") }}</span>
        <select
          :class="styles['select']"
          data-testid="field-detail-key-role"
          :value="props.attribute.keyRole ?? ''"
          @change="onKeyRole"
        >
          <option value="">{{ t("edit_panel_key_none") }}</option>
          <option value="primary">{{ t("primary") }}</option>
          <option value="alternate">{{ t("edit_panel_key_alternate") }}</option>
          <option value="foreign">{{ t("foreign") }}</option>
        </select>
      </label>
      <label :class="styles['check']">
        <input
          type="checkbox"
          data-testid="field-detail-required"
          :checked="props.attribute.required === true"
          @change="onRequired"
        />
        <span>{{ t("edit_panel_required") }}</span>
      </label>
    </div>
    <label :class="styles['field']">
      <span>{{ t("values") }}</span>
      <input
        :class="styles['input']"
        data-testid="field-detail-values"
        :placeholder="t('edit_panel_values_hint')"
        :value="(props.attribute.values ?? []).join(', ')"
        @change="onValues"
      />
    </label>
  </fieldset>
</template>
