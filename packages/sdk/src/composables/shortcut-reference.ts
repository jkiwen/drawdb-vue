import { detectPlatform } from "./use-hotkeys.ts";

/** The shortcuts the editor and its preferences present to the user. */
export type EditorShortcutId =
  | "toggle-left-panel"
  | "toggle-right-panel"
  | "toggle-bottom-panel";

export interface EditorShortcut {
  id: EditorShortcutId;
  /** The binding exactly as the hotkey registry registers it. */
  binding: string;
  /** The translation key of the user-facing action name. */
  labelKey: string;
  /** The English description stored with the registry entry. */
  description: string;
}

/**
 * The read-only reference of the active editor shortcuts. The panel toggle
 * registrations consume this list, so the preferences cannot drift from the
 * keys that really work. Rebinding is deliberately not offered yet.
 */
export const EDITOR_SHORTCUTS: readonly EditorShortcut[] = [
  {
    id: "toggle-left-panel",
    binding: "mod+b",
    labelKey: "shortcut_toggle_left_panel",
    description: "Toggle the left panel",
  },
  {
    id: "toggle-right-panel",
    binding: "mod+alt+b",
    labelKey: "shortcut_toggle_right_panel",
    description: "Toggle the right panel",
  },
  {
    id: "toggle-bottom-panel",
    binding: "mod+`",
    labelKey: "shortcut_toggle_bottom_panel",
    description: "Toggle the bottom panel",
  },
];

/** Formats a registry binding for display on the given (or current) platform. */
export function formatShortcut(
  binding: string,
  platform: string = detectPlatform(),
): string {
  const mac = platform === "darwin";
  const parts = binding.split("+").map((part) => {
    const token = part.trim().toLowerCase();
    if (token === "mod") return mac ? "⌘" : "Ctrl";
    if (token === "alt") return mac ? "⌥" : "Alt";
    if (token === "shift") return mac ? "⇧" : "Shift";
    if (token === "ctrl") return mac ? "⌃" : "Ctrl";
    if (token === "meta") return mac ? "⌘" : "Meta";
    return token.length === 1 ? token.toUpperCase() : token;
  });
  return parts.join(mac ? "" : "+");
}
