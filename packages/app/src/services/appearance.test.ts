import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { resolveDirection } from "@drawdb/vue-sdk";
import {
  applyAppearance,
  applyDirection,
  applyFontSize,
  applyTheme,
  clearAppearance,
  documentLanguage,
  fontSizeTokens,
  resolveTheme,
  systemPrefersDark,
} from "./appearance.ts";

afterEach(() => {
  clearAppearance(document);
  document.documentElement.removeAttribute("style");
  applyDirection("en", document);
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

describe("the direction of the page", () => {
  it("turns the document around for a right-to-left language", () => {
    applyDirection("ar", document);
    assert.equal(document.documentElement.dir, "rtl");
    assert.equal(document.body.dir, "rtl");
    assert.equal(document.documentElement.lang, "ar");

    applyDirection("ug", document);
    assert.equal(document.documentElement.dir, "rtl");
    assert.equal(document.body.dir, "rtl");
    assert.equal(document.documentElement.lang, "ug");

    // The page comes back when the language does.
    applyDirection("en", document);
    assert.equal(document.documentElement.dir, "ltr");
    assert.equal(document.body.dir, "ltr");
    assert.equal(document.documentElement.lang, "en");
  });

  it("leaves every other language left to right", () => {
    applyDirection("de", document);
    assert.equal(document.documentElement.dir, "ltr");
    assert.equal(document.documentElement.lang, "de");
    applyDirection("xx-YY", document);
    assert.equal(document.documentElement.dir, "ltr");
    assert.equal(document.body.dir, "ltr");
    // The page announces a language it does not know as english, the
    // language it falls back to.
    assert.equal(document.documentElement.lang, "en");
  });

  it("announces the language of the document in the standard BCP-47 code", () => {
    // The files of the SDK are not all named after the standard code, and a
    // browser only knows the standard one.
    const cases: Record<string, string> = {
      cz: "cs",
      tm: "ta",
      od: "or",
      jp: "ja",
      tl: "fil",
      no: "no",
      de: "de",
      "zh-CN": "zh-CN",
      "pt-BR": "pt-BR",
      ar: "ar",
    };
    for (const [language, expected] of Object.entries(cases)) {
      assert.equal(documentLanguage(language), expected, language);
      applyDirection(language, document);
      assert.equal(document.documentElement.lang, expected, language);
      assert.equal(document.documentElement.dir, resolveDirection(language), language);
    }

    // A browser code that the SDK maps onto one of its files round-trips
    // back to the same standard code.
    assert.equal(documentLanguage("cs"), "cs");
    assert.equal(documentLanguage("ta"), "ta");
    assert.equal(documentLanguage("or"), "or");
    assert.equal(documentLanguage("ja"), "ja");
    assert.equal(documentLanguage("fil"), "fil");
    assert.equal(documentLanguage("nb"), "no");

    // Unknown and empty languages fall back to english.
    assert.equal(documentLanguage("xx-YY"), "en");
    assert.equal(documentLanguage(undefined), "en");
    assert.equal(documentLanguage(null), "en");
    assert.equal(documentLanguage(""), "en");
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
