<script setup lang="ts">
import { computed } from "vue";
import { EDITOR_SHORTCUTS, formatShortcut, t } from "@drawdb/vue-sdk";

/**
 * The read-only reference of the shortcuts the editor really registers.
 * Both the labels and the bindings come from the SDK registry, so this list
 * cannot drift from the hotkeys that work.
 */
const shortcuts = computed(() =>
  EDITOR_SHORTCUTS.map((shortcut) => ({
    id: shortcut.id,
    keys: formatShortcut(shortcut.binding),
    label: t(shortcut.labelKey),
  })),
);
</script>

<template>
  <section class="shortcuts" aria-labelledby="preferences-shortcuts-title">
    <h3 id="preferences-shortcuts-title" class="shortcuts__title">{{ t("shortcuts") }}</h3>
    <ul class="shortcuts__list" data-testid="pref-shortcuts">
      <li v-for="shortcut in shortcuts" :key="shortcut.id" class="shortcuts__row">
        <span>{{ shortcut.label }}</span>
        <kbd class="shortcuts__keys" data-testid="pref-shortcut-keys" :data-shortcut="shortcut.id">
          {{ shortcut.keys }}
        </kbd>
      </li>
    </ul>
    <p class="shortcuts__note" data-testid="pref-shortcuts-readonly">
      {{ t("pref_shortcuts_readonly") }}
    </p>
  </section>
</template>

<style scoped>
.shortcuts {
  padding-top: 10px;
  border-top: 1px solid var(--border);
}

.shortcuts__title {
  margin: 0 0 6px;
  font-size: 13px;
}

.shortcuts__list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
}

.shortcuts__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.shortcuts__keys {
  padding: 1px 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface-muted);
  color: var(--text);
  font: 12px ui-monospace, SFMono-Regular, Consolas, monospace;
  white-space: nowrap;
}

.shortcuts__note {
  margin: 8px 0 0;
  color: var(--muted);
  font-size: var(--text-meta);
}
</style>
