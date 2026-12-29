import { bindGame, scoped } from "@pointclick-engine/engine-core/advanced";

/**
 * Skipping the bubble with a click or a tap anywhere in the game.
 *
 * There is only one bubble at a time (the player's or an NPC's): the open one registers its skip here, and the viewport calls it on a press over the
 * canvas.
 */
type SkipHandler = () => void | boolean;

const activeSkip = scoped<SkipHandler | null>(() => null);

/**
 * Registers the skip of the open bubble. If it returns `false`, the gesture goes on to the scene: background chatter, which does not take control
 * away, should not take the clicks. Returns the function that removes it.
 */
export function registerSpeechSkip(handler: SkipHandler): () => void {
  activeSkip.set(handler);
  return bindGame(() => {
    if (activeSkip.get() === handler) activeSkip.set(null);
  });
}

/** There is an open bubble that can be skipped. */
export function hasSpeechSkip(): boolean {
  return activeSkip.get() !== null;
}

/**
 * Skips the open bubble: if the line is being typed, it completes it; if it is already complete, it closes it (unless it waits for a choice). Returns
 * `true` if the gesture has been spent.
 */
export function skipSpeech(): boolean {
  const skip = activeSkip.get();
  return skip !== null && skip() !== false;
}
