import { expect, it, vi } from "vitest";
import { createPreferences } from "../index";

const DEFAULTS = { subtitles: true, speed: 0.5, language: null as string | null, frame: "simple" };
const store = (text?: string) => { const data = new Map(text === undefined ? [] : [["p", text]]); return { data, getItem: vi.fn((k: string) => data.get(k) ?? null), setItem: (k: string, v: string) => void data.set(k, v) }; };
const make = (storage: ReturnType<typeof store>) => createPreferences(storage, {
  key: "p", defaults: DEFAULTS, read: { language: (v) => (typeof v === "string" ? v : undefined), frame: (v) => (v === "tv" || v === "simple" ? v : undefined) },
});

it("lee una vez, valida cada campo y guarda lo que cambia", () => {
  const storage = store(JSON.stringify({ subtitles: "sí", speed: 0.8, language: "es", frame: "roto", old: 1 })), preferences = make(storage), heard = vi.fn();
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(preferences.get()).toEqual({ subtitles: true, speed: 0.8, language: "es", frame: "simple" });
  expect(preferences.get()).toBe(preferences.get());
  const off = preferences.subscribe(heard);
  preferences.set({ frame: "tv" });
  off();
  preferences.set({ speed: 1 });
  expect([heard.mock.calls.length, storage.getItem.mock.calls.length]).toEqual([1, 1]);
  expect(make(storage).get()).toEqual({ subtitles: true, speed: 1, language: "es", frame: "tv" });
  preferences.reset(["language"]);
  expect(preferences.get()).toEqual({ ...DEFAULTS, language: "es" });
});

it.each(["{roto", "null", "7", undefined])("con el almacén así (%s), los valores por defecto", (text) => {
  expect(make(store(text)).get()).toEqual(DEFAULTS);
});

it("sin poder guardar, dura lo que la página", () => {
  const preferences = createPreferences({ getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } }, { key: "p", defaults: DEFAULTS });
  preferences.set({ speed: 1 });
  expect(preferences.get().speed).toBe(1);
});
