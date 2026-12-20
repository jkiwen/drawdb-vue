<script setup lang="ts">
import { computed } from "vue";
import type { DatabaseType, FieldId, Table } from "@drawdb/core";
import { t } from "../../i18n/index.ts";
import styles from "./edit-panel.module.css";
import { buildFieldRows } from "./edit-panel-model.ts";
import FieldDetailLogical from "./FieldDetailLogical.vue";
import FieldDetailPhysical from "./FieldDetailPhysical.vue";

/**
 * Independent detail panel of a single selected field (design section 4.1,
 * "单个字段"). It sits above the table groups and pairs the logical attribute
 * with its physical column. Selecting a field on the canvas, in the outline
 * or in a pair card opens this panel; the pair card stays highlighted and
 * the fields group is expanded so both places point at the same field.
 */
const props = defineProps<{
  table: Table;
  fieldId: FieldId;
  database: DatabaseType;
  logicalView: boolean;
}>();

const row = computed(() =>
  buildFieldRows(props.table, props.database).find(
    (item) => item.field !== undefined && String(item.field.id) === String(props.fieldId),
  ),
);
</script>

<template>
  <section
    v-if="row && row.field"
    :class="styles['detail-panel']"
    data-testid="field-detail-panel"
    :data-field-id="String(props.fieldId)"
  >
    <header :class="styles['detail-head']">
      <span :class="styles['detail-head-title']">{{ t("field_details") }}</span>
      <span :class="styles['detail-head-name']">{{ row.field.name }}</span>
    </header>
    <div :class="styles['detail-grid']">
      <FieldDetailLogical
        v-if="row.attribute"
        :table="props.table"
        :attribute="row.attribute"
        :database="props.database"
      />
      <p v-else :class="styles['detail-missing']" data-testid="field-detail-logical-missing">
        {{ t("edit_panel_badge_physical_only") }}
      </p>
      <FieldDetailPhysical
        :table="props.table"
        :field="row.field"
        :database="props.database"
        :logical-view="props.logicalView"
      />
    </div>
  </section>
</template>
