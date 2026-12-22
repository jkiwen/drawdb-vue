import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import {
  LANGUAGES,
  availableLocales,
  createI18n,
  getDirection,
  isRTLLocale,
  localeMessages,
  resolveDirection,
  resolveLocale,
  setLocale,
  t,
} from "./index.ts";

describe("the translations of the SDK", () => {
  beforeEach(() => {
    setLocale("en");
  });

  it("loads the english translations", async () => {
    const i18n = await createI18n("en");
    assert.equal(i18n.global.t("table"), "Table");
  });

  it("loads the chinese translations", async () => {
    const i18n = await createI18n("zh-CN");
    assert.equal(i18n.global.t("save"), "保存");
    assert.equal(i18n.global.t("table"), "表");
  });

  it("falls back to english for an unknown locale", async () => {
    const i18n = await createI18n("xx-YY");
    assert.equal(i18n.global.locale.value, "en");
    assert.equal(i18n.global.t("table"), "Table");
  });

  it("resolves a locale with a region", async () => {
    const i18n = await createI18n("en-US");
    assert.equal(i18n.global.locale.value, "en");
  });

  it("resolves the chinese locale of the browser", async () => {
    const i18n = await createI18n("zh");
    assert.equal(i18n.global.locale.value, "zh-CN");
  });

  it("maps the standard browser codes onto the files of the SDK", () => {
    // The browser sends the BCP-47 code, the files of the SDK are named after
    // the codes of the React application; without the map these fall back to
    // English even though a translation exists.
    assert.equal(resolveLocale("cs"), "cz");
    assert.equal(resolveLocale("ta"), "tm");
    assert.equal(resolveLocale("or"), "od");
    assert.equal(resolveLocale("nb"), "no");
    assert.equal(resolveLocale("nn"), "no");
    assert.equal(resolveLocale("fil"), "tl");
  });

  it("keeps the locales that are already spelled the way the browser sends them", () => {
    assert.equal(resolveLocale("cz"), "cz");
    assert.equal(resolveLocale("tm"), "tm");
    assert.equal(resolveLocale("od"), "od");
    assert.equal(resolveLocale("no"), "no");
    assert.equal(resolveLocale("tl"), "tl");
    // An unknown language still falls back to English.
    assert.equal(resolveLocale("xx"), "en");
  });

  it("offers every locale of the application", () => {
    assert.ok(availableLocales.includes("en"));
    assert.ok(availableLocales.includes("zh-CN"));
    assert.ok(availableLocales.length >= 36);
  });

  it("names the languages", () => {
    const english = LANGUAGES.find((language) => language.code === "en");
    assert.ok(english);
    assert.equal(english.name, "English");
    assert.equal(english.nativeName, "English");
  });

  it("gives every locale the same keys as english", () => {
    const keys = Object.keys(localeMessages.en).sort();
    for (const locale of availableLocales) {
      assert.deepEqual(
        Object.keys(localeMessages[locale]).sort(),
        keys,
        `the locale ${locale} does not have the same keys as english`,
      );
    }
  });

  it("translates the untitled diagram fallback in every locale", () => {
    for (const locale of availableLocales) {
      const text = (localeMessages[locale] as Record<string, string>).untitled_diagram;
      assert.equal(typeof text, "string", locale);
      assert.ok(text.trim().length > 0, locale);
      assert.notEqual(text, "untitled_diagram", locale);
      if (locale !== "en") assert.notEqual(text, "Untitled diagram", locale);
    }
  });

  it("translates with the shared instance", () => {
    assert.equal(t("table"), "Table");
    setLocale("zh-CN");
    assert.equal(t("save"), "保存");
  });

  it("picks the russian plural form of a count", async () => {
    const i18n = await createI18n("ru");
    assert.equal(i18n.global.t("scope_tables", { count: 1 }), "1 таблица");
    assert.equal(i18n.global.t("scope_tables", { count: 2 }), "2 таблицы");
    assert.equal(i18n.global.t("scope_tables", { count: 5 }), "5 таблиц");
    assert.equal(i18n.global.t("scope_tables", { count: 21 }), "21 таблица");
  });

  it("picks the polish plural form of a count", async () => {
    const i18n = await createI18n("pl");
    assert.equal(i18n.global.t("scope_tables", { count: 1 }), "1 tabela");
    assert.equal(i18n.global.t("scope_tables", { count: 22 }), "22 tabele");
    assert.equal(i18n.global.t("scope_tables", { count: 25 }), "25 tabel");
  });

  it("picks the czech plural form of a count", async () => {
    const i18n = await createI18n("cz");
    assert.equal(i18n.global.t("scope_tables", { count: 1 }), "1 tabulka");
    assert.equal(i18n.global.t("scope_tables", { count: 3 }), "3 tabulky");
    assert.equal(i18n.global.t("scope_tables", { count: 22 }), "22 tabulek");
  });
});

describe("the direction of the interface of the SDK", () => {
  beforeEach(() => {
    setLocale("en");
  });

  it("writes the five right-to-left languages of the SDK from right to left", () => {
    for (const code of ["ar", "fa", "he", "ur", "ug"]) {
      assert.ok(availableLocales.includes(code), `${code} has a file of its own`);
      assert.equal(isRTLLocale(code), true, code);
      assert.equal(resolveDirection(code), "rtl", code);
    }
  });

  it("reads the direction of a locale with a region or an alias", () => {
    assert.equal(resolveDirection("ar-EG"), "rtl");
    assert.equal(resolveDirection("fa-AF"), "rtl");
    assert.equal(resolveDirection("he-IL"), "rtl");
    assert.equal(resolveDirection("ur-PK"), "rtl");
    assert.equal(resolveDirection("ug-CN"), "rtl");
    // The old spelling of Hebrew a browser still sends.
    assert.equal(resolveDirection("iw"), "rtl");
  });

  it("keeps every other locale left to right", () => {
    assert.equal(resolveDirection("en"), "ltr");
    assert.equal(resolveDirection("de"), "ltr");
    assert.equal(resolveDirection("zh-CN"), "ltr");
    assert.equal(resolveDirection("xx-YY"), "ltr");
    assert.equal(resolveDirection(undefined), "ltr");
    assert.equal(resolveDirection(null), "ltr");
    assert.equal(isRTLLocale("en"), false);
  });

  it("follows the locale of the shared instance", () => {
    assert.equal(getDirection(), "ltr");
    setLocale("ar");
    assert.equal(getDirection(), "rtl");
    setLocale("ur");
    assert.equal(getDirection(), "rtl");
    setLocale("en");
    assert.equal(getDirection(), "ltr");
  });
});
