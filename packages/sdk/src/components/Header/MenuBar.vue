<script setup lang="ts">
import { NButton, NDropdown } from "naive-ui";
import { computed, ref, type PropType } from "vue";
import { t } from "../../i18n/index.ts";
import { DEFAULT_MENU_GROUPS } from "./types.ts";
import type { MenuBarGroup } from "./types.ts";

/**
 * The menu bar of the editor.
 *
 * The entries are described by the `groups` property, the component itself
 * only reports the selected entry through the `select` event. The labels of
 * the groups and of the entries are i18n keys, resolved here, so that the
 * menu follows the language of the editor.
 */
const props = defineProps({
  groups: {
    type: Array as PropType<MenuBarGroup[]>,
    default: () => DEFAULT_MENU_GROUPS,
  },
});

const emit = defineEmits<{
  (event: "select", key: string): void;
}>();

const bar = ref<HTMLElement | null>(null);

const localizedGroups = computed(() =>
  props.groups.map((group) => ({
    ...group,
    label: t(group.label),
    items: group.items.map((item) => ({ ...item, label: t(item.label) })),
  })),
);

function onSelect(groupKey: string, itemKey: string): void {
  emit("select", `${groupKey}:${itemKey}`);
  // A dropdown item is removed with the menu. Hand focus back to the button
  // that opened it before a dialog captures the return target.
  bar.value
    ?.querySelector<HTMLElement>(`[data-testid="menu-${groupKey}"]`)
    ?.focus({ preventScroll: true });
}
</script>

<template>
  <nav ref="bar" data-testid="menu-bar" class="menu-bar">
    <NDropdown
      v-for="group in localizedGroups"
      :key="group.key"
      trigger="click"
      :options="group.items"
      @select="onSelect(group.key, $event)"
    >
      <NButton
        text
        size="small"
        :data-testid="`menu-${group.key}`"
        class="menu-bar__entry"
      >
        {{ group.label }}
      </NButton>
    </NDropdown>
  </nav>
</template>

<style scoped>
.menu-bar {
  display: flex;
  align-items: center;
  /* Eight pixels between the entries, so that the pointer never has to hit
     two targets at once. */
  gap: var(--ddb-space-2);
  flex: none;
}

.menu-bar__entry {
  font-weight: 500;
  font-size: var(--ddb-text-body);
  height: var(--ddb-hit-target);
  padding: 0 var(--ddb-space-2);
  border-radius: var(--ddb-radius-md);
  color: var(--ddb-text);
  transition:
    background-color var(--ddb-duration-fast) var(--ddb-easing),
    color var(--ddb-duration-fast) var(--ddb-easing);
}

.menu-bar__entry:hover {
  background: var(--ddb-surface-hover);
}
</style>
