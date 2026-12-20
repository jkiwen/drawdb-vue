import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import {
  EDITOR_SHORTCUTS,
  LANGUAGES,
  SETTINGS_STORAGE_KEY,
  setLocale,
  t,
  useSettingsStore,
} from "@drawdb/vue-sdk";
import PreferencesDialog from "./PreferencesDialog.vue";
import { naive } from "../../../../scripts/naive-ui-mock.mjs";

function mountDialog() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(PreferencesDialog, { global: { plugins: [pinia, naive] } });
  return { wrapper, settings: useSettingsStore() };
}

function stored(): Record<string, unknown> {
  return JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "{}") as Record<string, unknown>;
}

function optionValues(wrapper: ReturnType<typeof mountDialog>["wrapper"], testid: string): string[] {
  return wrapper
    .get(`[data-testid="${testid}"]`)
    .findAll("option")
    .map((option) => (option.element as HTMLOptionElement).value);
}

beforeEach(() => {
  localStorage.clear();
  setLocale("en");
});

afterEach(() => {
  setLocale("en");
});

describe("application preferences dialog", () => {
  it("shows every application-level preference as a live control", () => {
    const { wrapper, settings } = mountDialog();
    assert.equal(wrapper.get("h2").text(), t("settings"));
    for (const testid of [
      "pref-theme",
      "pref-language",
      "pref-font-size",
      "pref-database",
      "pref-show-grid",
      "pref-snap-to-grid",
      "pref-grid-size",
      "pref-auto-save",
      "pref-auto-save-interval",
    ]) {
      assert.equal(wrapper.find(`[data-testid="${testid}"]`).exists(), true, testid);
    }
    assert.equal((wrapper.get('[data-testid="pref-theme"]').element as HTMLSelectElement).value, "light");
    assert.equal((wrapper.get('[data-testid="pref-font-size"]').element as HTMLSelectElement).value, "14");
    assert.equal((wrapper.get('[data-testid="pref-grid-size"]').element as HTMLSelectElement).value, "10");
    assert.equal((wrapper.get('[data-testid="pref-auto-save-interval"]').element as HTMLInputElement).value, "5000");
    assert.equal(settings.settings.theme, "light");
    assert.deepEqual(optionValues(wrapper, "pref-theme"), ["light", "dark", "auto"]);
    assert.equal(optionValues(wrapper, "pref-database").includes("postgres"), true);
    assert.equal(optionValues(wrapper, "pref-language").length, LANGUAGES.length);
  });

  it("persists theme, database, font and grid selections immediately", async () => {
    const { wrapper, settings } = mountDialog();
    await wrapper.get('[data-testid="pref-theme"]').setValue("auto");
    await wrapper.get('[data-testid="pref-database"]').setValue("postgres");
    await wrapper.get('[data-testid="pref-font-size"]').setValue("18");
    await wrapper.get('[data-testid="pref-grid-size"]').setValue("40");
    assert.equal(settings.settings.theme, "auto");
    assert.equal(settings.settings.defaultDatabase, "postgres");
    assert.equal(settings.settings.fontSize, 18);
    assert.equal(settings.settings.gridSize, 40);
    const persisted = stored();
    assert.equal(persisted.theme, "auto");
    assert.equal(persisted.defaultDatabase, "postgres");
    assert.equal(persisted.fontSize, 18);
    assert.equal(persisted.gridSize, 40);
  });

  it("toggles grid, snapping and auto-save, and normalizes the interval", async () => {
    const { wrapper, settings } = mountDialog();
    const switches = wrapper.findAllComponents({ name: "NSwitch" });
    assert.equal(switches.length, 3);
    const original = [
      settings.settings.showGrid,
      settings.settings.snapToGrid,
      settings.settings.autoSave,
    ];
    for (let at = 0; at < 3; at += 1) {
      switches[at]!.vm.$emit("update:value", !original[at]);
      await wrapper.vm.$nextTick();
    }
    assert.equal(settings.settings.showGrid, !original[0]);
    assert.equal(settings.settings.snapToGrid, !original[1]);
    assert.equal(settings.settings.autoSave, !original[2]);
    assert.equal(stored().showGrid, !original[0]);
    assert.equal(stored().autoSave, !original[2]);

    const interval = wrapper.get('[data-testid="pref-auto-save-interval"]');
    await interval.setValue("7500");
    assert.equal(settings.settings.autoSaveIntervalMs, 7500);
    await interval.setValue("0");
    assert.equal(settings.settings.autoSaveIntervalMs, 5000);
  });

  it("bounds the auto-save interval and shows the effective value after invalid input", async () => {
    const { wrapper, settings } = mountDialog();
    const interval = wrapper.get('[data-testid="pref-auto-save-interval"]');
    assert.equal(interval.attributes("min"), "500");
    assert.equal(interval.attributes("max"), "60000");

    await interval.setValue("500");
    assert.equal(settings.settings.autoSaveIntervalMs, 500);
    assert.equal(stored().autoSaveIntervalMs, 500);
    assert.equal((interval.element as HTMLInputElement).value, "500");

    await interval.setValue("60000");
    assert.equal(settings.settings.autoSaveIntervalMs, 60000);
    assert.equal(stored().autoSaveIntervalMs, 60000);

    await interval.setValue("750.4");
    assert.equal(settings.settings.autoSaveIntervalMs, 750);
    assert.equal(stored().autoSaveIntervalMs, 750);
    assert.equal((interval.element as HTMLInputElement).value, "750");

    for (const invalid of ["1", "499", "60001", "0", ""]) {
      await interval.setValue("2500");
      assert.equal(settings.settings.autoSaveIntervalMs, 2500);
      await interval.setValue(invalid);
      assert.equal(settings.settings.autoSaveIntervalMs, 5000, `value ${invalid}`);
      assert.equal(stored().autoSaveIntervalMs, 5000, `value ${invalid}`);
      assert.equal((interval.element as HTMLInputElement).value, "5000", `value ${invalid}`);
    }
  });

  it("restores the default auto-save interval on reset", async () => {
    const { wrapper, settings } = mountDialog();
    const interval = wrapper.get('[data-testid="pref-auto-save-interval"]');
    await interval.setValue("60000");
    assert.equal(settings.settings.autoSaveIntervalMs, 60000);

    settings.reset();
    await wrapper.vm.$nextTick();
    assert.equal(settings.settings.autoSaveIntervalMs, 5000);
    assert.equal(stored().autoSaveIntervalMs, 5000);
    assert.equal((interval.element as HTMLInputElement).value, "5000");
  });

  it("switches language through the SDK locale and persists it", async () => {
    const { wrapper, settings } = mountDialog();
    const other = LANGUAGES.find((language) => language.code !== "en");
    assert.ok(other);
    await wrapper.get('[data-testid="pref-language"]').setValue(other.code);
    assert.equal(settings.settings.language, other.code);
    assert.equal(stored().language, other.code);
    assert.equal(t("settings"), wrapper.get("h2").text());
    assert.notEqual(t("settings"), "Settings");
  });

  it("offers a persisted custom typography or grid value beside the presets", () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ fontSize: 15, gridSize: 33 }),
    );
    const { wrapper } = mountDialog();
    assert.deepEqual(optionValues(wrapper, "pref-font-size"), ["12", "14", "15", "16", "18"]);
    assert.deepEqual(optionValues(wrapper, "pref-grid-size"), ["5", "10", "20", "33", "40"]);
  });

  it("shows the real editor shortcuts as a read-only reference list", () => {
    const { wrapper } = mountDialog();
    const keys = wrapper.findAll('[data-testid="pref-shortcut-keys"]');
    assert.equal(keys.length, EDITOR_SHORTCUTS.length);
    assert.deepEqual(
      keys.map((key) => key.attributes("data-shortcut")),
      EDITOR_SHORTCUTS.map((shortcut) => shortcut.id),
    );
    for (const key of keys) assert.ok(key.text().trim().length > 0);
    const section = wrapper.get('[data-testid="pref-shortcuts"]');
    assert.equal(section.findAll("input, select, button").length, 0);
    assert.equal(
      wrapper.get('[data-testid="pref-shortcuts-readonly"]').text(),
      t("pref_shortcuts_readonly"),
    );
  });
});
