<script setup lang="ts">
import { computed, ref } from "vue";
import type { DatabaseType, FieldId, Table } from "@drawdb/core";
import { t } from "../../i18n/index.ts";
import { useDiagramStore } from "../../stores/diagram.ts";
import { useUIStore } from "../../stores/ui.ts";
import styles from "./edit-panel.module.css";
import { buildFieldRows, fieldOverview } from "./edit-panel-model.ts";
import {
  addFieldPair,
  commitLogicalFamily,
  commitLogicalName,
  commitPhysicalName,
  commitPhysicalType,
  removeFieldPair,
} from "./edit-actions.ts";
import FieldPairRow from "./FieldPairRow.vue";

/**
 * The field grid of a single selected table (design section 4.2): the
 * overview bar and one paired row per field — logical attribute and
 * physical column side by side. Adding and removing a field always
 * touches both layers at once. The table-level names and descriptions
 * live in TableBasics, one group above.
 */
const props = defineProps<{
  table: Table;
  database: DatabaseType;
  logicalView: boolean;
  focusFieldId?: FieldId;
}>();

const store = useDiagramStore();
const ui = useUIStore();

const rows = computed(() => buildFieldRows(props.table, props.database));
const overview = computed(() => fieldOverview(rows.value));

/**
 * R15 information-density control: physical columns fold for the whole
 * table (default expanded), never one row at a time. The logical half of
 * every pair card stays visible and editable while they are folded.
 */
const physicalCollapsed = ref(false);
const physicalToggleLabel = computed(() =>
  t(
    physicalCollapsed.value
      ? "edit_panel_show_physical_columns"
      : "edit_panel_hide_physical_columns",
  ),
);

/** Selects the field of a pair card so its detail panel opens. */
function onSelect(row: (typeof rows.value)[number]): void {
  const field = row.field;
  if (!field) return;
  const tableId = String(props.table.id);
  const alreadySelected = ui.selectedFields.some(
    (selected) =>
      String(selected.tableId) === tableId &&
      String(selected.fieldId) === String(field.id),
  );
  if (!alreadySelected) ui.selectField(tableId, String(field.id));
}

/**
 * The overview bar is the door to the diagnostics of the table (design
 * section 4.2): a click opens the issues tab of the bottom panel, the same
 * path the validate command takes, so the user lands on the alerts that
 * carry this table or one of its fields as their target.
 */
function jumpToDiagnostics(): void {
  ui.setActiveTab("issues");
}

function onRemove(row: (typeof rows.value)[number]): void {
  removeFieldPair(store, props.table, row);
}

/** Adds or drops one column of the primary key of the table. */
function onCommitPrimary(fieldId: FieldId, on: boolean): void {
  const primary = props.table.primaryKey;
  const current = (primary?.columns ?? []).map((column) => column.fieldId);
  const next = on
    ? [...current, fieldId]
    : current.filter((id) => String(id) !== String(fieldId));
  store.setPrimaryColumns(
    props.table.id,
    next.map((id) => ({ fieldId: id })),
    primary?.name ?? "PRIMARY",
  );
}
</script>

<template>
  <div data-testid="table-editor">
    <div :class="styles['field-tools']">
      <button
        type="button"
        :class="styles.overview"
        data-testid="field-overview"
        :title="t('edit_panel_fields_overview_hint')"
        @click="jumpToDiagnostics"
      >
        {{ overview.text }}
      </button>
      <button
        type="button"
        :class="styles['physical-toggle']"
        data-testid="toggle-physical-columns"
        :aria-expanded="physicalCollapsed ? 'false' : 'true'"
        :aria-label="physicalToggleLabel"
        :title="physicalToggleLabel"
        @click="physicalCollapsed = !physicalCollapsed"
      >{{ physicalToggleLabel }}</button>
    </div>
    <div :class="styles.scroll" data-testid="field-grid">
      <div :class="styles.rows" data-testid="field-rows">
        <FieldPairRow
          v-for="row in rows"
          :key="row.key"
          :table="props.table"
          :row="row"
          :database="props.database"
          :logical-view="props.logicalView"
          :physical-collapsed="physicalCollapsed"
          :focused="row.field?.id !== undefined && String(row.field.id) === String(props.focusFieldId)"
          @select="onSelect(row)"
          @commit-logical-name="(id, value) => commitLogicalName(store, props.table, id, value)"
          @commit-logical-family="(id, family) => commitLogicalFamily(store, props.table, id, family)"
          @commit-physical-name="(id, value) => commitPhysicalName(store, props.table, id, value)"
          @commit-physical-type="(id, spec) => commitPhysicalType(store, props.table, id, spec)"
          @commit-primary="onCommitPrimary"
          @remove="onRemove(row)"
        />
      </div>
    </div>
    <div style="padding: 6px 0">
      <button
        type="button"
        :class="styles['link-button']"
        data-testid="add-field"
        @click="addFieldPair(store, props.table)"
      >
        + {{ t("edit_panel_add_field") }}
      </button>
    </div>
  </div>
</template>
