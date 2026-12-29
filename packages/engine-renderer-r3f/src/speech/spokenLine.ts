import { createContext, useContext, useRef, useState } from "react";
import { getDialogState, getGameRuntime, type AudioSettingsStore, type ClockPort } from "@pointclick-engine/engine-core";
import { systemClock } from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../game";

import { createVoicePlayer, type VoicePlayer, type VoiceRecording } from "../audio/voicePlayer";
import type { SpeechBubbleProps } from "../SpeechBubble";
import { registerSpeechSkip } from "../speechSkip";

/** The voices of a game (`voice` of `GameViewportView`): where each recording comes from and what it is played with. */
export interface SpeechVoice {
  player: VoicePlayer;
  /** The recording of a phrase; `null` if it has none or it should not be heard. */
  find(id: string): VoiceRecording | null;
}

/**
 * Voices over the volumes of the game. `find` gets the name of the recording: the `voice` of `act.say` or, if it does not say, the key of the phrase.
 * Without volume they are not looked for, and the phrase lasts as long as its text.
 */
export function createSpeechVoice(settings: AudioSettingsStore, find: SpeechVoice["find"], player: VoicePlayer = createVoicePlayer(settings)): SpeechVoice {
  return { player, find: (id) => (settings.getEffectiveVolume("voice") > 0 ? find(id) : null) };
}

/** One file per phrase, with its name: `voiceFiles("/voices")` looks for `/voices/<name>.mp3`. `known` avoids asking for those that do not exist. */
export const voiceFiles = (folder: string, { extension = "mp3", known }: { extension?: string; known?: ReadonlySet<string> } = {}): SpeechVoice["find"] =>
  (id) => (known && !known.has(id) ? null : `${folder}/${encodeURIComponent(id)}.${extension}`);

export const SpeechVoiceContext = createContext<SpeechVoice | null>(null);

/**
 * Says a phrase and tells when it ends: with a voice, when the recording does; without one (or if it does not get to play), after `ms`. It returns
 * how to silence it, and then it does not tell.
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
  /** How long it lasts without a voice, given its text. `ms` of `act.say` comes before this. */
  duration(text: string): number;
  /** Whether a click skips it; `false`, for background chatter that should not take the clicks. On by default. */
  skippable?(): boolean;
}

/**
 * What a bubble of your own that shows the whole phrase does inside: the voice (or its time), the skip with a click, the pause and the phrases that
 * wait for a choice. The game only draws it. It returns whether it is being heard.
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
