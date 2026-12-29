// Language and voices of the port. The texts of the game are the official ones of the CD (`public/assets/demos/bass/lang`); Spanish is in the
// content, and the others are requested when chosen. Only the whole adventure uses them: the other demos stay in Spanish.
import { useSyncExternalStore } from "react";
import type { GameRuleConfig } from "@pointclick-engine/engine-core";
import { createSpeechVoice, createVoiceBank, type SpeechVoice, type VoiceBank } from "@pointclick-engine/engine-renderer-r3f";
import { bassSettings } from "./bassSettings";
import { STRINGS, type Lang } from "./strings";

const ASSETS = "/assets/demos/bass";
let active = false;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
/** The whole adventure switches the languages on when it mounts. */
export function activateLang(): () => void { active = true; notify(); return () => { active = false; notify(); }; }
export const getLang = (): Lang => (active ? bassSettings.language() : "es");
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const off = bassSettings.subscribe(listener);
  return () => { listeners.delete(listener); off(); };
};
export const useLang = () => useSyncExternalStore(subscribe, getLang, () => "es" as const);
export const strings = () => STRINGS[getLang()];
export const useStrings = () => STRINGS[useLang()];

const texts = new Map<Lang, Promise<Record<string, string>>>();
/** The rules of the game in another language. Each text keeps its key (`t.<number>`): only the phrase changes. */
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
let bank: VoiceBank | null = null, voice: SpeechVoice | null = null;
const voicesOn = () => active && bassSettings.get().voices;
const getBank = () => (bank ??= createVoiceBank(`${ASSETS}/voices/index.json`));
/** The voices of the game, for the engine: the phrase `t.<number>` has the recording of that number. */
export const bassVoice = () => (voice ??= createSpeechVoice(bassSettings.volumes, (key) => { const id = lineOf(key); return id === null ? null : getBank().line(id); }));
/** On pressing play: it asks for the index and leaves the voice ready to sound. */
export function readyVoices() { if (voicesOn()) { getBank(); bassVoice().player.unlock(); } }
const lineOf = (key: string) => { const id = /^t\.(\d+)$/.exec(key)?.[1]; return id && voicesOn() && getBank().has(Number(id)) ? Number(id) : null; };

/** Voice blocks worth loading ahead for those phrases, `max` at most. */
export const voiceUrls = (ids: readonly number[], max = 8) => (voicesOn() ? getBank().urls(ids).slice(0, max) : []);
