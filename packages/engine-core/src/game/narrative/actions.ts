import type { FocusRadii, GameVec2, GameVec3, NpcFacing, PlacedSceneItem } from "../types";
import type { FlagValue } from "../state/worldStateStore";
import type { SceneTransitionKind } from "../state/curtainStore";
import type { Condition } from "./conditions";

/**
 * Actions: serialisable data that says WHAT happens, in order. The sequencer (sequencer.ts) runs them by dispatching existing commands and waiting
 * for events.
 */
export type Action =
  | { branch: Branch[] }
  | { say: string; speaker?: string; voice?: string; ms?: number } // key of the line; waits for it to close
  | { setFlag: string; value?: FlagValue } // true by default
  | { giveItem: string }
  | { removeItem: string }
  | { placeItem: PlacedSceneItem }
  | { removePlacedItem: string }
  | { changeScene: string; spawnPosition?: GameVec3; transition?: SceneTransitionKind; ms?: number } // with `transition`, waits until the new one can be seen
  | { cover: SceneTransitionKind; ms?: number } // closes the curtain and waits until it covers
  | { uncover: true } // waits until the scene is complete and opens the curtain
  // Waits for the walk to end or be aborted. With `through`, it gets there even if the destination is outside the walkable area; with `straight`, it
  // also goes in a straight line and without looking at the floor: inside a door or behind a wall. `pace` multiplies
  // their speed on this walk: 2 is running, 0.5 is limping.
  | { walkTo: GameVec3; through?: boolean; straight?: boolean; pace?: number }
  | { wait: number } // ms, via ClockPort
  | { waitForFlag: string; equals?: FlagValue }
  | { waitUntil: Condition } // waits until it holds; checked again when flags, inventory or scene change
  | { addFlag: string; by: number } // adds to a numeric flag (without a value it counts as 0)
  | { setRandom: string; max: number } // random integer between 0 and `max`, both included
  // Repeats `loop` while `while` holds (checked after each turn; without it, forever). `leave` cuts it.
  | { loop: Script; while?: Condition; label?: string }
  // Leaves the loop `leave` (its `label`; `true`, the closest one); with `again`, it starts another turn instead of leaving.
  | { leave: string | true; again?: boolean }
  | { playSfx: string }
  | { startDialogue: string } // waits for the end
  | { lockInput: boolean }
  | { emit: string; payload?: unknown } // evento { type: "custom", name, payload }
  | { call: string; args?: unknown } // a handler registered by the host
  | { focus: FocusRadii; ms?: number } // interpolates the radii of the layered focus; waits `ms`
  // Takes the camera to what matters, and waits until it gets there (unless `wait` is false). It stays there, or goes with whoever it is, until
  // `lookBack`, another room or the end of the script.
  | { lookAt: string | GameVec2; ms?: number; wait?: boolean; zoom?: number; depth?: number }
  | { lookBack: true; ms?: number; wait?: boolean }
  // Animation of "player", of an NPC or of a scene sprite; with `wait`, waits for it to end.
  | { animate: string; animation: string; wait?: boolean; sceneId?: string; durationMs?: number }
  // Sends an NPC to a position (or, with null, back to following the player); with `wait`, waits for it to arrive. With `sceneId`, `facing` leaves it
  // looking that way on arrival (fnTurnTo after a getTo in BASS).
  | { npcWalkTo: string; position: GameVec3 | null; wait?: boolean; sceneId?: string; from?: GameVec3; speed?: number; facing?: NpcFacing }
  | { placePlayer: GameVec3 } // places the player without walking (after an animation that has moved them)
  | { playAs: string } // switches to another character
  // The player turns towards `face` and stays standing, looking that way (it does not wait).
  | { face: NpcFacing };

export type Script = Action[];

/** Conditional branch: without `when` it always holds. */
export type Branch = { when?: Condition; do: Script };

export interface ScriptRun {
  /** Resolves when the script ends or is cancelled (never rejects). */
  done: Promise<"finished" | "cancelled">;
  /** Cancels the script (running or queued). Idempotent. */
  cancel(): void;
  /** Stops it at the end of the current action; `resume` goes on from there (a character whose room is not seen). */
  pause(): void;
  resume(): void;
  /**
   * Where it is: a serialisable path that, given as `from` when the SAME script is launched again, resumes it at the current action (which is
   * repeated whole). `null` if it has not started or has ended.
   */
  position(): number[] | null;
}

/** Constructors: they return plain, serialisable objects. */
export const act = {
  branch: (...branches: Branch[]): Action => ({ branch: branches }),
  waitForFlag: (name: string, equals: FlagValue = true): Action => ({ waitForFlag: name, equals }),
  waitUntil: (condition: Condition): Action => ({ waitUntil: condition }),
  addFlag: (name: string, by = 1): Action => ({ addFlag: name, by }),
  setRandom: (name: string, max: number): Action => ({ setRandom: name, max }),
  /**
   * Loop: a character's round, a wait that polls, or a block to get out of with `act.leave`. With `while`, it repeats as long as it holds at the end
   * of each turn. A turn that waits for nothing yields to the clock before the next one.
   */
  loop: (script: Script, options: { while?: Condition; label?: string } = {}): Action => ({ loop: script, ...options }),
  leave: (label: string | true = true, options: { again?: boolean } = {}): Action => ({ leave: label, ...options }),
  /**
   * Says a line and waits for it to end: with a voice, as long as the recording lasts (`voice`, or that of its key); without it, `ms` or whatever its
   * text needs.
   */
  say: (key: string, speaker?: string, line: { voice?: string; ms?: number } = {}): Action =>
    speaker === undefined ? { say: key, ...line } : { say: key, speaker, ...line },
  setFlag: (name: string, value?: FlagValue): Action =>
    value === undefined ? { setFlag: name } : { setFlag: name, value },
  giveItem: (id: string): Action => ({ giveItem: id }),
  removeItem: (id: string): Action => ({ removeItem: id }),
  placeItem: (item: PlacedSceneItem): Action => ({ placeItem: item }),
  removePlacedItem: (id: string): Action => ({ removePlacedItem: id }),
  /**
   * Changes scene. With `transition`, the script goes on once the new one can be seen: `cut` switches at once (the last frame holds until it is
   * complete) and `fade` goes through black, `ms` each way. Without it, the usual curtain and no wait.
   */
  changeScene: (sceneId: string, spawnPosition?: GameVec3, options: { transition?: SceneTransitionKind; ms?: number } = {}): Action =>
    ({ changeScene: sceneId, ...(spawnPosition === undefined ? {} : { spawnPosition }), ...options }),
  /**
   * Covers the scene (at once or fading) and waits. What follows happens behind the curtain, until `uncover`: dressing the room, placing the others.
   */
  cover: (kind: SceneTransitionKind, ms?: number): Action => (ms === undefined ? { cover: kind } : { cover: kind, ms }),
  /** Uncovers it the way it was covered, once the scene is complete, and waits until it can be seen. */
  uncover: (): Action => ({ uncover: true }),
  walkTo: (position: GameVec3, options: { through?: boolean; straight?: boolean; pace?: number } = {}): Action => ({ walkTo: position, ...options }),
  placePlayer: (position: GameVec3): Action => ({ placePlayer: position }),
  /**
   * Switches to another of the `players`, where they were left and with their things. If they are in another scene, it changes to it (between
   * `act.cover` and `act.uncover`, if a fade is wanted).
   */
  playAs: (playerId: string): Action => ({ playAs: playerId }),
  wait: (ms: number): Action => ({ wait: ms }),
  playSfx: (url: string): Action => ({ playSfx: url }),
  lockInput: (locked: boolean): Action => ({ lockInput: locked }),
  emit: (name: string, payload?: unknown): Action =>
    payload === undefined ? { emit: name } : { emit: name, payload },
  call: (name: string, args?: unknown): Action =>
    args === undefined ? { call: name } : { call: name, args },
  startDialogue: (id: string): Action => ({ startDialogue: id }),
  /** Changes the layered focus to these radii (missing ones do not change) in `ms` (0: at once). */
  focus: ({ ms, ...radii }: FocusRadii & { ms?: number }): Action =>
    ms === undefined ? { focus: radii } : { focus: radii, ms },
  /**
   * Takes the camera to `target`, in `ms` (800; 0 is a cut), and goes on when it gets there, or right away with `wait: false`. For what the player
   * should not miss, that on a phone held upright may be out of the picture: `"player"` (it sticks to them, for a run or a leap), the id of an NPC, a
   * sprite or a hotspot of the scene, or a point of the background (0 to 1, across and down; with `depth`, as far as the planes that have it). `zoom`
   * brings it closer, in rooms shown by `usePixelStage`. It goes back on its own at the end of the script, or when it is skipped.
   */
  lookAt: (target: string | GameVec2, options: { ms?: number; wait?: boolean; zoom?: number; depth?: number } = {}): Action => ({ lookAt: target, ...options }),
  /** The camera goes back to whoever it was following, in `ms` (800). */
  lookBack: (options: { ms?: number; wait?: boolean } = {}): Action => ({ lookBack: true, ...options }),
  /**
   * Plays `animation` on `target`: `"player"` (a clip of `CharacterDefinition.actions`), the id of an NPC (the same, with its character) or that of a
   * scene sprite (`SceneSprite.animations`). With `wait`, the script goes on when it ends (picking something up, pushing a balloon); without it,
   * right away (an object that changes its loop).
   */
  animate: (target: string, animation: string, options: { wait?: boolean; sceneId?: string; durationMs?: number } = {}): Action =>
    ({ animate: target, animation, ...options }),
  /**
   * Sends the NPC `id` to `position` (the middle of the body, like `playerSpawn`); with `wait`, the script goes on when it arrives. A companion
   * (`follow`) stays there until `npcWalkTo(id, null)`, which sends it back to the player.
   */
  /** Turns the player towards `facing` (standing, without walking): like `fnTurnTo` in classic games. */
  face: (facing: NpcFacing): Action => ({ face: facing }),
  npcWalkTo: (id: string, position: GameVec3 | null, options: { wait?: boolean; sceneId?: string; from?: GameVec3; speed?: number; facing?: NpcFacing } = {}): Action =>
    ({ npcWalkTo: id, position, ...options }),
};

/** A branch with a condition: `branch(cond.flag("x"), act.say("a"), act.wait(10))`. */
export const branch = (when: Condition, ...actions: Action[]): Branch => ({ when, do: actions });

/** The default branch (without a condition); put it last. */
export const otherwise = (...actions: Action[]): Branch => ({ do: actions });
