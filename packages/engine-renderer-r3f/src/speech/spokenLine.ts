import { createContext, useContext, useRef, useState } from "react";
import { getDialogState, getGameRuntime, type AudioSettingsStore, type ClockPort } from "@pointclick-engine/engine-core";
import { systemClock } from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../game";

import { createVoicePlayer, type VoicePlayer, type VoiceRecording } from "../audio/voicePlayer";
import type { SpeechBubbleProps } from "../SpeechBubble";
import { registerSpeechSkip } from "../speechSkip";

/** Las voces de un juego (`voice` de `GameViewportView`): de dónde sale cada grabación y con qué se oye. */
export interface SpeechVoice {
  player: VoicePlayer;
  /** La grabación de una frase; `null` si no la tiene o no hay que oírla. */
  find(id: string): VoiceRecording | null;
}

/**
 * Voces sobre los volúmenes del juego. `find` recibe el nombre de la grabación: el `voice` de `act.say` o, si no lo dice,
 * la clave de la frase. Sin volumen no se buscan, y la frase dura lo que su texto.
 */
export function createSpeechVoice(settings: AudioSettingsStore, find: SpeechVoice["find"], player: VoicePlayer = createVoicePlayer(settings)): SpeechVoice {
  return { player, find: (id) => (settings.getEffectiveVolume("voice") > 0 ? find(id) : null) };
}

/** Un archivo por frase, con su nombre: `voiceFiles("/voces")` busca `/voces/<nombre>.mp3`. `known` evita pedir las que no existen. */
export const voiceFiles = (folder: string, { extension = "mp3", known }: { extension?: string; known?: ReadonlySet<string> } = {}): SpeechVoice["find"] =>
  (id) => (known && !known.has(id) ? null : `${folder}/${encodeURIComponent(id)}.${extension}`);

export const SpeechVoiceContext = createContext<SpeechVoice | null>(null);

/**
 * Dice una frase y avisa al acabar: con voz, cuando termina la grabación; sin ella (o si no llega a sonar), a los `ms`. Devuelve
 * cómo callarla, y entonces no avisa.
 */
export function speakLine({ voice, id, ms, clock, onStart, onEnd }: {
  voice: SpeechVoice | null; id: string | undefined; ms: number; clock: ClockPort; onStart?: () => void; onEnd: () => void;
}): () => void {
  const recording = id === undefined ? null : voice?.find(id) ?? null;
  let over = false, stop = () => {};
  const byTime = () => { if (!over) stop = clock.setTimeout(() => { if (!over) { over = true; onEnd(); } }, ms); };
  if (recording === null) byTime();
  else {
    const silence = voice!.player.say(recording, { onStart: () => { if (!over) onStart?.(); }, onEnd: () => { if (!over) { over = true; onEnd(); } }, onFail: byTime });
    if (!over) { const byTimer = stop; stop = () => { byTimer(); silence(); }; }
  }
  return () => { over = true; stop(); };
}

export interface SpokenLineOptions {
  /** Lo que dura sin voz, según su texto. `ms` de `act.say` manda sobre esto. */
  duration(text: string): number;
  /** Si un clic la salta; `false`, para una charla de fondo que no debe gastar los clics. Por defecto, sí. */
  skippable?(): boolean;
}

/**
 * Lo que hace por dentro un bocadillo propio que enseña la frase entera: la voz (o su tiempo), el salto con un clic, la pausa y
 * las frases que esperan una elección. El juego solo la dibuja. Devuelve si se está oyendo.
 */
export function useSpokenLine({ text, visible, trigger, onDismiss, onTypingDone, persistent }: SpeechBubbleProps, options: SpokenLineOptions): { voiced: boolean } {
  const voice = useContext(SpeechVoiceContext), [heard, setHeard] = useState(-1), line = text.trim();
  const latest = useRef({ onDismiss, onTypingDone, persistent, options, voice });
  useEffect(() => { latest.current = { onDismiss, onTypingDone, persistent, options, voice }; });
  useEffect(() => {
    if (!visible || !line) return;
    const { voice: id, ms } = getDialogState();
    let closed = false;
    const close = () => {
      if (closed || latest.current.persistent) return;
      closed = true;
      silence();
      latest.current.onDismiss?.();
    };
    const silence = speakLine({
      voice: latest.current.voice, id, ms: ms ?? latest.current.options.duration(line), clock: getGameRuntime()?.getClock() ?? systemClock,
      onStart: () => setHeard(trigger), onEnd: () => close(),
    });
    const off = registerSpeechSkip(() => {
      if (latest.current.options.skippable?.() === false) return false;
      close();
    });
    latest.current.onTypingDone?.(trigger);
    return () => { closed = true; silence(); off(); };
  }, [visible, line, trigger]);
  return { voiced: heard === trigger };
}
