import { Quaternion, Vector3, type AnimationClip, type Object3D } from "three";

/** What moves the whole body in a clip: of the nodes that change place, the one nearest to the root. */
export function carrierOf(clip: AnimationClip, root: Object3D) {
  const depth = (node: Object3D | null): number => (node ? 1 + depth(node.parent) : 0);
  const moving = clip.tracks.flatMap((track) => { const node = track.name.endsWith(".position") ? root.getObjectByName(track.name.slice(0, -".position".length)) : undefined; return node ? [{ track, node }] : []; });
  return moving.sort((a, b) => depth(a.node) - depth(b.node))[0];
}
/** A clip that stays where it is: the body keeps its height and its sway, and forgets how far it goes. */
export function onTheSpot(clip: AnimationClip, root: Object3D): AnimationClip {
  const top = carrierOf(clip, root); if (!top || top.track.times.length < 2) return clip;
  // "Up" is that of the model: many skeletons lie on their back, and are turned by a node above.
  root.updateWorldMatrix(true, true); const turn = root.getWorldQuaternion(new Quaternion()).invert(); if (top.node.parent) turn.multiply(top.node.parent.getWorldQuaternion(new Quaternion()));
  const { times, values } = top.track, last = values.length - 3, gone = new Vector3(values[last]! - values[0]!, values[last + 1]! - values[1]!, values[last + 2]! - values[2]!).applyQuaternion(turn); gone.y = 0; if (gone.lengthSq() === 0) return clip;
  gone.applyQuaternion(turn.clone().invert()); const copy = clip.clone(), own = copy.tracks.find(({ name }) => name === top.track.name)!.values, long = times[times.length - 1]! - times[0]!;
  for (let i = 0; i < times.length; i++) { const part = (times[i]! - times[0]!) / long; own[i * 3] = own[i * 3]! - gone.x * part; own[i * 3 + 1] = own[i * 3 + 1]! - gone.y * part; own[i * 3 + 2] = own[i * 3 + 2]! - gone.z * part; }
  return copy;
}

/** The shortest way round from an angle to another, in radians. */
export const turnTo = (from: number, to: number): number => { const way = (to - from) % (Math.PI * 2); return way > Math.PI ? way - Math.PI * 2 : way < -Math.PI ? way + Math.PI * 2 : way; };
/** How fast a walk has to be played for the feet not to slide: what is walked, next to what the clip walks on its own. */
export const walkRate = (speed: number, height: number, pace: number | undefined): number => (pace && height > 0 ? Math.min(2.5, Math.max(0.35, speed / (pace * height))) : 1);
