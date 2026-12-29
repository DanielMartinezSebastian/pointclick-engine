import { describe, expect, it, vi } from "vitest";
import { playCutsceneVoice } from "../cutscene/voice";

function audio(play = () => Promise.resolve()) {
  return Object.assign(new EventTarget(), { play: vi.fn(play), pause: vi.fn() }) as unknown as HTMLAudioElement;
}

describe("voice of a cinematic", () => {
  it("waits for the end and cleans both listeners only once", async () => {
    const el = audio(), ended = vi.fn();
    const remove = vi.spyOn(el, "removeEventListener");
    const playing = playCutsceneVoice(el, ended);
    expect(ended).not.toHaveBeenCalled();
    el.dispatchEvent(new Event("ended"));
    el.dispatchEvent(new Event("error"));
    await playing.done;
    expect(ended).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(2);
  });
  it("blocked autoplay releases waitVoice", async () => {
    const el = audio(() => Promise.reject(new Error("NotAllowedError")));
    const ended = vi.fn();
    await playCutsceneVoice(el, ended).done;
    expect(ended).toHaveBeenCalledTimes(1);
  });
  it("a loading error releases waitVoice", async () => {
    const el = audio(), ended = vi.fn();
    const playing = playCutsceneVoice(el, ended);
    el.dispatchEvent(new Event("error"));
    await playing.done;
    expect(ended).toHaveBeenCalledOnce();
  });
  it("skipping or replacing a voice pauses it and releases the wait", async () => {
    const el = audio(), ended = vi.fn();
    const playing = playCutsceneVoice(el, ended);
    playing.stop();
    playing.stop();
    await playing.done;
    expect(el.pause).toHaveBeenCalled();
    expect(ended).toHaveBeenCalledOnce();
  });
});
