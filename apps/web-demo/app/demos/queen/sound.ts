"use client";
// Voices, effects and music. The game asks for them by "song" number: some are tunes that follow one another and others, a single effect.
import { createSpeechVoice, createVoiceBank } from "@pointclick-engine/engine-renderer-r3f";
import { createJukebox } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ASSETS, VOICES } from "../../../demo-content/queen";
import { audio } from "./preferences";
import table from "../../../demo-content/queen/songs.json";

const VOICE_ID = new Map(VOICES.map((name, i) => [name, i]));
let bank: ReturnType<typeof createVoiceBank> | null = null;
/** A recording by the name the game gives it, or `null` if there is none. */
async function recording(name: string): Promise<Blob | null> {
  const id = VOICE_ID.get(name);
  if (id === undefined) return null;
  bank ??= createVoiceBank(`${ASSETS}/voice/index.json`);
  await bank.ready;
  return bank.line(id);
}
export const voice = createSpeechVoice(audio, recording);

// ── Tunes ──
const jukebox = createJukebox(audio), MUSIC = new Set(table.music), files = (songs: number[]) => songs.map((n) => `${ASSETS}/music/${n}.ogg`);
/** What the original tables mean: the jungle shuffles its own list, a song above `OTHER_LIST` is another list, and `PREVIOUS` goes back. */
const JUNGLE = 3, JUNGLE_LIST = [15, 16, 17, 18, 7, 8, 9, 10, 11, 12, 13, 14], OTHER_LIST = 1000, PREVIOUS = 2000, ORDERS = ["shuffle", "repeat"] as const;
function playTune(tune: number): void {
  const found = table.tunes[tune - 1], first = found?.list[0] ?? 0;
  if (!found) return;
  if (tune === JUNGLE) return jukebox.play(files(JUNGLE_LIST), { order: "shuffle" });
  if (first === PREVIOUS) return jukebox.back();
  if (first > OTHER_LIST) return playTune(first - OTHER_LIST);
  const songs = found.list.filter((n) => MUSIC.has(n));
  if (songs.length) jukebox.play(files(songs), { order: ORDERS[found.mode] ?? "once" });
}
const playSound = (name: string) => void recording(name).then((blob) => { if (blob) jukebox.effect(blob); });

/** A tune that takes over from the one playing, and not an effect. */
export const isMusic = (id: number) => { const song = table.songs[id - 1]; return song?.override === 1 && !table.tunes[song.tune! - 1]?.sfx; };
export function playSong(id: number): void {
  const song = table.songs[id - 1], tune = song && table.tunes[song.tune! - 1];
  if (!song || !tune) return;
  if (tune.sfx) playSound(table.sfx[tune.sfx - 1]!); else if (song.override === 1) playTune(song.tune!);
}
export function playNoise(id: number): void { const name = table.sfx[id - 1]; if (name) playSound(name); }
/** After a gesture, the music that should be playing. */
export const resumeMusic = jukebox.resume;
export const silence = jukebox.stop;
