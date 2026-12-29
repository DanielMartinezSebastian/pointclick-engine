import { createAudioSettingsStore, DEFAULT_AUDIO_SETTINGS, usePauseStore } from "@pointclick-engine/engine-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createJukebox, type Jukebox } from "../audio/jukebox";

class FakeAudio {
  static made: FakeAudio[] = [];
  src: string; volume = 1; loop = false; paused = true; ended = false; onended: (() => void) | null = null;
  constructor(src = "") { this.src = src; FakeAudio.made.push(this); }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  finish() { this.paused = true; this.onended?.(); }
}
let box: Jukebox;
const settings = () => createAudioSettingsStore({ ...DEFAULT_AUDIO_SETTINGS, masterVolume: 1, musicVolume: 0.5, sfxVolume: 0.25 });
const music = () => FakeAudio.made[0]!;

beforeEach(() => { FakeAudio.made = []; vi.stubGlobal("Audio", FakeAudio); usePauseStore.setState({ paused: false }); });
afterEach(() => { box.dispose(); vi.unstubAllGlobals(); usePauseStore.setState({ paused: false }); });

describe("jukebox", () => {
  it("goes around a list, plays another one and comes back", () => {
    box = createJukebox(settings());
    box.play(["a", "b"]);
    const heard = [music().src]; for (let i = 0; i < 2; i++) { music().finish(); heard.push(music().src); }
    expect(heard).toEqual(["a", "b", "a"]);
    box.play(["c"]);
    expect([music().src, music().loop]).toEqual(["c", true]);
    box.back();
    expect([music().src, music().loop]).toEqual(["a", false]);
  });

  it("shuffles without repeating, and `once` ends in silence", () => {
    box = createJukebox(settings(), { random: () => 0.99 });
    box.play(["a", "b", "c"], { order: "shuffle" });
    const heard = [music().src]; for (let i = 0; i < 5; i++) { music().finish(); heard.push(music().src); }
    expect(heard[0]).toBe("c");
    expect(heard.slice(1).every((url, i) => url !== heard[i])).toBe(true);
    box.play(["x"], { order: "once" }); music().finish();
    expect(music().paused).toBe(true);
  });

  it("follows the volumes and falls silent in a pause, effects included", () => {
    const volumes = settings(); box = createJukebox(volumes);
    box.play(["a"]); box.effect("boom");
    const boom = FakeAudio.made[1]!;
    expect([music().volume, boom.volume]).toEqual([0.5, 0.25]);
    volumes.setMusicVolume(0.2);
    expect(music().volume).toBeCloseTo(0.2);
    usePauseStore.setState({ paused: true });
    expect([music().paused, boom.paused]).toEqual([true, true]);
    box.play(["b"]); box.effect("late");
    expect([music().paused, FakeAudio.made.length]).toEqual([true, 2]);
    usePauseStore.setState({ paused: false });
    expect([music().src, music().paused, boom.paused]).toEqual(["b", false, false]);
  });
});
