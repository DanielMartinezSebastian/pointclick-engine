import { describe, expect, it, vi } from "vitest";

import { createGameSettings, matchLanguage, type GameLanguage, type KeyValueStoragePort } from "../index";

const LANGUAGES: GameLanguage<"es" | "en" | "pt">[] = [{ id: "es", label: "Español", also: ["ca", "eu", "gl"] }, { id: "en", label: "English" }, { id: "pt", label: "Português" }];
const memory = (start: Record<string, string> = {}) => {
  const data = new Map(Object.entries(start));
  return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), removeItem: (key: string) => void data.delete(key) };
};
const make = (storage: KeyValueStoragePort = memory(), inherit?: Parameters<typeof createGameSettings<{ largeText: boolean }>>[1]["inherit"]) =>
  createGameSettings(storage, { key: "game", languages: LANGUAGES, defaults: { largeText: false }, preferred: () => ["fr", "gl-ES"], inherit });

describe("settings of a game", () => {
  it("the language: the chosen one; if not, one the player understands; if not, English", () => {
    expect(matchLanguage(["ja", "pt-BR"], LANGUAGES)).toBe("pt");
    expect(matchLanguage(["ja"], LANGUAGES)).toBe("en");
    expect(matchLanguage([], [LANGUAGES[0]!])).toBe("es");
    const settings = make();
    expect(settings.language()).toBe("es");
    settings.set({ language: "pt" });
    expect(settings.language()).toBe("pt");
    settings.set({ language: "klingon" });
    expect(settings.language()).toBe("es");
  });

  it("everything is stored together and comes back on opening", () => {
    const storage = memory(), first = make(storage);
    first.start();
    first.volumes.setMusicVolume(0.2);
    first.set({ subtitles: false, largeText: true });
    const again = make(storage);
    again.start();
    expect([again.volumes.getState().musicVolume, again.get().subtitles, again.get().largeText]).toEqual([0.2, false, true]);
    expect([...storage.data.keys()]).toEqual(["game"]);
  });

  it("resetting leaves the language and brings back the rest", () => {
    const settings = make();
    settings.start();
    settings.volumes.setVoiceVolume(0.1);
    settings.set({ language: "en", subtitles: false, largeText: true });
    settings.reset();
    expect([settings.get().language, settings.get().subtitles, settings.get().largeText, settings.volumes.getState().voiceVolume]).toEqual(["en", true, false, 1]);
  });

  it("inherits what was stored under the old keys, once and without overwriting the new", () => {
    const storage = memory({ lang: "pt", old: JSON.stringify({ musicMuted: true, musicVolume: 0.9, sfxVolume: 0.3 }), game: JSON.stringify({ largeText: true }) });
    const inherit = vi.fn((from: KeyValueStoragePort) => ({ language: from.getItem("lang"), largeText: false, audio: JSON.parse(from.getItem("old")!) as object }));
    const settings = make(storage, inherit);
    settings.start();
    expect([settings.language(), settings.get().largeText, settings.volumes.getState().musicMuted, settings.volumes.getState().musicVolume, settings.volumes.getState().sfxVolume]).toEqual(["pt", true, true, 0.9, 0.3]);
    make(storage, inherit).start();
    expect(inherit).toHaveBeenCalledTimes(1);
  });

  it("what each button does and how long holding takes are common, and a time that makes no sense is left out", () => {
    const settings = make(memory({ game: JSON.stringify({ swapButtons: true, longPressMs: 5 }) }));
    settings.start();
    expect([settings.get().swapButtons, settings.get().longPressMs]).toEqual([true, 400]);
    settings.set({ longPressMs: 800 });
    settings.reset();
    expect([settings.get().swapButtons, settings.get().longPressMs]).toEqual([false, 400]);
  });

  it("a broken or blocked storage breaks nothing", () => {
    const blocked: KeyValueStoragePort = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); }, removeItem: () => {} };
    for (const storage of [memory({ game: "{broken" }), memory({ game: JSON.stringify({ audio: { musicVolume: 7 }, subtitles: "yes" }) }), blocked]) {
      const settings = make(storage);
      settings.start();
      expect([settings.get().subtitles, settings.volumes.getState().musicVolume]).toEqual([true, 0.6]);
      settings.volumes.setMusicVolume(0.5);
      expect(settings.volumes.getState().musicVolume).toBe(0.5);
    }
  });
});
