<script setup lang="ts">
import { computed } from "vue";
import { NSelect, NSwitch } from "naive-ui";
import {
  AUTO_SAVE_INTERVAL_MAX,
  AUTO_SAVE_INTERVAL_MIN,
  FONT_SIZE_OPTIONS,
  GRID_SIZE_OPTIONS,
  LANGUAGES,
  normalizeAutoSaveInterval,
  setLocale,
  t,
  useSettingsStore,
  type DrawDBSettings,
  type ThemeMode,
} from "@drawdb/vue-sdk";
import ShortcutReference from "./ShortcutReference.vue";

/**
 * The application-wide preferences (ruling Q7).
 *
 * Everything here is application level: the same choices apply to every
 * diagram, and the settings store persists them. A change is written as it is
 * made, so the dialog has no Save button to forget. The app shell watches the
 * store to apply theme, typography and locale immediately.
 */
const settings = useSettingsStore();

const themeOptions = computed(() => [
  { label: t("light"), value: "light" },
  { label: t("dark"), value: "dark" },
  { label: t("pref_auto"), value: "auto" },
]);

const databaseOptions = computed(() => [
  { label: "MySQL", value: "mysql" },
  { label: "PostgreSQL", value: "postgres" },
  { label: "SQLite", value: "sqlite" },
  { label: "MariaDB", value: "mariadb" },
  { label: "SQL Server", value: "mssql" },
  { label: "Oracle SQL", value: "oraclesql" },
  { label: "Generic", value: "generic" },
]);

const languageOptions = computed(() =>
  LANGUAGES.map((language) => ({
    value: language.code,
    label:
      language.nativeName === language.name
        ? language.nativeName
        : `${language.nativeName} · ${language.name}`,
  })),
);

/** The standard choices plus a persisted custom value, sorted ascending. */
function withCurrent(options: readonly number[], current: number): number[] {
  return [...new Set([...options, current])].sort((a, b) => a - b);
}
const fontSizes = computed(() =>
  withCurrent(FONT_SIZE_OPTIONS, settings.settings.fontSize),
);
const gridSizes = computed(() =>
  withCurrent(GRID_SIZE_OPTIONS, settings.settings.gridSize),
);

function setTheme(value: ThemeMode): void {
  settings.update({ theme: value });
}

function setDatabase(value: string): void {
  settings.update({ defaultDatabase: value as DrawDBSettings["defaultDatabase"] });
}

function setAutoSave(value: boolean): void {
  settings.update({ autoSave: value });
}

function setIntervalMs(event: Event): void {
  const input = event.target as HTMLInputElement;
  const next = normalizeAutoSaveInterval(Number(input.value));
  settings.update({ autoSaveIntervalMs: next });
  // The store may keep its previous value (already normalized), in which case
  // Vue does not patch the DOM input. Show the effective interval explicitly.
  input.value = String(next);
}

function setLanguage(event: Event): void {
  const language = (event.target as HTMLSelectElement).value;
  settings.update({ language });
  setLocale(language);
}

function setFontSize(event: Event): void {
  settings.update({ fontSize: Number((event.target as HTMLSelectElement).value) });
}

function setGridSize(event: Event): void {
  settings.update({ gridSize: Number((event.target as HTMLSelectElement).value) });
}
</script>

<template>
  <div class="preferences" data-testid="preferences">
    <h2 class="preferences__title">{{ t("settings") }}</h2>

    <label class="preferences__row">
      <span>{{ t("theme") }}</span>
      <NSelect
        :value="settings.settings.theme"
        :options="themeOptions"
        data-testid="pref-theme"
        @update:value="(value: ThemeMode) => setTheme(value)"
      />
    </label>

    <label class="preferences__row">
      <span>{{ t("language") }}</span>
      <select
        class="preferences__select"
        :value="settings.settings.language"
        data-testid="pref-language"
        @change="setLanguage"
      >
        <option v-for="language in languageOptions" :key="language.value" :value="language.value">
          {{ language.label }}
        </option>
      </select>
    </label>

    <label class="preferences__row">
      <span>{{ t("pref_font_size") }}</span>
      <select
        class="preferences__select"
        :value="settings.settings.fontSize"
        data-testid="pref-font-size"
        @change="setFontSize"
      >
        <option v-for="size in fontSizes" :key="size" :value="size">{{ size }} px</option>
      </select>
    </label>

    <label class="preferences__row">
      <span>{{ t("pref_default_database") }}</span>
      <NSelect
        :value="settings.settings.defaultDatabase"
        :options="databaseOptions"
        data-testid="pref-database"
        @update:value="setDatabase"
      />
    </label>

    <label class="preferences__row">
      <span>{{ t("show_grid") }}</span>
      <NSwitch
        :value="settings.settings.showGrid"
        data-testid="pref-show-grid"
        @update:value="(value: boolean) => settings.update({ showGrid: value })"
      />
    </label>

    <label class="preferences__row">
      <span>{{ t("snap_to_grid") }}</span>
      <NSwitch
        :value="settings.settings.snapToGrid"
        data-testid="pref-snap-to-grid"
        @update:value="(value: boolean) => settings.update({ snapToGrid: value })"
      />
    </label>

    <label class="preferences__row">
      <span>{{ t("pref_grid_size") }}</span>
      <select
        class="preferences__select"
        :value="settings.settings.gridSize"
        data-testid="pref-grid-size"
        @change="setGridSize"
      >
        <option v-for="size in gridSizes" :key="size" :value="size">{{ size }} px</option>
      </select>
    </label>

    <label class="preferences__row">
      <span>{{ t("autosave") }}</span>
      <NSwitch
        :value="settings.settings.autoSave"
        data-testid="pref-auto-save"
        @update:value="setAutoSave"
      />
    </label>

    <label class="preferences__row">
      <span>{{ t("pref_auto_save_interval") }}</span>
      <input
        class="preferences__number"
        type="number"
        :min="AUTO_SAVE_INTERVAL_MIN"
        :max="AUTO_SAVE_INTERVAL_MAX"
        step="500"
        :value="settings.settings.autoSaveIntervalMs"
        data-testid="pref-auto-save-interval"
        @change="setIntervalMs"
      />
    </label>

    <ShortcutReference />
  </div>
</template>

<style scoped>
.preferences {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(420px, 86vw);
  min-width: 0;
}

.preferences__title {
  margin: 0;
  font-size: 15px;
}

.preferences__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  font-size: 13px;
  color: var(--text);
}

.preferences__select,
.preferences__number {
  min-height: 28px;
  padding: 3px 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
}

.preferences__select {
  width: 180px;
  max-width: 58%;
}

.preferences__number {
  width: 96px;
}

</style>
