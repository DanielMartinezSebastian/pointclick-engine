"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import lines from "./joey-lines.json";
import { ART } from "./walker";

/** Las siete traducciones oficiales del juego. La voz es la original, en inglés, en todas. */
export const LANGS = [["es", "Español"], ["en", "English"], ["fr", "Français"], ["de", "Deutsch"], ["it", "Italiano"], ["pt", "Português"], ["sv", "Svenska"]] as const;
export type Lang = (typeof LANGS)[number][0];
export const JOEY_LINES = lines;

// El idioma y la voz que suena son de toda la página: el Joey de la portada habla en el idioma que se elige más abajo.
let lang: Lang = "es", voice: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
export const setLang = (next: Lang) => { lang = next; listeners.forEach((cb) => cb()); };

/** Joey hablando: la frase que dice, en el idioma elegido, con su voz original y lo que dura. */
export function useJoey() {
  const current = useSyncExternalStore(subscribe, () => lang, () => "es" as Lang);
  const [at, setAt] = useState<number | null>(null), [seconds, setSeconds] = useState(0), [speaking, setSpeaking] = useState(false);
  const next = useRef(0);
  const say = (index = next.current++ % lines.length) => {
    voice?.pause();
    const audio = (voice = new Audio(`${ART}/joey-${lines[index]!.id}.mp3`));
    setAt(index); setSeconds(0); setSpeaking(true);
    audio.onloadedmetadata = () => setSeconds(audio.duration);
    audio.onended = () => setSpeaking((was) => (voice === audio ? false : was));
    audio.play().catch(() => setSpeaking(false));
  };
  const shut = () => { voice?.pause(); setSpeaking(false); };
  return { lang: current, at, line: at === null ? null : lines[at]!, text: at === null ? "" : lines[at]!.text[current], seconds, speaking, say, shut };
}
