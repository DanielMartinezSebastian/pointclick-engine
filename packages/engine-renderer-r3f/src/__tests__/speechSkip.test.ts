import { describe, expect, it, vi } from "vitest";

import { hasSpeechSkip, registerSpeechSkip, skipSpeech } from "../speechSkip";

describe("skipping the bubble", () => {
  it("without an open bubble there is nothing to skip", () => {
    expect(hasSpeechSkip()).toBe(false);
    expect(skipSpeech()).toBe(false);
  });

  it("skips the registered bubble, and stops doing it once it is removed", () => {
    const skip = vi.fn();
    const off = registerSpeechSkip(skip);
    expect(skipSpeech()).toBe(true);
    expect(skip).toHaveBeenCalledTimes(1);
    off();
    expect(skipSpeech()).toBe(false);
    expect(skip).toHaveBeenCalledTimes(1);
  });

  it("removing one that has been replaced does not remove the new bubble", () => {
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
