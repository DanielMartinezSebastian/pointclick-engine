import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAudioSettingsStore, usePauseStore } from "@pointclick-engine/engine-core";
import { DEFAULT_AUDIO_SETTINGS } from "@pointclick-engine/engine-core/advanced";

import { createVoiceBank } from "../audio/voiceBank";
import { createVoicePlayer } from "../audio/voicePlayer";

class FakeAudio extends EventTarget {
  static last: FakeAudio;
  src = ""; volume = 1; paused = true; refuse = false;
  constructor() { super(); FakeAudio.last = this; }
  play() { if (this.refuse) return Promise.reject(new Error("NotAllowed")); this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const calls = () => ({ onStart: vi.fn(), onEnd: vi.fn(), onFail: vi.fn() });
const voice = () => Promise.resolve(new Blob(["a"]));

beforeEach(() => {
  vi.stubGlobal("Audio", FakeAudio);
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});
afterEach(() => { usePauseStore.setState({ paused: false }); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("the bank takes each phrase out of its block, and tries again if the network fails", async () => {
  let broken = true;
  const fetched = vi.fn(async (url: string) => {
    if (url.endsWith("index.json")) return { ok: true, json: async () => ({ 1: ["a.bin", [[32, 2], [40, 3]]] }) };
    if (broken) throw new Error("red");
    return { ok: true, arrayBuffer: async () => new TextEncoder().encode("aabbb").buffer };
  });
  vi.stubGlobal("fetch", fetched);
  const bank = createVoiceBank("/v/index.json");
  await bank.ready;
  expect([bank.has(40), bank.has(41)]).toEqual([true, false]);
  expect(bank.urls([40, 32, 7])).toEqual(["/v/a.bin"]);
  expect(await bank.line(40)).toBeNull();
  broken = false;
  expect(await (await bank.line(40))!.text()).toBe("bbb");
  expect(await (await bank.line(32))!.text()).toBe("aa");
  expect(fetched).toHaveBeenCalledTimes(3);
  expect(await bank.line(7)).toBeNull();
});

it("tells when it starts and when it ends; a new phrase cuts the previous one without taking it as ended", async () => {
  const player = createVoicePlayer(createAudioSettingsStore(DEFAULT_AUDIO_SETTINGS)), one = calls(), two = calls();
  player.say(voice(), one);
  await settle();
  expect(one.onStart).toHaveBeenCalledTimes(1);
  player.say(voice(), two);
  await settle();
  FakeAudio.last.dispatchEvent(new Event("ended"));
  expect(one.onEnd).not.toHaveBeenCalled();
  expect(two.onEnd).toHaveBeenCalledTimes(1);
});

it("the pause of the game stops it, and afterwards it goes on", async () => {
  const player = createVoicePlayer(createAudioSettingsStore(DEFAULT_AUDIO_SETTINGS)), line = calls();
  player.say(voice(), line);
  await settle();
  usePauseStore.setState({ paused: true });
  expect(FakeAudio.last.paused).toBe(true);
  usePauseStore.setState({ paused: false });
  expect(FakeAudio.last.paused).toBe(false);
  await settle();
  expect(line.onFail).not.toHaveBeenCalled();
});

it("without a recording, muted or without permission, the text goes on at its own pace", async () => {
  const settings = createAudioSettingsStore(DEFAULT_AUDIO_SETTINGS), player = createVoicePlayer(settings);
  const missing = calls(), muted = calls(), refused = calls();
  player.say(Promise.resolve(null), missing);
  await settle();
  expect(missing.onFail).toHaveBeenCalledTimes(1);
  settings.setMasterMuted(true);
  player.say(voice(), muted);
  await settle();
  expect(muted.onFail).toHaveBeenCalledTimes(1);
  settings.setMasterMuted(false);
  FakeAudio.last.refuse = true;
  player.say(voice(), refused);
  await settle();
  expect(refused.onFail).toHaveBeenCalledTimes(1);
  expect(refused.onStart).not.toHaveBeenCalled();
});
