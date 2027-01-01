// Turning something with the mouse, as if it were taken with the hand: sideways, it goes round; up and down, it leans towards whoever looks. Pure.
import { Euler, MathUtils, Quaternion, Vector3 } from "three";
import type { GameVec3 } from "@pointclick-engine/engine-core";

/** Degrees for each pixel of the mouse. */
export const PER_PIXEL = 0.6;
const UP = new Vector3(0, 1, 0), around = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180, whole = (n: number) => Math.round(n * 10) / 10 || 0;
/** As degrees around x, y and z. Something that is upright is said in one way: only around y. */
export function degreesOf(turn: Quaternion): GameVec3 {
  const upright = new Vector3(0, 1, 0).applyQuaternion(turn).y > 0.99999; if (upright) return [0, whole(MathUtils.radToDeg(new Euler().setFromQuaternion(turn, "YXZ").y)), 0];
  const { x, y, z } = new Euler().setFromQuaternion(turn, "XYZ"); return [x, y, z].map((n) => whole(MathUtils.radToDeg(n))) as GameVec3;
}
export const quaternionOf = (turn: GameVec3): Quaternion => new Quaternion().setFromEuler(new Euler(...(turn.map(MathUtils.degToRad) as GameVec3), "XYZ"));
/** From where it was, after `dx` and `dy` pixels. `eye`: how whoever looks is turned (from the front, if it is not said). `roll`: like a wheel, and not round. `upright`: it only goes round. */
export function spun(from: GameVec3, dx: number, dy: number, { eye = new Quaternion(), roll = false, upright = false, snap = false }: { eye?: Quaternion; roll?: boolean; upright?: boolean; snap?: boolean } = {}): GameVec3 {
  const step = (pixels: number) => MathUtils.degToRad(snap ? Math.round((pixels * PER_PIXEL) / 15) * 15 : pixels * PER_PIXEL), now = quaternionOf(from);
  if (roll && !upright) return degreesOf(now.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1).applyQuaternion(eye), -step(dx))));
  now.premultiply(new Quaternion().setFromAxisAngle(UP, step(dx))); if (!upright) now.premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0).applyQuaternion(eye), step(dy))); return degreesOf(now);
}
/** The same for a piece, that is a drawing: its own angle, from how high it is seen, and how it leans. */
export function pieceSpun(from: { angle: number; elevation: number; leanX: number; leanZ: number }, dx: number, dy: number, lean = false): { angle: number } | { angle: number; elevation: number } | { leanX: number; leanZ: number } {
  return lean ? { leanX: Math.round(around(from.leanX + dy * PER_PIXEL)), leanZ: Math.round(around(from.leanZ - dx * PER_PIXEL)) } : { angle: (((Math.round(from.angle - dx * PER_PIXEL)) % 360) + 360) % 360, elevation: Math.max(-85, Math.min(85, Math.round(from.elevation + dy * 0.4))) };
}
/** What a handle does not notice: a hand is never quite still the other way. */
export const calm = (pixels: number, still = 8): number => (Math.abs(pixels) <= still ? 0 : pixels - Math.sign(pixels) * still);
