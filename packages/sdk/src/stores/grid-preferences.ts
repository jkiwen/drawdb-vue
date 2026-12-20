import { computed } from "vue";
import type { useSettingsStore } from "./settings.ts";

/**
 * The grid is a persisted user preference, not per-editor transient state.
 * The toolbar toggles it and every editor instance applies the same values.
 */
export function useGridPreferences(settingsStore: ReturnType<typeof useSettingsStore>) {
  const showGrid = computed({
    get: () => settingsStore.settings.showGrid,
    set: (value: boolean) => settingsStore.update({ showGrid: value }),
  });
  const snapToGrid = computed({
    get: () => settingsStore.settings.snapToGrid,
    set: (value: boolean) => settingsStore.update({ snapToGrid: value }),
  });
  const gridSize = computed(() => settingsStore.settings.gridSize);
  return { showGrid, snapToGrid, gridSize };
}
