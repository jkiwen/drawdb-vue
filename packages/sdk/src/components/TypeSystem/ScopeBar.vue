<script setup lang="ts">
import type { TypeScopeLevel } from "@drawdb/core";

import styles from "./type-system.module.css";
import { t } from "../../i18n/index.ts";
import { SCOPE_LEVELS, scopeLabelKey } from "../../stores/type-scope-model.ts";

defineProps<{ level: TypeScopeLevel }>();

const emit = defineEmits<{
  select: [level: TypeScopeLevel];
  reset: [];
}>();
</script>

<template>
  <div :class="styles.scopeBar">
    <div :class="styles.scopeRow">
      <span :class="styles.scopeLabel">{{ t("type_system_scope") }}</span>
      <div :class="styles.scopeOptions" role="group" :aria-label="t('type_system_scope')" data-testid="type-system-scope-bar">
        <button
          v-for="item in SCOPE_LEVELS"
          :key="item"
          type="button"
          :class="[styles.scopeButton, level === item && styles.scopeButtonOn]"
          :aria-pressed="level === item"
          :data-testid="`type-system-scope-${item}`"
          @click="emit('select', item)"
        >
          {{ t(scopeLabelKey(item)) }}
        </button>
      </div>
      <button
        type="button"
        :class="styles.linkButton"
        :data-testid="`type-system-reset-scope-${level}`"
        @click="emit('reset')"
      >
        {{ t("clear") }}
      </button>
    </div>
    <p :class="styles.scopeHint" data-testid="type-system-scope-hint">{{ t("type_system_scope_hint") }}</p>
  </div>
</template>
