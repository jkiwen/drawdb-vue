import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import { createPinia, setActivePinia } from "pinia";
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  readPersistedSettings,
  useSettingsStore,
} from "./settings.ts";
import { useUIStore } from "./ui.ts";

describe("settings store panel preferences", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it("defaults the panel sizes and states", () => {
    assert.equal(DEFAULT_SETTINGS.panelLeftWidth, 280);
    assert.equal(DEFAULT_SETTINGS.panelRightWidth, 464);
    assert.equal(DEFAULT_SETTINGS.panelLeftCollapsed, false);
    assert.equal(DEFAULT_SETTINGS.panelRightCollapsed, false);
  });

  it("persists a panel preference into the local storage", () => {
    const store = useSettingsStore();
    store.update({ panelLeftWidth: 300, panelRightCollapsed: true });
    const stored = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY)!);
    assert.equal(stored.panelLeftWidth, 300);
    assert.equal(stored.panelRightCollapsed, true);
  });

  it("reads a persisted panel preference on startup", () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ panelLeftWidth: 250, panelLeftCollapsed: true }),
    );
    const store = useSettingsStore();
    assert.equal(store.settings.panelLeftWidth, 250);
    assert.equal(store.settings.panelLeftCollapsed, true);
    assert.equal(store.settings.panelRightWidth, 464);
  });

  it("reports only the persisted keys, without the defaults", () => {
    assert.deepEqual(readPersistedSettings(), {});
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ panelRightWidth: 360 }),
    );
    assert.deepEqual(readPersistedSettings(), { panelRightWidth: 360 });
  });
});

describe("settings store print preferences", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it("defaults to the reading-order sheet without a watermark", () => {
    const store = useSettingsStore();
    assert.equal(store.settings.printLayout, "flow");
    assert.equal(store.settings.printWatermark, "");
  });

  it("persists the canvas layout and the watermark", () => {
    const store = useSettingsStore();
    store.update({ printLayout: "canvas", printWatermark: "Internal draft" });
    const stored = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY)!);
    assert.equal(stored.printLayout, "canvas");
    assert.equal(stored.printWatermark, "Internal draft");
  });

  it("normalizes persisted print values", () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ printLayout: "poster", printWatermark: "x".repeat(200) }),
    );
    const store = useSettingsStore();
    assert.equal(store.settings.printLayout, "flow");
    assert.equal(store.settings.printWatermark.length, 120);
  });
});

describe("settings store grid preferences", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it("feeds the canvas grid and snapping state from the persisted settings", () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ showGrid: false, snapToGrid: false, gridSize: 20 }),
    );
    const settings = useSettingsStore();
    const ui = useUIStore();
    assert.equal(ui.showGrid, false);
    assert.equal(ui.snapToGrid, false);
    assert.equal(ui.gridSize, 20);
    ui.toggleGrid();
    ui.toggleSnapToGrid();
    assert.equal(settings.settings.showGrid, true);
    assert.equal(settings.settings.snapToGrid, true);
    assert.equal(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY)!).showGrid, true);
    assert.equal(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY)!).snapToGrid, true);
  });

  it("clamps a persisted grid size to the supported whole-pixel range", () => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ gridSize: 999 }));
    useSettingsStore();
    assert.equal(useUIStore().gridSize, 100);
  });
});
