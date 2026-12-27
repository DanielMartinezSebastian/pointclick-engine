// Idioma y voces del port. Los textos del juego son los oficiales del CD (`public/assets/demos/bass/lang`); el español va
// en el contenido y los demás se piden al elegirlos. Solo los usa la aventura completa: las otras demos siguen en español.
import { useSyncExternalStore } from "react";
import type { GameRuleConfig } from "@pointclick-engine/engine-core";
import { createVoiceBank, createVoicePlayer, type VoiceBank, type VoicePlayer } from "@pointclick-engine/engine-renderer-r3f";
import { bassAudioSettings, getBassPreferences, subscribeBassPreferences } from "./bassSettings";
import { LANGUAGES, STRINGS, type Lang } from "./strings";

const ASSETS = "/assets/demos/bass";
let active = false;

const known = (id: string | undefined): Lang | undefined => LANGUAGES.find((lang) => lang.id === id)?.id;
/** El primero que entienda quien juega, según su navegador; con los de la península, español; si no hay otro, inglés. */
export function detectLang(wanted: readonly string[]): Lang {
  for (const tag of wanted) {
    const base = tag.toLowerCase().split("-")[0]!, match = known(["ca", "eu", "gl"].includes(base) ? "es" : base);
    if (match) return match;
  }
  return "en";
}
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
/** La aventura completa activa los idiomas al montarse. */
export function activateLang(): () => void { active = true; notify(); return () => { active = false; notify(); }; }
export const getLang = (): Lang => (active ? known(getBassPreferences().language ?? undefined) ?? detectLang(navigator.languages) : "es");
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const off = subscribeBassPreferences(listener);
  return () => { listeners.delete(listener); off(); };
};
export const useLang = () => useSyncExternalStore(subscribe, getLang, () => "es" as const);
export const strings = () => STRINGS[getLang()];
export const useStrings = () => STRINGS[useLang()];

const texts = new Map<Lang, Promise<Record<string, string>>>();
/** Las reglas del juego en otro idioma. Cada texto conserva su clave (`t.<número>`): solo cambia la frase. */
export async function translateRules(rules: GameRuleConfig[], lang: Lang): Promise<GameRuleConfig[]> {
  if (lang === "es") return rules;
  let load = texts.get(lang);
  if (!load) {
    load = fetch(`${ASSETS}/lang/${lang}.json`).then((response) => { if (!response.ok) throw new Error(`Sin textos: ${lang}`); return response.json() as Promise<Record<string, string>>; });
    texts.set(lang, load);
    load.catch(() => texts.delete(lang));
  }
  const phrases = await load;
  return rules.map((rule) => { const text = rule.key.startsWith("t.") ? phrases[rule.key.slice(2)] : undefined; return text === undefined ? rule : { ...rule, phrases: [text] }; });
}

// ── Voces ─────────────────────────────────────────────────────────────────────────────────────────────────────
let bank: VoiceBank | null = null, player: VoicePlayer | null = null;
const voicesOn = () => active && getBassPreferences().voices;
const getBank = () => (bank ??= createVoiceBank(`${ASSETS}/voices/index.json`));
const getPlayer = () => (player ??= createVoicePlayer(bassAudioSettings));
/** Al pulsar para jugar: pide el índice y deja la voz lista para sonar. */
export function readyVoices() { if (voicesOn()) { getBank(); getPlayer().unlock(); } }
const lineOf = (key: string | null) => { const id = /^t\.(\d+)$/.exec(key ?? "")?.[1]; return id && voicesOn() && getBank().has(Number(id)) ? Number(id) : null; };

/** Dice la frase `key`, si tiene voz y está activada; null si no. */
export function speak(key: string | null, callbacks: Parameters<VoicePlayer["say"]>[1]): (() => void) | null {
  const id = lineOf(key);
  return id === null || bassAudioSettings.getEffectiveVolume("voice") <= 0 ? null : getPlayer().say(getBank().line(id), callbacks);
}
/** Bloques de voz que conviene adelantar para esas frases, como mucho `max`. */
export const voiceUrls = (ids: readonly number[], max = 8) => (voicesOn() ? getBank().urls(ids).slice(0, max) : []);
