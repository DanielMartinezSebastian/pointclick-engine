// A model for a scene with volume: whatever it came in, it goes in the game as a GLB that opens by itself, and it is known what it measures and what it takes of the floor.
import { Mesh, SkinnedMesh, Vector3, WebGLRenderer, type AnimationClip, type Object3D } from "three";
import type { GameVec2, GameVec3 } from "@pointclick-engine/engine-core";
import { hullOf } from "@pointclick-engine/engine-core/advanced";
import { loadSceneModel } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { clipsFor, type Brought } from "../editor/cast";
import { FORMATS, loadModel, unpack } from "../pixel/loadModel";
import { gaitOf } from "./gait";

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

const FILE = /\.([a-z0-9]+)$/i, isModel = ({ name }: File) => (FORMATS as readonly string[]).includes(FILE.exec(name)?.[1]?.toLowerCase() ?? ""), called = ({ name }: File) => name.split(/[\\/]/).pop()!.replace(FILE, "");
/** A clip that does not say what it is: that of a program, with the same name in every file. */
const NAMELESS = /mixamo\.com|^take[ _]?\d+|^(armature\|)?(animation|action|scene|default)?[ _.]?\d*$|^$/i;
/** What is done by one skeleton, for another one with the same bones: only what it has, and as far as its own size. */
function adapted(clip: AnimationClip, from: Object3D, to: Object3D): AnimationClip | null {
  const copy = clip.clone(), bone = (track: string) => track.slice(0, track.lastIndexOf(".")), known = copy.tracks.filter(({ name }) => to.getObjectByName(bone(name))); if (!known.length || known.length < copy.tracks.length * 0.3) return null;
  copy.tracks = known.filter(({ name }) => !name.endsWith(".scale"));
  for (const track of copy.tracks) { if (!track.name.endsWith(".position")) continue; const own = to.getObjectByName(bone(track.name))!.position.length(), other = from.getObjectByName(bone(track.name))?.position.length() ?? 0, times = other > 0 && own > 0 ? own / other : 1; if (Math.abs(times - 1) > 0.02) track.values = track.values.map((n) => n * times); }
  return copy;
}
/** Somebody, as a GLB with all their clips inside: their model, and the files that only bring movements (each movement is called as its file). `onto`: one that is already in the game. */
export async function asCharacter(given: readonly File[], onto?: File): Promise<File> {
  const files = await unpack(given), models = files.filter(isModel), beside = files.filter((file) => !isModel(file)), renderer = new WebGLRenderer();
  try {
    if (!models.length) throw new Error("No hay ningún modelo entre los archivos."); const all = []; for (const file of models) all.push({ file, ...(await loadModel([file, ...beside], renderer, true)) });
    const holds = (object: Object3D, kind: typeof Mesh) => { let found = false; object.traverse((node) => { found ||= node instanceof kind; }); return found; };
    const whole = onto ? { file: onto, ...(await loadModel([onto], renderer)) } : all.find(({ scene }) => holds(scene, SkinnedMesh)) ?? all.find(({ scene }) => holds(scene, Mesh)); if (!whole) throw new Error("Solo traen movimientos. Trae también el modelo del personaje.");
    if (!onto && all.length === 1 && whole.clips.every(({ name }) => !NAMELESS.test(name))) return await asGlb(files);
    const clips: AnimationClip[] = [], add = (clip: AnimationClip, file: File) => { const base = NAMELESS.test(clip.name) ? called(file) : clip.name, one = clip.clone(); let name = base; for (let n = 2; clips.some((other) => other.name === name); n++) name = `${base} ${n}`; one.name = name; clips.push(one); };
    whole.clips.forEach((clip) => add(clip, whole.file));
    for (const other of all) if (other.file !== whole.file) for (const clip of other.clips) { const fits = adapted(clip, other.scene, whole.scene); if (!fits) throw new Error(`«${called(other.file)}» es de otro esqueleto: sus huesos no se llaman igual.`); add(fits, other.file); }
    const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js"); whole.scene.updateMatrixWorld(true);
    const data = (await new GLTFExporter().parseAsync(whole.scene, { binary: true, animations: clips, onlyVisible: false })) as ArrayBuffer; return new File([data], `${called(whole.file)}.glb`, { type: "model/gltf-binary" });
  } finally { renderer.dispose(); renderer.forceContextLoss(); }
}
/** What somebody can do, and how they walk. */
export async function opened(url: string): Promise<Pick<Brought, "clips" | "pace" | "turn" | "scale">> {
  const model = await loadSceneModel(url), walk = clipsFor(model.clips.map(({ name }) => name)).walk, clip = model.clips.find(({ name }) => name === walk), gait = clip ? gaitOf(model.copy(), clip, model.size[1]) : null;
  return { clips: model.clips.map(({ name, duration }) => ({ name, seconds: Math.max(0.05, Math.round(duration * 100) / 100) })), ...(gait ?? {}), ...(Math.max(model.size[0], model.size[2]) > model.size[1] * 1.3 ? { scale: 0.5 } : {}) };
}
