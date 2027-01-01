// How somebody walks: how far each second, and towards where they look. It is read from their feet, and nobody has to measure it.
import { AnimationMixer, Vector3, type AnimationClip, type Object3D } from "three";
import { carrierOf } from "@pointclick-engine/engine-renderer-r3f/advanced";

const STEPS = 48;
/** `pace`: heights per second. `turn`: degrees that the model has to be turned to look ahead (+z). `null`, it does not walk. */
export function gaitOf(object: Object3D, clip: AnimationClip, height: number): { pace: number; turn: number } | null {
  if (!(height > 0) || !(clip.duration > 0)) return null;
  const mixer = new AnimationMixer(object), nodes = new Set<Object3D>(), top = carrierOf(clip, object)?.node, path: Vector3[][] = [];
  for (const { name } of clip.tracks) { const node = object.getObjectByName(name.slice(0, name.lastIndexOf("."))); node?.traverse((one) => nodes.add(one)); }
  const all = [...nodes], tell = ({ x, z }: Vector3, seconds: number) => { const pace = Math.hypot(x, z) / seconds / height; return pace > 0.08 && pace < 5 ? { pace: Math.round(pace * 100) / 100, turn: (Math.round((-Math.atan2(x, z) * 180) / Math.PI / 90) * 90 + 360) % 360 } : null; };
  mixer.clipAction(clip).play(); const step = clip.duration / STEPS;
  for (let i = 0; i < STEPS; i++) { mixer.setTime(i * step); object.updateMatrixWorld(true); path.push(all.map((node) => node.getWorldPosition(new Vector3()))); }
  mixer.stopAllAction(); mixer.uncacheRoot(object); if (!all.length) return null;
  // One that really goes somewhere says it with its whole body.
  const carried = top ? all.indexOf(top) : -1; if (carried >= 0) { const gone = path[STEPS - 1]![carried]!.clone().sub(path[0]![carried]!); if (Math.hypot(gone.x, gone.z) > height * 0.25) return tell(gone, clip.duration - step); }
  // One that walks on the spot, with its feet: while they are on the floor, the floor goes back under them.
  const low = all.map((_, n) => Math.min(...path.map((at) => at[n]!.y))), high = all.map((_, n) => Math.max(...path.map((at) => at[n]!.y))), floor = Math.min(...low), back = new Vector3(); let count = 0;
  all.forEach((_, n) => {
    const lifts = high[n]! - low[n]!; if (low[n]! - floor > height * 0.12 || lifts < height * 0.015) return;
    for (let i = 0; i < STEPS; i++) { const a = path[i]![n]!, b = path[(i + 1) % STEPS]![n]!; if (Math.max(a.y, b.y) > low[n]! + lifts * 0.25) continue; back.add(b).sub(a); count++; }
  });
  return count ? tell(back.divideScalar(-count), step) : null;
}
