import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAudioSettingsStore } from "@pointclick-engine/engine-core";
import { DEFAULT_AUDIO_SETTINGS, HeadlessClock } from "@pointclick-engine/engine-core/advanced";

import { createSpeechVoice, speakLine, voiceFiles } from "../speech/spokenLine";

class FakeAudio extends EventTarget {
  static last: FakeAudio;
  src = ""; volume = 1; refuse = false;
  constructor() { super(); FakeAudio.last = this; }
  play() { return this.refuse ? Promise.reject(new Error("NotAllowed")) : Promise.resolve(); }
  pause() {}
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
beforeEach(() => vi.stubGlobal("Audio", FakeAudio));
afterEach(() => vi.unstubAllGlobals());
const start = (id: string | undefined, settings = createAudioSettingsStore(DEFAULT_AUDIO_SETTINGS)) => {
  const voice = createSpeechVoice(settings, voiceFiles("/voces", { known: new Set(["hola que tal"]) })), clock = new HeadlessClock(), onEnd = vi.fn(), onStart = vi.fn();
  return { clock, onEnd, onStart, stop: speakLine({ voice, id, ms: 1000, clock, onStart, onEnd }) };
};

it("with a voice it lasts as long as the recording, not the text", async () => {
  const { clock, onEnd, onStart } = start("hola que tal");
  await settle();
  expect([FakeAudio.last.src, onStart.mock.calls.length]).toEqual(["/voces/hola%20que%20tal.mp3", 1]);
  clock.advance(5000);
  expect(onEnd).not.toHaveBeenCalled();
  FakeAudio.last.dispatchEvent(new Event("ended"));
  expect(onEnd).toHaveBeenCalledTimes(1);
});

it.each([["without a recording", "otra"], ["without a name", undefined]])("%s, it lasts its time", (_, id) => {
  const { clock, onEnd, onStart } = start(id);
  clock.advance(999);
  expect(onEnd).not.toHaveBeenCalled();
  clock.advance(1);
  expect([onEnd.mock.calls.length, onStart.mock.calls.length]).toEqual([1, 0]);
});

it("if it does not get to play, it falls back to its time; and without volume it is not even asked for", async () => {
  const broken = start("hola que tal");
  await settle();
  FakeAudio.last.dispatchEvent(new Event("error"));
  broken.clock.advance(1000);
  expect(broken.onEnd).toHaveBeenCalledTimes(1);
  const settings = createAudioSettingsStore(DEFAULT_AUDIO_SETTINGS);
  settings.setMasterMuted(true);
  const muted = start("hola que tal", settings);
  muted.clock.advance(1000);
  expect(muted.onEnd).toHaveBeenCalledTimes(1);
});

it("silencing it does not tell, neither by the voice nor by the time", async () => {
  for (const id of ["hola que tal", "otra"]) {
    const { clock, onEnd, stop } = start(id);
    await settle();
    stop();
    if (id !== "otra") FakeAudio.last.dispatchEvent(new Event("ended"));
    clock.advance(5000);
    expect(onEnd).not.toHaveBeenCalled();
  }
});
