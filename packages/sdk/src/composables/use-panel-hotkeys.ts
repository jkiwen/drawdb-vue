import { useSettingsStore } from "../stores/settings.ts";
import { useHotkeys } from "./use-hotkeys.ts";
import { EDITOR_SHORTCUTS } from "./shortcut-reference.ts";

type PanelSetting = "panelLeftCollapsed" | "panelRightCollapsed" | "panelBottomCollapsed";
const TARGETS: Record<string, PanelSetting> = {
  "toggle-left-panel": "panelLeftCollapsed",
  "toggle-right-panel": "panelRightCollapsed",
  "toggle-bottom-panel": "panelBottomCollapsed",
};
import type { HotkeyEvent } from "./use-hotkeys.ts";

/**
 * The hotkeys of the layout panels (plan Task 1 item 3): mod+b toggles the
 * left panel, mod+alt+b the right one and mod+` the bottom one. The collapse
 * state lives in the settings store, so the preference survives a reload
 * (ruling Q5).
 *
 * Returns a stop handle that detaches the listener and unregisters the
 * bindings, so the host of the editor can give the shortcuts up.
 */
export function usePanelHotkeys(): () => void {
  const settings = useSettingsStore();
  const hotkeys = useHotkeys();

  function toggle(key: PanelSetting) {
    return (event: HotkeyEvent): void => {
      event.preventDefault?.();
      settings.update({ [key]: !settings.settings[key] });
    };
  }

  for (const shortcut of EDITOR_SHORTCUTS) {
    hotkeys.register(shortcut.binding, toggle(TARGETS[shortcut.id]), {
      description: shortcut.description,
    });
  }

  const listener = (event: KeyboardEvent): void => {
    hotkeys.handle(event);
  };
  window.addEventListener("keydown", listener);

  return () => {
    window.removeEventListener("keydown", listener);
    for (const shortcut of EDITOR_SHORTCUTS) {
      hotkeys.unregister(shortcut.binding);
    }
  };
}
