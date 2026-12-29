import { currentGame } from "@pointclick-engine/engine-core/advanced";
import { hasKeyboard } from "../game";

const STILL = { active: false, x: 0, z: 0 };
let pushed = STILL;

/**
 * Walks with an on-screen stick: from -1 to 1 each way, right and towards the camera; `null` on letting go. Nothing else has to be connected: the
 * player of the viewport follows it, as with the arrows (`<GameStick onMove={moveStick}>` of `engine-ui`, or one of your own).
 */
export function moveStick(to: readonly [number, number] | null): void { pushed = to ? { active: true, x: to[0], z: to[1] } : STILL; }
/** Where it takes the player: the one of the game that has the keyboard. */
export const stickWalk = () => (pushed.active && hasKeyboard(currentGame()) ? pushed : STILL);
