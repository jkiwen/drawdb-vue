import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EDITOR_SHORTCUTS, formatShortcut } from "./shortcut-reference.ts";

describe("editor shortcut reference", () => {
  it("lists the active panel shortcuts with unique ids and bindings", () => {
    assert.deepEqual(
      EDITOR_SHORTCUTS.map((shortcut) => shortcut.id),
      ["toggle-left-panel", "toggle-right-panel", "toggle-bottom-panel"],
    );
    assert.deepEqual(
      EDITOR_SHORTCUTS.map((shortcut) => shortcut.binding),
      ["mod+b", "mod+alt+b", "mod+`"],
    );
    assert.equal(new Set(EDITOR_SHORTCUTS.map((shortcut) => shortcut.id)).size, 3);
    assert.equal(new Set(EDITOR_SHORTCUTS.map((shortcut) => shortcut.labelKey)).size, 3);
    for (const shortcut of EDITOR_SHORTCUTS) {
      assert.ok(shortcut.labelKey.startsWith("shortcut_"));
      assert.ok(shortcut.description.length > 0);
    }
  });

  it("formats the platform modifier and joined keys for Windows and Linux", () => {
    assert.equal(formatShortcut("mod+b", "win32"), "Ctrl+B");
    assert.equal(formatShortcut("mod+b", "linux"), "Ctrl+B");
    assert.equal(formatShortcut("mod+alt+b", "win32"), "Ctrl+Alt+B");
    assert.equal(formatShortcut("mod+`", "win32"), "Ctrl+`");
    assert.equal(formatShortcut("ctrl+shift+z", "win32"), "Ctrl+Shift+Z");
  });

  it("uses compact Mac symbols and keeps other modifiers readable", () => {
    assert.equal(formatShortcut("mod+b", "darwin"), "⌘B");
    assert.equal(formatShortcut("mod+alt+b", "darwin"), "⌘⌥B");
    assert.equal(formatShortcut("mod+`", "darwin"), "⌘`");
    assert.equal(formatShortcut("ctrl+shift+z", "darwin"), "⌃⇧Z");
    assert.equal(formatShortcut("meta+k", "darwin"), "⌘K");
    assert.equal(formatShortcut("meta+k", "win32"), "Meta+K");
  });

  it("tolerates whitespace and case in a binding", () => {
    assert.equal(formatShortcut(" MOD + Shift + z ", "win32"), "Ctrl+Shift+Z");
    assert.equal(formatShortcut("mod+b", "darwin"), "⌘B");
  });
});
