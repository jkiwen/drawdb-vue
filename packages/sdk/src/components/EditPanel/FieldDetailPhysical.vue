<script setup lang="ts">
import { computed } from "vue";
import type { DatabaseType, Field, PhysicalSpec, Table } from "@drawdb/core";
import { t } from "../../i18n/index.ts";
import styles from "./edit-panel.module.css";
import { useDiagramStore } from "../../stores/diagram.ts";
import { commitPhysicalName, commitPhysicalType } from "./edit-actions.ts";
import { sourceKey } from "./edit-panel-groups.ts";
import {
  commitCheck,
  commitDefault,
  commitNotNull,
  commitPhysicalComment,
  commitUnique,
} from "./field-detail-actions.ts";
import TypeCombobox from "./TypeCombobox.vue";

/**
 * Physical half of the single-field detail panel (design section 4.1): the
 * column name, the physical type combobox, NOT NULL / UNIQUE / CHECK /
 * DEFAULT and the source marker of the type. Edits go through
 * `updateField` only. In the logical view layer the physical values are
 * read-only, exactly like the physical half of a pair card.
 */
const props = defineProps<{
  table: Table;
  field: Field;
  database: DatabaseType;
  logicalView: boolean;
}>();

const store = useDiagramStore();

const typeSummary = computed(() => {
  const spec = props.field.fieldType;
  const params = [spec.length, spec.precision, spec.scale].filter(
    (value) => value !== undefined,
  );
  return `${spec.type}${params.length ? `(${params.join(",")})` : ""}`;
});

function onName(event: Event): void {
  commitPhysicalName(store, props.table, props.field.id, (event.target as HTMLInputElement).value);
}

function onType(spec: PhysicalSpec): void {
  commitPhysicalType(store, props.table, props.field.id, spec);
}

function onNotNull(event: Event): void {
  commitNotNull(store, props.table, props.field.id, (event.target as HTMLInputElement).checked);
}

function onUnique(event: Event): void {
  commitUnique(store, props.table, props.field.id, (event.target as HTMLInputElement).checked);
}

function onDefault(event: Event): void {
  commitDefault(store, props.table, props.field.id, (event.target as HTMLInputElement).value);
}

function onCheck(event: Event): void {
  commitCheck(store, props.table, props.field.id, (event.target as HTMLInputElement).value);
}

function onComment(event: Event): void {
  commitPhysicalComment(store, props.table, props.field.id, (event.target as HTMLTextAreaElement).value);
}
</script>

<template>
  <fieldset :class="styles['detail-side']" data-testid="field-detail-physical">
    <legend :class="styles['detail-side-title']">{{ t("edit_panel_physical_column") }}</legend>
    <template v-if="props.logicalView">
      <div :class="styles['field']">
        <span>{{ t("name") }}</span>
        <span :class="styles['readonly-value']" data-testid="field-detail-physical-name-readonly">{{ props.field.name }}</span>
      </div>
      <div :class="styles['field']">
        <span>{{ t("edit_panel_physical_type") }}</span>
        <span :class="styles['readonly-value']" data-testid="field-detail-physical-type-readonly">{{ typeSummary }}</span>
      </div>
    </template>
    <template v-else>
      <label :class="styles['field']">
        <span>{{ t("name") }}</span>
        <input
          :class="styles['input']"
          data-testid="field-detail-physical-name"
          :value="props.field.name"
          @change="onName"
        />
      </label>
      <div :class="styles['field']">
        <span>{{ t("edit_panel_physical_type") }}</span>
        <TypeCombobox
          :database="props.database"
          :spec="props.field.fieldType"
          testid="field-detail-physical-type"
          @commit="onType"
        />
      </div>
    </template>
    <div :class="styles['detail-flags']">
      <label :class="styles['check']">
        <input
          type="checkbox"
          data-testid="field-detail-not-null"
          :checked="props.field.notNull === true"
          :disabled="props.logicalView"
          @change="onNotNull"
        />
        <span>{{ t("not_null") }}</span>
      </label>
      <label :class="styles['check']">
        <input
          type="checkbox"
          data-testid="field-detail-unique"
          :checked="props.field.unique === true"
          :disabled="props.logicalView"
          @change="onUnique"
        />
        <span>{{ t("unique") }}</span>
      </label>
    </div>
    <label v-if="!props.logicalView" :class="styles['field']">
      <span>{{ t("default") }}</span>
      <input
        :class="styles['input']"
        data-testid="field-detail-default"
        :value="String(props.field.default ?? '')"
        @change="onDefault"
      />
    </label>
    <span v-else-if="props.field.default !== undefined" :class="styles['readonly-value']">{{ t("default") }}: {{ props.field.default }}</span>
    <label v-if="!props.logicalView" :class="styles['field']">
      <span>{{ t("check") }}</span>
      <input
        :class="styles['input']"
        data-testid="field-detail-check"
        :value="props.field.check ?? ''"
        @change="onCheck"
      />
    </label>
    <span v-else-if="props.field.check" :class="styles['readonly-value']">{{ t("check") }}: {{ props.field.check }}</span>
    <label v-if="!props.logicalView" :class="styles['field']">
      <span>{{ t("edit_panel_physical_comment") }}</span>
      <textarea
        :class="styles['input']"
        rows="2"
        data-testid="field-detail-physical-comment"
        :value="props.field.comment ?? ''"
        @change="onComment"
      />
    </label>
    <div :class="styles['detail-source']">
      <span>{{ t("edit_panel_source") }}</span>
      <span
        :class="styles['badge-source']"
        data-testid="field-detail-source"
        :title="t(sourceKey(props.field.fieldTypeSource))"
      >{{ t(sourceKey(props.field.fieldTypeSource)) }}</span>
    </div>
  </fieldset>
</template>
