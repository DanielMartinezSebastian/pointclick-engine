import type {
  DialogDictionary,
  Locale,
  LocaleDictionaries,
} from "../types";
import { scoped, sharedGame } from "../runtime/gameScope";

const SHOULD_WARN = (() => {
  try {
    return typeof process !== "undefined" && process.env?.NODE_ENV !== "production";
  } catch {
    return false;
  }
})();

/** The texts of each game. An isolated one also sees the common ones: the engine's, and whatever the page shares between all of them. */
const dictionaries = scoped(() => new Map<Locale, DialogDictionary>());

/**
 * Register (or extend) a dictionary for a locale. Existing keys are
 * overwritten with a warning in development; new keys are merged in.
 */
export function registerDictionary(
  locale: Locale,
  dict: DialogDictionary,
): void {
  const registry = dictionaries.get(), existing = registry.get(locale);
  if (!existing) {
    registry.set(locale, { ...dict });
    return;
  }
  if (SHOULD_WARN && typeof console !== "undefined") {
    for (const key of Object.keys(dict)) {
      if (existing[key]) {
        console.warn(
          `[i18n] overwriting key "${key}" in locale "${locale}"`,
        );
      }
    }
  }
  registry.set(locale, { ...existing, ...dict });
}

/** Register multiple locales at once. */
export function registerDictionaries(all: LocaleDictionaries): void {
  for (const locale of Object.keys(all)) {
    registerDictionary(locale, all[locale]!);
  }
}

/** Lookup the current dictionary for `locale`. */
export function getDictionary(
  locale: Locale,
): DialogDictionary | undefined {
  const own = dictionaries.get(), shared = dictionaries.in(sharedGame()), common = shared.get(locale);
  if (own === shared || !common) return own.get(locale);
  const mine = own.get(locale);
  return mine ? { ...common, ...mine } : common;
}

/** Empty the registry. Primarily for tests / `resetI18n`. */
export function clearRegistry(): void {
  dictionaries.get().clear();
}

/** Diagnostic helper — list all currently registered locales. */
export function getRegisteredLocales(): Locale[] {
  return Array.from(dictionaries.get().keys());
}
