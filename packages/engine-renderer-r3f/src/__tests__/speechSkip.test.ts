import { describe, expect, it, vi } from "vitest";

import { hasSpeechSkip, registerSpeechSkip, skipSpeech } from "../speechSkip";

describe("salto del bocadillo", () => {
  it("sin bocadillo abierto no hay nada que saltar", () => {
    expect(hasSpeechSkip()).toBe(false);
    expect(skipSpeech()).toBe(false);
  });

  it("salta el bocadillo registrado y deja de hacerlo al retirarlo", () => {
    const skip = vi.fn();
    const off = registerSpeechSkip(skip);
    expect(skipSpeech()).toBe(true);
    expect(skip).toHaveBeenCalledTimes(1);
    off();
    expect(skipSpeech()).toBe(false);
    expect(skip).toHaveBeenCalledTimes(1);
  });

  it("retirar uno ya sustituido no quita el bocadillo nuevo", () => {
    const first = vi.fn();
    const second = vi.fn();
    const offFirst = registerSpeechSkip(first);
    const offSecond = registerSpeechSkip(second);
    offFirst();
    expect(skipSpeech()).toBe(true);
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    offSecond();
  });
});
