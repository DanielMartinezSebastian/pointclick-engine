import { chance } from "@pointclick-engine/engine-core/advanced";
import { getPauseState, usePauseStore, type AudioSettingsStore } from "@pointclick-engine/engine-core";

/** `repeat` goes around the list, `shuffle` never plays the same one twice in a row, and `once` stops at the end. */
export type PlaylistOrder = "repeat" | "shuffle" | "once";

export interface Jukebox {
  /** Replaces what is playing. An empty list is silence. `from` is the position to start at; a shuffled list starts anywhere. */
  play(urls: readonly string[], options?: { order?: PlaylistOrder; from?: number }): void;
  /** Goes back to the list that was playing before this one, from its start. */
  back(): void;
  /** A sound on top of everything else. A recording can also be a `Blob`. */
  effect(sound: string | Blob): void;
  /** Call it on the player's first gesture: browsers keep quiet until then. */
  resume(): void;
  /** Stops the music and every effect. */
  stop(): void;
  dispose(): void;
}

interface Playlist { urls: readonly string[]; order: PlaylistOrder }

/**
 * Music in playlists and loose effects, for a game that decides by itself what to play. A game whose scenes say their own `music` does not need
 * it: the viewport already plays that. It follows the volumes as they change, and falls silent while the game is paused.
 */
export function createJukebox(volumes: AudioSettingsStore, { random = chance }: { random?: () => number } = {}): Jukebox {
  const EMPTY: Playlist = { urls: [], order: "repeat" };
  let list = EMPTY, previous = EMPTY, at = 0, music: HTMLAudioElement | null = null, wanted = false;
  const effects = new Set<HTMLAudioElement>();
  const start = (element: HTMLAudioElement) => element.play().catch(() => undefined);

  const quiet = () => { wanted = false; if (music) { music.onended = null; music.pause(); } };
  const next = () => {
    const { urls, order } = list, url = urls[at];
    if (url === undefined) return quiet();
    music ??= new Audio();
    music.loop = order === "repeat" && urls.length === 1;
    music.onended = next;
    music.src = url;
    music.volume = volumes.getEffectiveVolume("music");
    wanted = true;
    // Refused without a gesture, or in a pause: `resume` tries again.
    if (!getPauseState().paused) void start(music);
    // Shuffled, any of the others.
    const ahead = order === "shuffle" && urls.length > 1 ? 1 + Math.floor(random() * (urls.length - 1)) : 1;
    at = order === "once" ? at + 1 : (at + ahead) % urls.length;
  };
  const change = (to: Playlist, from: number) => { previous = list; list = to; at = to.order === "shuffle" ? Math.floor(random() * to.urls.length) : from; next(); };
  const resume = () => { if (wanted && music?.paused && !music.ended) void start(music); };

  const offVolumes = volumes.subscribe(() => {
    if (music) music.volume = volumes.getEffectiveVolume("music");
    for (const element of effects) element.volume = volumes.getEffectiveVolume("sfx");
  });
  const offPause = usePauseStore.subscribe(({ paused }) => {
    if (paused) { music?.pause(); for (const element of effects) element.pause(); return; }
    resume();
    for (const element of effects) void start(element);
  });
  const stop = () => { quiet(); list = previous = EMPTY; for (const element of [...effects]) { element.pause(); element.onended?.(new Event("ended")); } };

  return {
    play: (urls, { order = "repeat", from = 0 } = {}) => change({ urls, order }, from),
    back: () => change(previous, 0),
    effect(sound) {
      if (getPauseState().paused) return;
      const url = typeof sound === "string" ? sound : URL.createObjectURL(sound), element = new Audio(url);
      const over = () => { effects.delete(element); if (typeof sound !== "string") URL.revokeObjectURL(url); };
      element.volume = volumes.getEffectiveVolume("sfx");
      element.onended = over;
      effects.add(element);
      element.play().catch(over);
    },
    resume, stop,
    dispose() { stop(); offVolumes(); offPause(); },
  };
}
