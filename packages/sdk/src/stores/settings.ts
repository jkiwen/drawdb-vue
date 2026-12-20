import type { DatabaseType } from "@drawdb/core";
import { defineStore } from "pinia";
import { reactive } from "vue";

export type ThemeMode = "light" | "dark" | "auto";
/** How the print preview lays the diagram out on A4 pages. */
export type PrintLayoutMode = "flow" | "canvas";

/** The bounds and the defaults of the widths of the layout panels. */
export const PANEL_LEFT_MIN_WIDTH = 240;
export const PANEL_LEFT_MAX_WIDTH = 320;
export const PANEL_LEFT_DEFAULT_WIDTH = 280;
export const PANEL_RIGHT_MIN_WIDTH = 320;
export const PANEL_RIGHT_MAX_WIDTH = 560;
export const PANEL_RIGHT_DEFAULT_WIDTH = 464;

/** The bounds and the default of the height of the bottom panel. */
export const PANEL_BOTTOM_MIN_HEIGHT = 120;
export const PANEL_BOTTOM_DEFAULT_HEIGHT = 168;
/** The largest share of the viewport height the expanded bottom panel takes. */
export const PANEL_BOTTOM_MAX_VIEWPORT_RATIO = 0.5;
/** Used when no viewport is measurable (server rendering, hidden frames). */
export const PANEL_BOTTOM_FALLBACK_VIEWPORT_HEIGHT = 800;

/**
 * The largest height the bottom panel may take: at most half of the current
 * viewport, rounded down to whole pixels. A fixed pixel ceiling would let the panel cover
 * most of a short window, so the bound follows the viewport and is honoured
 * even when the viewport is shorter than twice the panel's minimum height.
 */
export function bottomPanelMaxHeight(
  viewportHeight: number = typeof window !== "undefined" ? window.innerHeight : 0,
): number {
  const measured =
    Number.isFinite(viewportHeight) && viewportHeight > 0
      ? viewportHeight
      : PANEL_BOTTOM_FALLBACK_VIEWPORT_HEIGHT;
  return Math.floor(measured * PANEL_BOTTOM_MAX_VIEWPORT_RATIO);
}

export interface DrawDBSettings {
  theme: ThemeMode;
  language: string;
  fontSize: number;
  defaultDatabase: DatabaseType;
  autoSave: boolean;
  autoSaveIntervalMs: number;
  showMinimap: boolean;
  /** Whether the canvas paints its alignment dot grid. */
  showGrid: boolean;
  /** The distance between two grid dots and the snapping step, in pixels. */
  gridSize: number;
  snapToGrid: boolean;
  showFieldTypes: boolean;
  /** Reading order by default; `canvas` keeps canvas positions at 1:1. */
  printLayout: PrintLayoutMode;
  /** Text repeated diagonally on printed pages; empty means no watermark. */
  printWatermark: string;
  /**
   * The width of the left panel of the layout, in pixels.
   *
   * The panel preferences are optional so that the state a user persisted
   * before they existed stays valid. The defaults below fill the gaps.
   */
  panelLeftWidth?: number;
  /** The width of the right panel of the layout, in pixels. */
  panelRightWidth?: number;
  /** Whether the left panel of the layout is collapsed. */
  panelLeftCollapsed?: boolean;
  /** Whether the right panel of the layout is collapsed. */
  panelRightCollapsed?: boolean;
  /** Whether the bottom panel of the layout is collapsed. */
  panelBottomCollapsed?: boolean;
  /** The height of the expanded bottom panel of the layout, in pixels. */
  panelBottomHeight?: number;
}

export const SETTINGS_STORAGE_KEY = "drawdb:settings";

/** The supported typography range of the application and the editor. */
export const FONT_SIZE_MIN = 10;
export const FONT_SIZE_MAX = 24;
export const FONT_SIZE_DEFAULT = 14;
export const FONT_SIZE_OPTIONS = [12, 14, 16, 18] as const;

/** The supported grid spacing range, in screen pixels. */
export const GRID_SIZE_MIN = 4;
export const GRID_SIZE_MAX = 100;
export const GRID_SIZE_DEFAULT = 10;
export const GRID_SIZE_OPTIONS = [5, 10, 20, 40] as const;

/** The supported automatic save interval, in milliseconds. */
export const AUTO_SAVE_INTERVAL_MIN = 500;
export const AUTO_SAVE_INTERVAL_MAX = 60_000;
export const AUTO_SAVE_INTERVAL_DEFAULT = 5000;

/** Clamps a persisted font size to a whole pixel value in the supported range. */
export function normalizeFontSize(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return FONT_SIZE_DEFAULT;
  }
  return Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(value)));
}

/** Clamps a persisted grid spacing to a whole pixel value in the supported range. */
export function normalizeGridSize(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return GRID_SIZE_DEFAULT;
  }
  return Math.min(GRID_SIZE_MAX, Math.max(GRID_SIZE_MIN, Math.round(value)));
}

/**
 * Normalizes an automatic save interval to whole milliseconds.
 *
 * Values outside the supported range (or not finite numbers) fall back to the
 * default, so a malformed preference can never be persisted or start a
 * high-frequency timer.
 */
export function normalizeAutoSaveInterval(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < AUTO_SAVE_INTERVAL_MIN ||
    value > AUTO_SAVE_INTERVAL_MAX
  ) {
    return AUTO_SAVE_INTERVAL_DEFAULT;
  }
  return Math.round(value);
}

export const DEFAULT_SETTINGS: DrawDBSettings = {
  theme: "light",
  language: "en",
  fontSize: FONT_SIZE_DEFAULT,
  defaultDatabase: "generic",
  autoSave: true,
  autoSaveIntervalMs: AUTO_SAVE_INTERVAL_DEFAULT,
  showMinimap: false,
  showGrid: true,
  gridSize: GRID_SIZE_DEFAULT,
  snapToGrid: true,
  showFieldTypes: true,
  printLayout: "flow",
  printWatermark: "",
  panelLeftWidth: PANEL_LEFT_DEFAULT_WIDTH,
  panelRightWidth: PANEL_RIGHT_DEFAULT_WIDTH,
  panelLeftCollapsed: false,
  panelRightCollapsed: false,
  panelBottomCollapsed: false,
  panelBottomHeight: PANEL_BOTTOM_DEFAULT_HEIGHT,
};

function storage(): Storage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function readSettings(): Partial<DrawDBSettings> {
  const store = storage();
  if (!store) return {};

  try {
    const raw = store.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<DrawDBSettings>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * The settings the user persisted, without the defaults.
 *
 * The layout reads them to tell an explicit preference of the user apart
 * from a gap the defaults filled.
 */
export function readPersistedSettings(): Partial<DrawDBSettings> {
  return readSettings();
}

/**
 * User preferences of the editor. The state is mirrored into `localStorage`
 * when the browser provides one and silently degrades to in-memory state
 * otherwise.
 */
export const useSettingsStore = defineStore("settings", () => {
  const persisted = readSettings();
  const autoSaveIntervalMs = normalizeAutoSaveInterval(persisted.autoSaveIntervalMs);
  const settings = reactive<DrawDBSettings>({
    ...DEFAULT_SETTINGS,
    ...persisted,
    fontSize: normalizeFontSize(persisted.fontSize),
    gridSize: normalizeGridSize(persisted.gridSize),
    autoSaveIntervalMs,
    showGrid:
      typeof persisted.showGrid === "boolean"
        ? persisted.showGrid
        : DEFAULT_SETTINGS.showGrid,
    snapToGrid:
      typeof persisted.snapToGrid === "boolean"
        ? persisted.snapToGrid
        : DEFAULT_SETTINGS.snapToGrid,
    printLayout: persisted.printLayout === "canvas" ? "canvas" : "flow",
    printWatermark:
      typeof persisted.printWatermark === "string"
        ? persisted.printWatermark.slice(0, 120)
        : "",
  });
  if (persisted.autoSaveIntervalMs !== undefined && persisted.autoSaveIntervalMs !== autoSaveIntervalMs) {
    persist();
  }

  function persist(): void {
    const store = storage();
    if (!store) return;

    try {
      store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage can be unavailable (private mode, quota); settings stay in memory.
    }
  }

  function update(partial: Partial<DrawDBSettings>): void {
    Object.assign(settings, partial);
    if ("autoSaveIntervalMs" in partial) {
      settings.autoSaveIntervalMs = normalizeAutoSaveInterval(settings.autoSaveIntervalMs);
    }
    persist();
  }

  function reset(): void {
    Object.assign(settings, DEFAULT_SETTINGS);
    persist();
  }

  return { settings, update, reset, persist };
});

export type SettingsStore = ReturnType<typeof useSettingsStore>;
