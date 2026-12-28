"use client";
// Voces, efectos y música. El juego los pide por número de «canción»: unas son melodías que se encadenan y otras, un efecto.
import { createAudioSettingsStore, usePauseStore } from "@pointclick-engine/engine-core";
import { bindAudioPersistence, createSpeechVoice, createVoiceBank, webStorage } from "@pointclick-engine/engine-renderer-r3f";
import { ASSETS, VOICES } from "../../../demo-content/queen";
import table from "../../../demo-content/queen/songs.json";

export const audio = createAudioSettingsStore();
let bound = false;
/** Recupera los volúmenes elegidos y los guarda al cambiarlos. */
export function rememberVolumes(): void { if (!bound) { bound = true; bindAudioPersistence(audio, { getItem: (key) => webStorage.getItem(`queen:${key}`), setItem: (key, value) => webStorage.setItem(`queen:${key}`, value), removeItem: (key) => webStorage.removeItem(`queen:${key}`) }); } }

const VOICE_ID = new Map(VOICES.map((name, i) => [name, i]));
let bank: ReturnType<typeof createVoiceBank> | null = null;
/** Una grabación por su nombre en el juego, o `null` si no existe. */
async function recording(name: string): Promise<Blob | null> {
  const id = VOICE_ID.get(name);
  if (id === undefined) return null;
  bank ??= createVoiceBank(`${ASSETS}/voice/index.json`);
  await bank.ready;
  return bank.line(id);
}
export const voice = createSpeechVoice(audio, recording);

// ── Melodías ──
const JUNGLE = 3, JUNGLE_LIST = [15, 16, 17, 18, 7, 8, 9, 10, 11, 12, 13, 14], OTHER_LIST = 1000, PREVIOUS = 2000, RANDOM = 0, REPEAT = 1, MUSIC = new Set(table.music);
let element: HTMLAudioElement | null = null, list: number[] = [], previous: number[] = [], at = 0, mode = REPEAT, wanted = false;
const level = () => { if (element) element.volume = audio.getEffectiveVolume("music"); };
function next(): void {
  if (!list.length) return stopMusic();
  const n = list[at]!;
  if (mode === RANDOM && list.length > 1) { let i = at; while (i === at) i = Math.floor(Math.random() * list.length); at = i; } else at++;
  if (at >= list.length) { if (mode === REPEAT) at = 0; else if (mode !== RANDOM) list = list.slice(0, 0); else at = 0; }
  const el = (element ??= new Audio());
  el.loop = mode === REPEAT && list.length === 1;
  el.onended = next;
  el.src = `${ASSETS}/music/${n}.ogg`;
  level(); wanted = true;
  void el.play().catch(() => undefined); // sin gesto todavía: lo reintenta `resumeMusic`
}
function playList(tune: number): void {
  const found = table.tunes[tune - 1];
  if (!found) return;
  if (tune === JUNGLE) { previous = list; list = JUNGLE_LIST; mode = RANDOM; at = Math.floor(Math.random() * list.length); return next(); }
  const first = found.list[0] ?? 0;
  if (first === PREVIOUS) { list = previous; at = 0; mode = REPEAT; return next(); }
  if (first > OTHER_LIST) return playList(first - OTHER_LIST);
  const songs = found.list.filter((n) => MUSIC.has(n));
  if (!songs.length) return;
  previous = list; list = songs; mode = found.mode; at = mode === RANDOM ? Math.floor(Math.random() * songs.length) : 0;
  next();
}
/** Es una melodía que sustituye a la que suena (y no un efecto). */
export const isMusic = (id: number) => { const song = table.songs[id - 1]; return song?.override === 1 && !table.tunes[song.tune! - 1]?.sfx; };
export function playSong(id: number): void {
  const song = table.songs[id - 1], tune = song && table.tunes[song.tune! - 1];
  if (!song || !tune) return;
  if (tune.sfx) return playSound(table.sfx[tune.sfx - 1]!);
  if (song.override === 1) playList(song.tune!);
}
export function playNoise(id: number): void { const name = table.sfx[id - 1]; if (name) playSound(name); }
export function stopMusic(): void { wanted = false; list = []; if (element) { element.onended = null; element.pause(); } }
/** Tras un gesto o al volver de la pausa, sigue la música que debería sonar. */
export function resumeMusic(): void { if (wanted && element?.paused && !element.ended) void element.play().catch(() => undefined); }

// ── Efectos ──
const playing = new Set<HTMLAudioElement>();
function playSound(name: string): void {
  void recording(name).then((blob) => {
    if (!blob || usePauseStore.getState().paused) return;
    const url = URL.createObjectURL(blob), el = new Audio(url), over = () => { playing.delete(el); URL.revokeObjectURL(url); };
    el.volume = audio.getEffectiveVolume("sfx"); el.onended = over; playing.add(el);
    void el.play().catch(over);
  });
}
audio.subscribe(() => { level(); for (const el of playing) el.volume = audio.getEffectiveVolume("sfx"); });
usePauseStore.subscribe(({ paused }) => { if (paused) { element?.pause(); for (const el of playing) el.pause(); } else { resumeMusic(); for (const el of playing) void el.play().catch(() => undefined); } });
export function silence(): void { stopMusic(); for (const el of playing) el.pause(); playing.clear(); }
