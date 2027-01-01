// Opens a 3D file, whatever its format, with everything that comes beside it. Nothing leaves the browser.
import * as THREE from "three";
import { isPicture, PICTURES } from "./openPicture";
import { strFromU8, unzipSync } from "three/examples/jsm/libs/fflate.module.js";

export const FORMATS = ["glb", "gltf", "fbx", "obj", "dae", "stl", "ply", "3mf", "usdz", "vox"] as const;
export const ACCEPT = [...FORMATS.map((f) => `.${f}`), ...PICTURES.map((f) => `.${f}`), ".zip", ".bin", ".mtl", ".tga", ".ktx2"].join(",");
const LIMIT = 400 * 1024 * 1024;
let decoders = "/assets/lab/decoders";
/** Where the decoders of Draco (`draco/`) and KTX2 (`basis/`) are, those that come with Three.js. */
export function setDecodersUrl(url: string) { decoders = url.replace(/\/$/, ""); }

export type LoadedModel = { scene: THREE.Object3D; clips: THREE.AnimationClip[]; name: string; credit?: string };

const extension = (name: string) => name.slice(name.lastIndexOf(".") + 1).toLowerCase(), base = (path: string) => decodeURIComponent(path).split(/[\\/]/).pop()!.split("?")[0]!.toLowerCase();

/** Everything given, without its ZIPs. */
export async function unpack(files: readonly File[]): Promise<File[]> {
  if (files.reduce((sum, f) => sum + f.size, 0) > LIMIT) throw new Error("El archivo supera 400 MB. Redúcelo antes de abrirlo.");
  const out: File[] = [];
  for (const file of files) {
    if (extension(file.name) !== "zip") { out.push(file); continue; }
    for (const [name, data] of Object.entries(unzipSync(new Uint8Array(await file.arrayBuffer())))) if (data.length && !name.startsWith("__MACOSX")) out.push(new File([data as BlobPart], name));
  }
  return out;
}

const plain = (geometry: THREE.BufferGeometry) => {
  if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: geometry.getAttribute("color") ? "#ffffff" : "#b9b2a6", vertexColors: Boolean(geometry.getAttribute("color")), roughness: .9, side: THREE.DoubleSide }));
};

const mainOf = (files: readonly File[]) => FORMATS.map((format) => files.find((f) => extension(f.name) === format)).find(Boolean);
/** The pictures, if they came on their own: beside a model they are its textures. */
export const onlyPictures = (files: readonly File[]) => mainOf(files) ? [] : files.filter(isPicture);

/** `bare`: one that only has movements is good too. */
export async function loadModel(files: readonly File[], renderer: THREE.WebGLRenderer, bare = false): Promise<LoadedModel> {
  const main = mainOf(files);
  if (!main) throw new Error(`No hay ningún modelo ni imagen entre los archivos. Se abren PNG, JPG, WebP, GIF, AVIF, BMP, SVG, ASEPRITE, ${FORMATS.map((f) => f.toUpperCase()).join(", ")} y ZIP.`);
  const beside = new Map(files.map((f) => [base(f.name), f])), urls: string[] = [], missing = new Set<string>(), manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (/^(blob:|data:)/.test(url) || url.startsWith(decoders)) return url;
    const file = beside.get(base(url)); if (!file) { missing.add(base(url)); return "data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw=="; }
    const made = URL.createObjectURL(file); urls.push(made); return made;
  });
  const settled = new Promise<void>((resolve) => { let pending = 0; manager.onStart = () => { pending++; }; manager.onLoad = () => { pending = 0; resolve(); }; window.setTimeout(() => { if (!pending) resolve(); }, 400); window.setTimeout(resolve, 15000); });
  const data = await main.arrayBuffer(), name = main.name.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, "");
  const done = (scene: THREE.Object3D, clips: THREE.AnimationClip[] = [], credit?: string): LoadedModel => ({ scene, clips, name, credit });
  try {
    let model: LoadedModel;
    switch (extension(main.name)) {
      case "glb": case "gltf": {
        const [{ GLTFLoader }, { DRACOLoader }, { KTX2Loader }, { MeshoptDecoder }] = await Promise.all([import("three/examples/jsm/loaders/GLTFLoader.js"), import("three/examples/jsm/loaders/DRACOLoader.js"), import("three/examples/jsm/loaders/KTX2Loader.js"), import("three/examples/jsm/libs/meshopt_decoder.module.js")]);
        const draco = new DRACOLoader().setDecoderPath(`${decoders}/draco/`), ktx2 = new KTX2Loader().setTranscoderPath(`${decoders}/basis/`).detectSupport(renderer);
        try {
          const gltf = await new GLTFLoader(manager).setDRACOLoader(draco).setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder).parseAsync(data, "");
          const extras = (gltf.asset as { extras?: Record<string, string>; copyright?: string }).extras, about = [extras?.title, extras?.author, extras?.license, extras?.source, (gltf.asset as { copyright?: string }).copyright].filter(Boolean).join(" · ");
          model = done(gltf.scene ?? gltf.scenes[0]!, gltf.animations, about || undefined);
        } finally { draco.dispose(); ktx2.dispose(); }
        break;
      }
      case "fbx": { const { FBXLoader } = await import("three/examples/jsm/loaders/FBXLoader.js"), scene = new FBXLoader(manager).parse(data, ""); await settled; model = done(scene, scene.animations); break; }
      case "obj": {
        const [{ OBJLoader }, { MTLLoader }] = await Promise.all([import("three/examples/jsm/loaders/OBJLoader.js"), import("three/examples/jsm/loaders/MTLLoader.js")]), loader = new OBJLoader(manager), sheet = files.find((f) => extension(f.name) === "mtl");
        if (sheet) { const materials = new MTLLoader(manager).parse(await sheet.text(), ""); materials.preload(); loader.setMaterials(materials); }
        const scene = loader.parse(new TextDecoder().decode(data)); if (sheet) await settled; model = done(scene); break;
      }
      case "dae": { const { ColladaLoader } = await import("three/examples/jsm/loaders/ColladaLoader.js"), dae = new ColladaLoader(manager).parse(new TextDecoder().decode(data), ""); if (!dae) throw new Error("El archivo DAE no se puede leer."); await settled; model = done(dae.scene, dae.scene.animations); break; }
      case "stl": { const { STLLoader } = await import("three/examples/jsm/loaders/STLLoader.js"), mesh = plain(new STLLoader().parse(data)); mesh.rotation.x = -Math.PI / 2; model = done(new THREE.Group().add(mesh)); break; }
      case "ply": { const { PLYLoader } = await import("three/examples/jsm/loaders/PLYLoader.js"); model = done(new THREE.Group().add(plain(new PLYLoader().parse(data)))); break; }
      case "3mf": { const { ThreeMFLoader } = await import("three/examples/jsm/loaders/3MFLoader.js"), scene = new ThreeMFLoader(manager).parse(data); scene.rotation.x = -Math.PI / 2; model = done(new THREE.Group().add(scene)); break; }
      case "usdz": { const { USDLoader } = await import("three/examples/jsm/loaders/USDLoader.js"); model = done(new USDLoader(manager).parse(data) as unknown as THREE.Object3D); break; }
      default: { const { VOXLoader, buildMesh } = await import("three/examples/jsm/loaders/VOXLoader.js"), loaded = new VOXLoader().parse(data) as unknown as { chunks?: unknown[] } | unknown[], group = new THREE.Group(); for (const chunk of Array.isArray(loaded) ? loaded : loaded.chunks ?? []) group.add(buildMesh(chunk as never)); model = done(group); }
    }
    if (missing.size) model.credit = [model.credit, `Faltan archivos: ${[...missing].slice(0, 4).join(", ")}`].filter(Boolean).join(" · ");
    return tidy(model, bare);
  } catch (error) {
    if (missing.size) throw new Error(`Al modelo le faltan archivos: ${[...missing].slice(0, 4).join(", ")}. Ábrelos todos a la vez o en un ZIP.`);
    const head = strFromU8(new Uint8Array(data.slice(0, 60))); if (/^version https:\/\/git-lfs/.test(head)) throw new Error("Es un puntero de Git LFS, no el modelo. Descárgalo desde su página.");
    throw error instanceof Error && error.message ? error : new Error("No se pudo leer el modelo.");
  } finally { window.setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 20000); }
}

/** Drops what is not to be painted (lights, cameras, lines) and makes sure the rest can be lit. */
function tidy(model: LoadedModel, bare: boolean): LoadedModel {
  const out: THREE.Object3D[] = []; let meshes = 0;
  model.scene.traverse((node) => {
    if (node instanceof THREE.Light || node instanceof THREE.Camera || node instanceof THREE.Line || node instanceof THREE.Points) out.push(node);
    else if (node instanceof THREE.Mesh) { meshes++; const g = node.geometry as THREE.BufferGeometry; if (!g.getAttribute("normal")) g.computeVertexNormals(); }
  });
  for (const node of out) if (!node.children.length) node.removeFromParent();
  if (!meshes && !(bare && model.clips.length)) throw new Error("El archivo no tiene mallas: solo líneas, puntos o luces.");
  return model;
}

/** A clip that stays on the spot: its topmost moving bone keeps its height and forgets where it goes. */
export function onTheSpot(clip: THREE.AnimationClip, root: THREE.Object3D): THREE.AnimationClip {
  const depth = (node: THREE.Object3D | null): number => node ? 1 + depth(node.parent) : 0, moving = clip.tracks.filter((t) => t.name.endsWith(".position"));
  const top = moving.map((track) => ({ track, node: root.getObjectByName(track.name.slice(0, -".position".length)) })).filter((t) => t.node).sort((a, b) => depth(a.node!) - depth(b.node!))[0]; if (!top) return clip;
  const copy = clip.clone(), track = copy.tracks.find((t) => t.name === top.track.name)!, v = track.values, matrix = new THREE.Matrix4(); top.node!.parent?.updateWorldMatrix(true, false); if (top.node!.parent) matrix.copy(top.node!.parent.matrixWorld);
  // "Up" depends on the axes of the parent: many models lie on their back and are turned by a node above.
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(matrix)), back = turn.clone().invert(), first = new THREE.Vector3(v[0], v[1], v[2]).applyQuaternion(turn), p = new THREE.Vector3();
  for (let i = 0; i < v.length; i += 3) { p.set(v[i]!, v[i + 1]!, v[i + 2]!).applyQuaternion(turn); p.x = first.x; p.z = first.z; p.applyQuaternion(back); v[i] = p.x; v[i + 1] = p.y; v[i + 2] = p.z; }
  return copy;
}
