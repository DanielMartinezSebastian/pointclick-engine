/**
 * The video sequence of a classic adventure (a "cutscene"), in a normalised, stateless format (pure): still screens, fades, frame by frame animations
 * over the screen, voices with subtitles, background sound, music and waits. It is what the introductions of SCUMM and *Beneath a Steel Sky* do
 * (`Intro::nextPart` in ScummVM): an importer turns them into this and the renderer plays it (`CutscenePlayer`). Unlike `CinematicSequence` (an actor
 * that follows a route through the scene), here everything is pictures and audio in order.
 */

/**
 * Animation over the screen, with its frames in a sheet (`sheet`). Two shapes:
 * - whole frames: `columns` per row, each of `frameSize` pixels;
 * - patches (`patches`, like the delta sequences of classic games): each frame paints only what changes, `[sx, sy, width, height, dx, dy]` from the
 *   sheet to the screen (width 0: nothing changes). Much lighter when only a part moves (a fire, a mouth).
 */
export interface CutsceneAnimation {
  sheet: string;
  frames: number;
  /** How long each frame lasts (BASS: 60 ms). */
  frameMs: number;
  columns?: number;
  frameSize?: [number, number];
  patches?: Array<[number, number, number, number, number, number]>;
}

export type CutsceneStep =
  /** Puts a picture as the screen (without a fade: in the dark if the sequence has faded out). */
  | { show: string }
  /** Fade from black / to black, in ms (BASS: 32 steps of 20 ms). */
  | { fadeIn: number }
  | { fadeOut: number }
  /** Starts an animation over the screen; with `wait`, the sequence goes on when it ends. Its last frame stays. */
  | { animate: string; wait?: boolean }
  | { waitAnimation: true }
  | { stopAnimation: true }
  /** Voice (with its optional subtitle, and who speaks). It does not wait: `waitVoice` does. */
  | { voice: string; text?: string; speaker?: string }
  | { waitVoice: true }
  /** Background sound (one at a time), looped or once. */
  | { sound: string; loop?: boolean }
  | { stopSound: true }
  | { music: string }
  | { delay: number }
  /** Clears a strip of the screen (BASS: the 8 rows under the room). */
  | { clear: [number, number, number, number] };

export interface CutsceneSequence {
  id: string;
  /** Size of the screen in native pixels (BASS: 320x200). */
  size: [number, number];
  animations: Record<string, CutsceneAnimation>;
  steps: CutsceneStep[];
}

export type CutsceneStepKind = "show" | "fadeIn" | "fadeOut" | "animate" | "waitAnimation" | "stopAnimation"
  | "voice" | "waitVoice" | "sound" | "stopSound" | "music" | "delay" | "clear";

const KINDS: readonly CutsceneStepKind[] = ["show", "fadeIn", "fadeOut", "animate", "waitAnimation", "stopAnimation",
  "voice", "waitVoice", "sound", "stopSound", "music", "delay", "clear"];

/** What a step does (its distinctive key). */
export function cutsceneStepKind(step: CutsceneStep): CutsceneStepKind {
  const kind = KINDS.find((k) => k in step);
  if (!kind) throw new Error(`Unknown cutscene step: ${JSON.stringify(step)}`);
  return kind;
}

/** What is wrong with a sequence (empty if nothing is): unknown steps and undefined animations. */
export function validateCutscene(sequence: CutsceneSequence): string[] {
  const problems: string[] = [];
  sequence.steps.forEach((step, i) => {
    const kind = KINDS.find((k) => k in step);
    if (!kind) problems.push(`step ${i}: unknown`);
    else if (kind === "animate" && !sequence.animations[(step as { animate: string }).animate]) {
      problems.push(`step ${i}: animation "${(step as { animate: string }).animate}" is not defined`);
    }
  });
  for (const [id, anim] of Object.entries(sequence.animations)) {
    if (!(anim.frames > 0 && anim.frameMs > 0)) problems.push(`animation ${id}: frames y frameMs > 0`);
    else if (anim.patches ? anim.patches.length !== anim.frames : !(anim.columns && anim.columns > 0 && anim.frameSize)) {
      problems.push(`animation ${id}: one patch per frame, or columns and frameSize`);
    }
  }
  return problems;
}

/** Every file the sequence uses (to preload them). */
export function cutsceneAssets(sequence: CutsceneSequence): { images: string[]; audio: string[] } {
  const images = new Set<string>(Object.values(sequence.animations).map((a) => a.sheet));
  const audio = new Set<string>();
  for (const step of sequence.steps) {
    if ("show" in step) images.add(step.show);
    if ("voice" in step) audio.add(step.voice);
    if ("sound" in step) audio.add(step.sound);
    if ("music" in step) audio.add(step.music);
  }
  return { images: [...images], audio: [...audio] };
}

/**
 * What to paint for `frame`: `[sx, sy, width, height, dx, dy]` from the sheet to the screen (width 0: nothing). With whole frames, the entire cell at
 * (0, 0).
 */
export function cutsceneFrameRect(anim: CutsceneAnimation, frame: number): [number, number, number, number, number, number] {
  const f = Math.max(0, Math.min(anim.frames - 1, frame));
  if (anim.patches) return anim.patches[f] ?? [0, 0, 0, 0, 0, 0];
  const [w, h] = anim.frameSize ?? [0, 0];
  const columns = anim.columns ?? 1;
  return [(f % columns) * w, Math.floor(f / columns) * h, w, h, 0, 0];
}
