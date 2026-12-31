import { registerDictionary, type DialogDictionary, type BuiltInVerb } from "@pointclick-engine/engine-core";
import { getDictionary } from "@pointclick-engine/engine-core/advanced";

/** i18n keys of the engine's own (renderer). The host can override them by registering its own. */
export const ENGINE_VERB_LABEL_KEYS: Record<BuiltInVerb, string> = {
  look: "engine.verb.look",
  use: "engine.verb.use",
  talk: "engine.verb.talk",
};

/** Generic phrase for a hotspot with no action for what was asked. */
export const ENGINE_NO_ACTION_KEY = "engine.hotspot.noAction";
/** For whoever plays without seeing the screen: the exits (`{{place}}`) and what is carried. */
export const ENGINE_GO_KEY = "engine.exit.go", ENGINE_CARRIED_KEY = "engine.inventory.carried";

const DEFAULTS: Record<string, DialogDictionary> = {
  es: {
    [ENGINE_VERB_LABEL_KEYS.look]: { phrases: ["Mirar"] },
    [ENGINE_VERB_LABEL_KEYS.use]: { phrases: ["Usar"] },
    [ENGINE_VERB_LABEL_KEYS.talk]: { phrases: ["Hablar"] },
    [ENGINE_NO_ACTION_KEY]: { phrases: ["No sé qué hacer con eso."] },
    [ENGINE_GO_KEY]: { phrases: ["Ir a {{place}}"] },
    [ENGINE_CARRIED_KEY]: { phrases: ["Llevas"] },
  },
  en: {
    [ENGINE_VERB_LABEL_KEYS.look]: { phrases: ["Look"] },
    [ENGINE_VERB_LABEL_KEYS.use]: { phrases: ["Use"] },
    [ENGINE_VERB_LABEL_KEYS.talk]: { phrases: ["Talk"] },
    [ENGINE_NO_ACTION_KEY]: { phrases: ["I don't know what to do with that."] },
    [ENGINE_GO_KEY]: { phrases: ["Go to {{place}}"] },
    [ENGINE_CARRIED_KEY]: { phrases: ["You carry"] },
  },
};

/**
 * Registers the default texts (es, en) only for the keys the host has not defined yet. Idempotent; called when the hotspot layer mounts, not on
 * import.
 */
export function ensureEngineTexts(): void {
  for (const [locale, defaults] of Object.entries(DEFAULTS)) {
    const existing = getDictionary(locale);
    const missing: DialogDictionary = {};
    for (const [key, entry] of Object.entries(defaults)) {
      if (!existing?.[key]) missing[key] = entry;
    }
    if (Object.keys(missing).length > 0) registerDictionary(locale, missing);
  }
}
