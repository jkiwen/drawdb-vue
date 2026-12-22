import {
  normalizeFontSize,
  resolveDirection,
  resolveLocale,
  type DrawDBSettings,
  type ThemeMode,
} from "@drawdb/vue-sdk";

export type ResolvedTheme = "light" | "dark";

/** Resolves the user's theme choice against the operating system preference. */
export function resolveTheme(theme: ThemeMode, systemDark: boolean): ResolvedTheme {
  if (theme === "auto") return systemDark ? "dark" : "light";
  return theme === "dark" ? "dark" : "light";
}

/** Whether the current window asks for a dark colour scheme. */
export function systemPrefersDark(): boolean {
  try {
    return typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

/**
 * The CSS custom properties that mirror a font-size preference. The app
 * scale keeps its 18/14/12/11 rhythm at the default of 14 px; the SDK scale
 * keeps 13/13/12/11 at the same default and never drops below 8 px.
 */
export function fontSizeTokens(fontSize: number): Record<string, string> {
  const size = normalizeFontSize(fontSize);
  const sdkBody = Math.max(8, size - 1);
  return {
    "--text-title": `${size + 4}px`,
    "--text-body": `${size}px`,
    "--text-meta": `${Math.max(8, size - 2)}px`,
    "--text-micro": `${Math.max(8, size - 3)}px`,
    "--ddb-text-body": `${sdkBody}px`,
    "--ddb-text-title": `${sdkBody}px`,
    "--ddb-text-meta": `${Math.max(8, size - 2)}px`,
    "--ddb-text-micro": `${Math.max(8, size - 3)}px`,
  };
}

/** Applies the resolved theme to the document root and returns it. */
export function applyTheme(
  theme: ThemeMode,
  doc: Document = document,
  prefersDark: boolean = systemPrefersDark(),
): ResolvedTheme {
  const resolved = resolveTheme(theme, prefersDark);
  const root = doc.documentElement;
  root.classList.toggle("theme-dark", resolved === "dark");
  root.classList.toggle("theme-light", resolved === "light");
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  return resolved;
}

/** Applies the font-size tokens to the document root and returns the clamped size. */
export function applyFontSize(fontSize: number, doc: Document = document): number {
  const size = normalizeFontSize(fontSize);
  const root = doc.documentElement.style;
  for (const [token, value] of Object.entries(fontSizeTokens(size))) {
    root.setProperty(token, value);
  }
  return size;
}

/** Applies theme and typography together; language is handled by the i18n store. */
export function applyAppearance(
  settings: Pick<DrawDBSettings, "theme" | "fontSize">,
  doc: Document = document,
  prefersDark: boolean = systemPrefersDark(),
): ResolvedTheme {
  applyFontSize(settings.fontSize, doc);
  return applyTheme(settings.theme, doc, prefersDark);
}

/**
 * The languages of the SDK whose file is not named after the standard
 * BCP-47 code: the Czech file is `cz` and not `cs`, the Tamil is `tm` and not
 * `ta`, the Odia is `od` and not `or`, the Japanese is `jp` and not `ja`, and
 * the Filipino is filed as `tl` while the standard code of Filipino is `fil`.
 *
 * The document has to announce the language in the code a browser and a
 * screen reader know, so the code of the SDK is translated back here. Every
 * other locale of the SDK (`no`, `de`, `zh-CN`, ...) is already a standard
 * code and passes through unchanged.
 */
const DOCUMENT_LANGUAGES: Record<string, string> = {
  cz: "cs",
  tm: "ta",
  od: "or",
  jp: "ja",
  tl: "fil",
};

/**
 * The BCP-47 code of the language the page shows.
 *
 * The language first resolves the way the SDK resolves it, so what the
 * document announces is the language that is really on the page; a language
 * the SDK does not know falls back to `en`, like the translations do.
 */
export function documentLanguage(language: string | undefined | null): string {
  const resolved = resolveLocale(language);
  return DOCUMENT_LANGUAGES[resolved] ?? resolved;
}

/**
 * The direction of the page follows the language: the languages the SDK
 * writes from right to left turn the document around, every other language
 * leaves it left to right. The page falls back to left to right with `en`.
 *
 * The `lang` of the document follows the same language, in the standard
 * BCP-47 code, so that the browser hyphenates and a screen reader reads the
 * page in the language that is actually shown.
 */
export function applyDirection(language: string, doc: Document = document): void {
  const direction = resolveDirection(language);
  doc.documentElement.dir = direction;
  doc.documentElement.lang = documentLanguage(language);
  if (doc.body) doc.body.dir = direction;
}

/** Removes the inline overrides and classes when the app shell goes away. */
export function clearAppearance(doc: Document = document): void {
  const root = doc.documentElement;
  root.classList.remove("theme-dark", "theme-light");
  delete root.dataset.theme;
  root.style.removeProperty("color-scheme");
  for (const token of Object.keys(fontSizeTokens(14))) {
    root.style.removeProperty(token);
  }
}
