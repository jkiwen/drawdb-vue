import { computed, onScopeDispose, ref, watch, type ComputedRef } from "vue";
import { setLocale, useSettingsStore } from "@drawdb/vue-sdk";
import {
  applyDirection,
  applyAppearance,
  clearAppearance,
  resolveTheme,
  systemPrefersDark,
  type ResolvedTheme,
} from "../services/appearance.ts";

/** Tracks the operating system colour scheme and resolves the chosen theme. */
export function useResolvedTheme(): ComputedRef<ResolvedTheme> {
  const settings = useSettingsStore();
  const prefersDark = ref(systemPrefersDark());
  let media: MediaQueryList | undefined;
  const onChange = (event: MediaQueryListEvent): void => {
    prefersDark.value = event.matches;
  };
  try {
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      media = window.matchMedia("(prefers-color-scheme: dark)");
      media.addEventListener?.("change", onChange);
    }
  } catch {
    media = undefined;
  }
  onScopeDispose(() => media?.removeEventListener?.("change", onChange));
  return computed(() => resolveTheme(settings.settings.theme, prefersDark.value));
}

/**
 * Applies the application-wide preferences that live outside the stores:
 * the root theme classes and type tokens, the OS colour-scheme listener and
 * the SDK locale. Watching the settings makes changes from the preferences
 * dialog take effect immediately in every view.
 */
export function useAppAppearance(): { resolvedTheme: ComputedRef<ResolvedTheme> } {
  const settings = useSettingsStore();
  const resolvedTheme = useResolvedTheme();
  const style = () => {
    applyAppearance(settings.settings, document, resolvedTheme.value === "dark");
  };
  watch(
    () => [
      settings.settings.theme,
      settings.settings.fontSize,
      settings.settings.language,
      resolvedTheme.value,
    ],
    () => {
      style();
      setLocale(settings.settings.language);
      applyDirection(settings.settings.language, document);
    },
    { immediate: true },
  );
  onScopeDispose(() => {
    clearAppearance();
    setLocale("en");
    applyDirection("en", document);
  });
  return { resolvedTheme };
}
