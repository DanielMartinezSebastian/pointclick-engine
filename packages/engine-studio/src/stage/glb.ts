// A model for a scene with volume: whatever it came in, it goes in the game as a GLB that opens by itself, and it is known what it measures and what it takes of the floor.
import { Mesh, Vector3, WebGLRenderer, type Object3D } from "three";
import type { GameVec2, GameVec3 } from "@pointclick-engine/engine-core";
import { hullOf } from "@pointclick-engine/engine-core/advanced";
import { loadSceneModel } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { loadModel, unpack } from "../pixel/loadModel";

export const MODELS = ".glb,.gltf,.fbx,.obj,.dae,.stl,.ply,.3mf,.usdz,.vox,.zip,.bin,.mtl,.png,.jpg,.jpeg,.webp,.tga";
/** What the game would need something else for. */
const PACKED = ["KHR_draco_mesh_compression", "KHR_texture_basisu"];

/** What a GLB says that it needs; `null`, it is not one. */
export function neededBy(data: ArrayBuffer): string[] | null {
  const view = new DataView(data); if (data.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) return null;
  try { const json = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, view.getUint32(12, true)))) as { extensionsRequired?: string[]; buffers?: { uri?: string }[]; images?: { uri?: string }[] }; return [...(json.extensionsRequired ?? []), ...[...(json.buffers ?? []), ...(json.images ?? [])].flatMap(({ uri }) => (uri && !uri.startsWith("data:") ? ["files"] : []))]; } catch { return null; }
}
/** As a GLB that has everything inside. One that already is, as it came. */
export async function asGlb(given: readonly File[]): Promise<File> {
  const files = await unpack(given), [only] = files; if (files.length === 1 && only && /\.glb$/i.test(only.name)) { const needs = neededBy(await only.arrayBuffer()); if (needs && !needs.some((one) => one === "files" || PACKED.includes(one))) return only; }
  const renderer = new WebGLRenderer();
  try {
    const { scene, clips, name } = await loadModel(files, renderer), { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js"); scene.updateMatrixWorld(true);
    const data = (await new GLTFExporter().parseAsync(scene, { binary: true, animations: clips, onlyVisible: false })) as ArrayBuffer; return new File([data], `${name}.glb`, { type: "model/gltf-binary" });
  } finally { renderer.dispose(); renderer.forceContextLoss(); }
}

/** What it takes of the floor, counting only what is lower than that: a tree closes the way with its trunk. */
export function footprint(object: Object3D, below: number, most = 8): GameVec2[] {
  const points: GameVec2[] = [], at = new Vector3(); object.updateMatrixWorld(true);
  object.traverse((node) => { if (!(node instanceof Mesh)) return; const place = node.geometry.getAttribute("position"), step = Math.max(1, Math.floor(place.count / 20000)); for (let i = 0; i < place.count; i += step) { node.getVertexPosition(i, at).applyMatrix4(node.matrixWorld); if (at.y <= below) points.push([at.x, at.z]); } });
  return fewer(hullOf(points), most).map(([x, z]) => [Math.round(x * 1000) / 1000, Math.round(z * 1000) / 1000]);
}
/** With that many corners at most: the ones that count least go first. */
function fewer(outline: GameVec2[], most: number): GameVec2[] {
  const out = [...outline], worth = (i: number) => { const [a, b, c] = [out.at(i - 1)!, out[i]!, out[(i + 1) % out.length]!]; return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); };
  while (out.length > most) { let least = 0; for (let i = 1; i < out.length; i++) if (worth(i) < worth(least)) least = i; out.splice(least, 1); } return out;
}

export interface Measured { size: GameVec3; /** How many times it has to be made bigger to be of use next to somebody that tall. */ scale: number; solid: GameVec2[] | true; clips: string[] }
/** Opens it as the game does. */
export async function measured(url: string, tall: number): Promise<Measured> {
  const { scene, clips, size } = await loadSceneModel(url), most = Math.max(...size) || 1, scale = most > tall * 8 || most < tall * 0.15 ? Math.round((tall / most) * 10000) / 10000 || 0.0001 : 1, solid = footprint(scene, (tall * 0.9) / scale);
  return { size: size.map((n) => Math.max(0.001, Math.round(n * 1000) / 1000)) as GameVec3, scale, solid: solid.length > 2 ? solid : true, clips: clips.map(({ name }) => name) };
}
