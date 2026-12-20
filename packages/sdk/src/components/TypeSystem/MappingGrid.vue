<script setup lang="ts">
import type { DatabaseType, LogicalTypeFamily, TypeScopeLevel, TypeScopeSnapshot } from "@drawdb/core";
import { computed } from "vue";

import styles from "./type-system.module.css";
import { t } from "../../i18n/index.ts";
import { scopeLabelKey } from "../../stores/type-scope-model.ts";
import {
  DIALECTS,
  DIALECT_LABELS,
  familyKey,
  isMapped,
  mappingOrigin,
  mappingParamsOf,
  type ScopeOrigin,
} from "./type-system-model.ts";

const props = defineProps<{ family: LogicalTypeFamily; level: TypeScopeLevel; snapshot: TypeScopeSnapshot }>();

const emit = defineEmits<{
  change: [database: DatabaseType, type: string, params: Record<string, number>];
  clear: [database: DatabaseType];
}>();

const params = computed(() => mappingParamsOf(props.family));

function mappingOf(database: DatabaseType) {
  return props.family.mappings[database];
}

function originOf(database: DatabaseType): ScopeOrigin {
  return mappingOrigin(props.snapshot, props.level, props.family.id, database);
}

function isOverride(database: DatabaseType): boolean {
  return originOf(database) === props.level;
}

function originLabel(database: DatabaseType): string {
  const origin = originOf(database);
  return origin === "builtin" ? t("type_system_origin_builtin") : t(scopeLabelKey(origin));
}

function valueOf(database: DatabaseType, key: "length" | "precision" | "scale"): string {
  const value = mappingOf(database)?.params?.[key];
  return value === undefined ? "" : String(value);
}

function numberOrUndefined(value: string): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function commitType(database: DatabaseType, event: Event): void {
  const value = (event.target as HTMLInputElement).value.trim();
  emit("change", database, value, { ...(mappingOf(database)?.params ?? {}) });
}

function commitParam(
  database: DatabaseType,
  key: "length" | "precision" | "scale",
  event: Event,
): void {
  const next = { ...(mappingOf(database)?.params ?? {}) };
  const parsed = numberOrUndefined((event.target as HTMLInputElement).value);
  if (parsed === undefined) {
    delete next[key];
  } else {
    next[key] = parsed;
  }
  emit("change", database, mappingOf(database)?.type ?? "", next);
}
</script>

<template>
  <div :class="styles.grid" :data-testid="`type-system-grid-${family.id}`">
    <p :class="styles.hint">
      <strong>{{ t(familyKey(family)) }}</strong>
      <span :class="styles.id">{{ family.id }}</span>
    </p>
    <table :class="styles.table">
      <thead>
        <tr>
          <th>{{ t("type_system_dialect") }}</th>
          <th>{{ t("type_system_physical_type") }}</th>
          <th v-if="params.length">{{ t("type_param.length") }}</th>
          <th v-if="params.precision">{{ t("type_param.precision") }}</th>
          <th v-if="params.scale">{{ t("type_param.scale") }}</th>
          <th>{{ t("edit_panel_source") }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="database in DIALECTS" :key="database">
          <th scope="row">{{ DIALECT_LABELS[database] }}</th>
          <td>
            <input
              :class="styles.input"
              :data-testid="`type-system-type-${family.id}-${database}`"
              :value="mappingOf(database)?.type ?? ''"
              :placeholder="isMapped(family, database) ? '' : t('type_system_unmapped')"
              @change="commitType(database, $event)"
            />
          </td>
          <td v-if="params.length">
            <input
              :class="[styles.input, styles.number]"
              :data-testid="`type-system-length-${family.id}-${database}`"
              type="number"
              min="1"
              :value="valueOf(database, 'length')"
              @change="commitParam(database, 'length', $event)"
            />
          </td>
          <td v-if="params.precision">
            <input
              :class="[styles.input, styles.number]"
              :data-testid="`type-system-precision-${family.id}-${database}`"
              type="number"
              min="1"
              :value="valueOf(database, 'precision')"
              @change="commitParam(database, 'precision', $event)"
            />
          </td>
          <td v-if="params.scale">
            <input
              :class="[styles.input, styles.number]"
              :data-testid="`type-system-scale-${family.id}-${database}`"
              type="number"
              min="0"
              :value="valueOf(database, 'scale')"
              @change="commitParam(database, 'scale', $event)"
            />
          </td>
          <td :class="styles.sourceCell">
            <span
              :class="[styles.originBadge, isOverride(database) && styles.originOverride]"
              :data-testid="`type-system-origin-${family.id}-${database}`"
            >
              {{ originLabel(database) }}
            </span>
            <button
              v-if="isOverride(database)"
              type="button"
              :class="styles.linkButton"
              :data-testid="`type-system-clear-${family.id}-${database}`"
              @click="emit('clear', database)"
            >
              {{ t("clear") }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
