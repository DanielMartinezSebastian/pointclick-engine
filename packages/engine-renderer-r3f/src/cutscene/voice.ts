/** Sets the waits up before playing: an error, or autoplay being blocked, also ends the voice. */
export function playCutsceneVoice(el: HTMLAudioElement, onEnd: () => void) {
  let finished = false;
  let resolveDone = () => {};
  const done = new Promise<void>((resolve) => { resolveDone = resolve; });
  const finish = () => {
    if (finished) return;
    finished = true;
    el.removeEventListener("ended", finish);
    el.removeEventListener("error", finish);
    onEnd();
    resolveDone();
  };
  el.addEventListener("ended", finish);
  el.addEventListener("error", finish);
  try { void el.play().catch(finish); } catch { finish(); }
  return { done, stop: () => { el.pause(); finish(); } };
}
