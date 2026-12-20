import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  applyAppearance,
  applyFontSize,
  applyTheme,
  clearAppearance,
  fontSizeTokens,
  resolveTheme,
  systemPrefersDark,
} from "./appearance.ts";

afterEach(() => {
  clearAppearance(document);
  document.documentElement.removeAttribute("style");
});

describe("appearance resolution", () => {
  it("resolves explicit themes and follows the system only for auto", () => {
    assert.equal(resolveTheme("light", true), "light");
    assert.equal(resolveTheme("dark", false), "dark");
    assert.equal(resolveTheme("auto", true), "dark");
    assert.equal(resolveTheme("auto", false), "light");
  });

  it("mirrors the requested theme onto the document root", () => {
    assert.equal(applyTheme("dark", document, false), "dark");
    const root = document.documentElement;
    assert.equal(root.classList.contains("theme-dark"), true);
    assert.equal(root.classList.contains("theme-light"), false);
    assert.equal(root.dataset.theme, "dark");
    assert.equal(root.style.colorScheme, "dark");

    assert.equal(applyTheme("light", document, true), "light");
    assert.equal(root.classList.contains("theme-dark"), false);
    assert.equal(root.classList.contains("theme-light"), true);
    assert.equal(root.dataset.theme, "light");

    assert.equal(applyTheme("auto", document, true), "dark");
    assert.equal(root.dataset.theme, "dark");
    assert.equal(applyTheme("auto", document, false), "light");
    assert.equal(root.dataset.theme, "light");
  });
});

describe("appearance typography", () => {
  it("keeps the 18/14/12/11 app rhythm and the SDK scale at the default", () => {
    assert.deepEqual(fontSizeTokens(14), {
      "--text-title": "18px",
      "--text-body": "14px",
      "--text-meta": "12px",
      "--text-micro": "11px",
      "--ddb-text-body": "13px",
      "--ddb-text-title": "13px",
      "--ddb-text-meta": "12px",
      "--ddb-text-micro": "11px",
    });
  });

  it("clamps the scale and never drops below an 8px readout", () => {
    const small = fontSizeTokens(1);
    assert.equal(small["--text-body"], "10px");
    assert.equal(small["--text-meta"], "8px");
    assert.equal(small["--text-micro"], "8px");
    assert.equal(small["--ddb-text-body"], "9px");
    assert.equal(small["--ddb-text-meta"], "8px");
    const large = fontSizeTokens(100);
    assert.equal(large["--text-body"], "24px");
    assert.equal(large["--ddb-text-title"], "23px");
    assert.equal(large["--text-title"], "28px");
  });

  it("writes the font-size tokens and returns the normalized size", () => {
    const style = document.documentElement.style;
    assert.equal(applyFontSize(18), 18);
    for (const [token, value] of Object.entries(fontSizeTokens(18))) {
      assert.equal(style.getPropertyValue(token), value);
    }
    assert.equal(applyFontSize(Number.NaN), 14);
    assert.equal(style.getPropertyValue("--text-body"), "14px");
    assert.equal(applyFontSize(999), 24);
    assert.equal(style.getPropertyValue("--ddb-text-body"), "23px");
  });

  it("applies theme and typography together, then clears only its own overrides", () => {
    const root = document.documentElement;
    root.style.backgroundColor = "rgb(1, 2, 3)";
    assert.equal(applyAppearance({ theme: "auto", fontSize: 16 }, document, true), "dark");
    assert.equal(root.dataset.theme, "dark");
    assert.equal(root.style.getPropertyValue("--text-body"), "16px");
    assert.equal(root.style.getPropertyValue("--ddb-text-title"), "15px");

    clearAppearance(document);
    assert.equal(root.classList.contains("theme-dark"), false);
    assert.equal(root.classList.contains("theme-light"), false);
    assert.equal(root.dataset.theme, undefined);
    assert.equal(root.style.colorScheme, "");
    for (const token of Object.keys(fontSizeTokens(14))) {
      assert.equal(root.style.getPropertyValue(token), "", token);
    }
    assert.equal(root.style.backgroundColor, "rgb(1, 2, 3)");
  });

  it("reports the system preference when matchMedia is available and false otherwise", () => {
    const original = window.matchMedia;
    try {
      window.matchMedia = ((query: string) => ({
        matches: query === "(prefers-color-scheme: dark)",
      })) as typeof window.matchMedia;
      assert.equal(systemPrefersDark(), true);
      window.matchMedia = undefined as unknown as typeof window.matchMedia;
      assert.equal(systemPrefersDark(), false);
    } finally {
      window.matchMedia = original;
    }
  });
});
