import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WebAudioAdapter } from "../audio/webAudioAdapter";

interface FakeAudioInstance {
  src: string;
  preload: string;
  loop: boolean;
  volume: number;
  currentTime: number;
  paused: boolean;
  ended: boolean;
  play: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
  load: ReturnType<typeof vi.fn>;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
}

const audioInstances: FakeAudioInstance[] = [];

function FakeAudio(this: FakeAudioInstance, url: string) {
  this.src = url;
  this.preload = "";
  this.loop = false;
  this.volume = 1;
  this.currentTime = 0;
  this.paused = true;
  this.ended = false;
  this.play = vi.fn().mockImplementation(() => {
    this.paused = false;
    return Promise.resolve();
  });
  this.pause = vi.fn().mockImplementation(() => {
    this.paused = true;
  });
  this.load = vi.fn();
  this.addEventListener = vi.fn();
  this.removeEventListener = vi.fn();
  audioInstances.push(this);
}

function unlockAdapter() {
  // The adapter queues plays until a user gesture. Simulate it.
  const handlers = (globalThis as unknown as { __windowHandlers: Map<string, Array<EventListenerOrEventListenerObject>> }).__windowHandlers;
  const pointerHandlers = handlers.get("pointerdown") ?? [];
  for (const h of pointerHandlers) {
    if (typeof h === "function") h(new Event("pointerdown"));
  }
}

beforeEach(() => {
  audioInstances.length = 0;
  const handlers = new Map<string, Array<EventListenerOrEventListenerObject>>();
  (globalThis as unknown as { __windowHandlers?: Map<string, Array<EventListenerOrEventListenerObject>> }).__windowHandlers = handlers;
  vi.stubGlobal("window", {
    addEventListener: (name: string, h: EventListenerOrEventListenerObject) => {
      const list = handlers.get(name) ?? [];
      list.push(h);
      handlers.set(name, list);
    },
    removeEventListener: (
      name: string,
      h: EventListenerOrEventListenerObject,
    ) => {
      const list = handlers.get(name) ?? [];
      handlers.set(
        name,
        list.filter((x) => x !== h),
      );
    },
  });
  vi.stubGlobal("Audio", FakeAudio as unknown as typeof Audio);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("WebAudioAdapter — mute semantics", () => {
  it("unlocks while capturing with any valid gesture, and stops listening when the music plays", async () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const adapter = new WebAudioAdapter();
    adapter.playMusic({ id: "bass", url: "/bass.ogg", category: "music" });
    // With a finger, `pointerdown` does not activate the page in Chrome: `pointerup`, `touchend` and `click` too.
    for (const type of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) {
      expect(add).toHaveBeenCalledWith(type, expect.any(Function), { capture: true });
    }
    unlockAdapter();
    expect(audioInstances[0].play).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    await Promise.resolve();
    expect(remove).toHaveBeenCalledWith("pointerdown", expect.any(Function), true);
    expect(remove).toHaveBeenCalledWith("touchend", expect.any(Function), true);
    adapter.dispose();
  });
  it("if the browser rejects the music, the next gesture tries again", async () => {
    const adapter = new WebAudioAdapter();
    adapter.playMusic({ id: "bass", url: "/bass.ogg", category: "music" });
    const el = audioInstances[0];
    // First gesture without permission (like `pointerdown` with a finger): the pending one and the retry are rejected.
    const denied = () => Promise.reject(new DOMException("no gesture", "NotAllowedError"));
    el.play.mockImplementationOnce(denied).mockImplementationOnce(denied);
    unlockAdapter();
    await Promise.resolve();
    expect(el.paused).toBe(true);
    unlockAdapter();
    expect(el.play).toHaveBeenCalledTimes(3);
    expect(el.paused).toBe(false);
    // Asking for the same track again does not create another or start it again.
    adapter.playMusic({ id: "bass", url: "/bass.ogg", category: "music" });
    expect(audioInstances).toHaveLength(1);
    adapter.dispose();
  });
  it("keeps the loop and the position on getting the same track again", () => {
    const adapter = new WebAudioAdapter();
    unlockAdapter();
    const track = { id: "bass", url: "/bass.ogg", category: "music" as const, loop: true };
    adapter.playMusic(track);
    audioInstances[0].currentTime = 12;
    adapter.playMusic(track);
    expect(audioInstances).toHaveLength(1);
    expect(audioInstances[0].loop).toBe(true);
    expect(audioInstances[0].currentTime).toBe(12);
    expect(audioInstances[0].play).toHaveBeenCalledTimes(1);
    adapter.dispose();
    expect(audioInstances[0].paused).toBe(true);
  });

  it("a track without a loop is not repeated at the end, with a gesture or on asking for it again", () => {
    const adapter = new WebAudioAdapter();
    const track = { id: "once", url: "/once.ogg", category: "music" as const, loop: false };
    adapter.playMusic(track);
    unlockAdapter();
    const el = audioInstances[0];
    expect(el.loop).toBe(false);
    el.paused = true; el.ended = true;
    unlockAdapter();
    adapter.playMusic(track);
    expect(audioInstances).toHaveLength(1);
    expect(el.play).toHaveBeenCalledTimes(1);
    adapter.dispose();
  });

  it("two changes in a row do not leave the track in between playing", () => {
    vi.useFakeTimers();
    const adapter = new WebAudioAdapter();
    unlockAdapter();
    for (const url of ["/a.ogg", "/b.ogg", "/c.ogg"]) adapter.playMusic({ id: url, url, category: "music" }, { fadeMs: 200 });
    vi.advanceTimersByTime(500);
    expect(audioInstances.map((el) => el.paused)).toEqual([true, true, false]);
    adapter.dispose();
    vi.useRealTimers();
  });

  it("dispose removes the unlocking gestures and drops the pending music", () => {
    const adapter = new WebAudioAdapter();
    adapter.playMusic({ id: "bass", url: "/bass.ogg", category: "music" });
    expect(audioInstances[0].play).not.toHaveBeenCalled();
    adapter.dispose();
    const handlers = (globalThis as unknown as { __windowHandlers: Map<string, unknown[]> }).__windowHandlers;
    expect(handlers.get("pointerdown")).toHaveLength(0);
    expect(handlers.get("keydown")).toHaveLength(0);
    unlockAdapter();
    expect(audioInstances[0].play).not.toHaveBeenCalled();
    expect(audioInstances[0].paused).toBe(true);
  });
  it("playSound does NOT play when master is muted, even with explicit volume", () => {
    const adapter = new WebAudioAdapter();
    unlockAdapter();
    adapter.setMuted("master", true);

    adapter.playSound(
      { id: "speak", url: "/speak.mp3", category: "sfx" },
      { volume: 0.35 },
    );

    expect(audioInstances).toHaveLength(0);
  });

  it("playSound does NOT play when category sfx is muted, even with explicit volume", () => {
    const adapter = new WebAudioAdapter();
    unlockAdapter();
    adapter.setMuted("sfx", true);

    adapter.playSound(
      { id: "speak", url: "/speak.mp3", category: "sfx" },
      { volume: 0.35 },
    );
    adapter.playSound(
      { id: "ui", url: "/click.mp3", category: "ui" },
      { volume: 0.5 },
    );
    adapter.playSound({
      id: "amb",
      url: "/amb.mp3",
      category: "ambient",
    });

    expect(audioInstances).toHaveLength(0);
  });

  it("playSound DOES play when sfx is muted but music is not (music category)", () => {
    const adapter = new WebAudioAdapter();
    unlockAdapter();
    adapter.setMuted("sfx", true);

    adapter.playSound({ id: "track", url: "/m.mp3", category: "music" });

    expect(audioInstances).toHaveLength(1);
    expect(audioInstances[0].play).toHaveBeenCalled();
  });

  it("explicit per-play volume is scaled by master volume", () => {
    const adapter = new WebAudioAdapter();
    unlockAdapter();
    adapter.setVolume("master", 0.5);

    adapter.playSound(
      { id: "speak", url: "/speak.mp3", category: "sfx" },
      { volume: 0.4 },
    );

    expect(audioInstances).toHaveLength(1);
    expect(audioInstances[0].volume).toBeCloseTo(0.2);
  });

  it("master-mute toggling re-enables sounds after being muted", () => {
    const adapter = new WebAudioAdapter();
    unlockAdapter();
    adapter.setMuted("master", true);
    adapter.playSound({ id: "x", url: "/x.mp3", category: "sfx" });
    expect(audioInstances).toHaveLength(0);

    adapter.setMuted("master", false);
    adapter.playSound({ id: "x", url: "/x.mp3", category: "sfx" });
    expect(audioInstances).toHaveLength(1);
  });
});

it("created after a gesture, the music plays without waiting for another", () => {
  vi.stubGlobal("navigator", { userActivation: { hasBeenActive: true } });
  const adapter = new WebAudioAdapter();
  adapter.playMusic({ id: "m", url: "/m.ogg", category: "music" });
  expect(audioInstances[0]!.play).toHaveBeenCalled();
  adapter.dispose();
});
