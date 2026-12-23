import { describe, expect, it, vi } from "vitest";
import { playCutsceneVoice } from "../cutscene/voice";

function audio(play = () => Promise.resolve()) {
  return Object.assign(new EventTarget(), { play: vi.fn(play), pause: vi.fn() }) as unknown as HTMLAudioElement;
}

describe("voz de una cinemática", () => {
  it("espera al final y limpia ambos listeners una sola vez", async () => {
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
  it("un bloqueo de autoplay libera waitVoice", async () => {
    const el = audio(() => Promise.reject(new Error("NotAllowedError")));
    const ended = vi.fn();
    await playCutsceneVoice(el, ended).done;
    expect(ended).toHaveBeenCalledTimes(1);
  });
  it("un error de carga libera waitVoice", async () => {
    const el = audio(), ended = vi.fn();
    const playing = playCutsceneVoice(el, ended);
    el.dispatchEvent(new Event("error"));
    await playing.done;
    expect(ended).toHaveBeenCalledOnce();
  });
  it("saltar o reemplazar una voz la pausa y libera la espera", async () => {
    const el = audio(), ended = vi.fn();
    const playing = playCutsceneVoice(el, ended);
    playing.stop();
    playing.stop();
    await playing.done;
    expect(el.pause).toHaveBeenCalled();
    expect(ended).toHaveBeenCalledOnce();
  });
});
