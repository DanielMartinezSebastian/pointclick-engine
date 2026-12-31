// The 3D side of the lab: a model, its pose, its light, and a picture of each layer.
import * as THREE from "three";
import { pan, turned, type Target } from "./camera";
import { loadModel, onlyPictures, onTheSpot, unpack, type LoadedModel } from "./loadModel";
import { Materials } from "./materials";
import { clipId, cuts, detect, makeCard, openPictures, type Card, type Pictures } from "./openPicture";
import { finish, type Frame, type Passes } from "./pixels";
import { DEFAULTS, type Layer, type Settings } from "./settings";
import type { Space } from "./compose";

const TALL = 2.6, ALL = ["final", "albedo", "normal", "emissive", "depth", "material", "id"] as const;

function disposeObject(object: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  object.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) { materials.add(material); for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value); }
  });
  geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose()); textures.forEach((t) => t.dispose());
}

/** The figure of the lab, made of boxes, so that there is something to try without opening anything. */
function makeExplorer() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const material = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 1 });
  const coat = material("#598c8a"), skin = material("#edbb8d"), dark = material("#263b50"), leather = material("#89583f"), red = material("#c86950"), cream = material("#ebdfba");
  const box = (parent: THREE.Object3D, size: [number, number, number], position: [number, number, number], mat: THREE.Material) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat); mesh.position.set(...position); parent.add(mesh); };
  box(body, [.68, .78, .38], [0, 1.53, 0], coat); box(body, [.72, .12, .42], [0, 1.18, 0], leather); box(body, [.12, .14, .04], [0, 1.18, .24], cream); box(body, [.51, .53, .47], [0, 2.19, .02], skin);
  box(body, [.57, .17, .51], [0, 2.49, .01], leather); box(body, [.77, .07, .65], [0, 2.4, .08], leather); box(body, [.55, .16, .45], [0, 1.93, .02], red); box(body, [.16, .4, .08], [.17, 1.72, .25], red);
  for (const x of [-.14, .14]) box(body, [.075, .085, .035], [x, 2.23, .27], dark);
  box(body, [.13, .12, .11], [0, 2.12, .28], skin); box(body, [.46, .55, .22], [0, 1.56, -.3], leather); box(body, [.13, .7, .04], [-.22, 1.55, .22], leather);
  const arms: THREE.Group[] = [], legs: THREE.Group[] = [];
  for (const sign of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(sign * .46, 1.84, 0); body.add(arm); arms.push(arm); box(arm, [.23, .6, .28], [0, -.26, 0], coat); box(arm, [.2, .22, .24], [0, -.64, 0], skin);
    const leg = new THREE.Group(); leg.position.set(sign * .19, 1.14, 0); root.add(leg); legs.push(leg); box(leg, [.27, .85, .3], [0, -.42, 0], dark); box(leg, [.3, .24, .48], [0, -.96, .08], leather);
  }
  return { root, pose(time: number, clip: string) {
    const phase = time * Math.PI * 2, walking = clip === "walk";
    body.position.y = walking ? Math.abs(Math.sin(phase)) * .055 : Math.sin(phase) * .014;
    legs.forEach((leg, i) => { leg.rotation.x = walking ? Math.sin(phase + i * Math.PI) * .58 : 0; });
    arms.forEach((arm, i) => { arm.rotation.x = walking ? -Math.sin(phase + i * Math.PI) * .48 : 0; arm.rotation.z = clip === "wave" && i === 1 ? -2.35 + Math.sin(phase * 2) * .25 : i ? -.06 : .06; });
  } };
}

export const EXPLORER_CLIPS = ["idle", "walk", "wave"];

export class PixelStudio {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 14, 26);
  private pivot = new THREE.Group();
  private demo = makeExplorer();
  private model: THREE.Object3D = this.demo.root;
  private loaded: LoadedModel | null = null;
  private pictures: Pictures | null = null;
  private card: Card | null = null;
  private cardKey = "";
  private mixer?: THREE.AnimationMixer;
  private clips = new Map<string, THREE.AnimationClip>();
  private active = "";
  private materials = new Materials();
  private key = new THREE.DirectionalLight();
  private fill = new THREE.HemisphereLight();
  private tall = TALL;
  /** The model as it came, before it is given a size; and where it is afterwards. */
  private natural: THREE.Box3 | null = null;
  private body: THREE.Box3 | null = null;
  private arranged = "";
  /** How many times bigger than usual it is. */
  private big = 1;
  private near = false;
  private dead = false;
  private turn = 0;
  /** Height of the picture for each unit of its width, for settings that do not say theirs: a drawing is square, a scene is not. */
  ratio = 1;
  private ratioOf({ size, height }: Settings) { return height ? height / size : this.ratio; }
  /** What is cut from the front and from the back. */
  private cuts3D = [new THREE.Plane(), new THREE.Plane()];
  private ray = new THREE.Raycaster();

  /** `reach`: how far from the middle there are shadows. `shared`: a renderer that others draw with too, and that is not this one's to throw away. Each picture is read as soon as it is drawn. */
  constructor(private reach = 3.4, private shared?: THREE.WebGLRenderer) {
    this.renderer = shared ?? new THREE.WebGLRenderer({ alpha: true, antialias: false });
    this.renderer.setPixelRatio(1); this.renderer.setClearColor(0, 0); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.key.shadow.mapSize.setScalar(reach > 4 ? 2048 : 1024); this.key.shadow.bias = -.002; this.key.shadow.normalBias = .03;
    Object.assign(this.key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: .5, far: reach * 6 });
    this.key.target.position.set(0, TALL / 2, 0); this.scene.add(this.fill, this.key, this.key.target, this.pivot); this.pivot.add(this.model); this.materials.adopt(this.model);
  }

  private clearModel() {
    if (this.mixer) { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.mixer.getRoot()); }
    this.materials.disown(); this.pivot.remove(this.model); disposeObject(this.model); this.mixer = undefined; this.clips.clear(); this.active = "";
    this.card?.dispose(); this.card = null; this.cardKey = ""; this.pictures = null; this.natural = this.body = null; this.arranged = ""; this.big = 1;
  }

  reset() { this.turn++; this.clearModel(); this.demo = makeExplorer(); this.model = this.demo.root; this.loaded = null; this.tall = TALL; this.pivot.add(this.model); this.materials.adopt(this.model); }

  /** Takes something already built, as it is and where it is. */
  show(object: THREE.Object3D) { this.turn++; this.clearModel(); this.loaded = null; this.model = object; this.tall = Math.max(.2, new THREE.Box3().setFromObject(object).max.y); this.pivot.add(object); this.materials.adopt(object); }

  /** Opens a model and returns the names of its movements, or `null` if another one was opened meanwhile. */
  async load(files: readonly File[]): Promise<{ clips: string[]; name: string; credit?: string; triangles: number; /** What it measures in its file. */ measures?: [number, number, number]; pictures?: Pictures } | null> {
    const turn = ++this.turn, given = await unpack(files), flat = onlyPictures(given);
    if (flat.length) {
      const pictures = await openPictures(flat); if (this.dead || turn !== this.turn) return null;
      this.clearModel(); this.model = new THREE.Group(); this.pivot.add(this.model); this.loaded = null; this.pictures = pictures;
      return { clips: [], name: pictures.name, triangles: 0, pictures };
    }
    // Whatever reads each format says what it finds in its own words: a file cut short, or that is something else.
    const loaded = await loadModel(given, this.renderer).catch((error: unknown) => { throw error instanceof SyntaxError || error instanceof RangeError || error instanceof TypeError ? new Error(`${given.map(({ name }) => name).join(", ")}: no se puede leer. Está dañado, o no es lo que dice su nombre.`) : error; });
    if (this.dead || turn !== this.turn) { disposeObject(loaded.scene); return null; }
    loaded.scene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(loaded.scene, true), size = bounds.getSize(new THREE.Vector3());
    if (![size.x, size.y, size.z].every(Number.isFinite) || Math.max(size.x, size.y, size.z) <= 0) { disposeObject(loaded.scene); throw new Error("El modelo está vacío o sus medidas no son válidas."); }
    const wrapper = new THREE.Group(); wrapper.add(loaded.scene);
    this.clearModel(); this.model = wrapper; this.loaded = loaded; this.natural = bounds; this.arrange(DEFAULTS); this.pivot.add(wrapper); wrapper.updateMatrixWorld(true);
    loaded.clips.forEach((clip, i) => this.clips.set(`${i}:${clip.name || `Animación ${i + 1}`}`, clip));
    this.mixer = new THREE.AnimationMixer(loaded.scene); this.materials.adopt(wrapper);
    let triangles = 0; wrapper.traverse((n) => { if (n instanceof THREE.Mesh) triangles += (n.geometry.index?.count ?? n.geometry.getAttribute("position").count) / 3; });
    return { clips: [...this.clips.keys()], name: loaded.name, credit: loaded.credit, triangles: Math.round(triangles), measures: [size.x, size.y, size.z] };
  }

  /** Gives the model its size, lays it down and puts its origin where it is wanted. */
  private arrange(settings: Settings) {
    const { natural } = this; if (!natural) return;
    const { sizing, tallUnits, leanX, leanZ, originX, originY, originZ } = settings, key = [sizing, tallUnits, leanX, leanZ, originX, originY, originZ].join(); if (key === this.arranged) return;
    const wrapper = this.model, lean = new THREE.Euler(THREE.MathUtils.degToRad(leanX), 0, THREE.MathUtils.degToRad(leanZ)), box = natural.clone(); if (leanX % 90 || leanZ % 90) {
      // At any other angle its box says nothing of where it rests: it is measured again.
      const parent = wrapper.parent; wrapper.removeFromParent(); wrapper.rotation.copy(lean); wrapper.scale.setScalar(1); wrapper.position.set(0, 0, 0); wrapper.updateMatrixWorld(true); box.setFromObject(wrapper, true); parent?.add(wrapper);
    } else if (leanX || leanZ) box.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(lean));
    const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    // A tall character and a wide street both end up filling the view, unless they are wanted as big as they are.
    const usual = TALL / Math.max(size.y, Math.hypot(size.x, size.z) * .85), scale = sizing === "real" ? 1 : sizing === "own" ? tallUnits / Math.max(size.y, 1e-6) : usual;
    wrapper.rotation.copy(lean); wrapper.scale.setScalar(scale); wrapper.position.set(-centre.x * scale - originX, -box.min.y * scale - originY, -centre.z * scale - originZ);
    this.big = sizing === "fit" ? 1 : scale / usual; this.tall = Math.max(.2 * this.big, size.y * scale); this.arranged = key;
    this.body = new THREE.Box3(new THREE.Vector3(box.min.x, box.min.y, box.min.z).multiplyScalar(scale).add(wrapper.position), new THREE.Vector3(box.max.x, box.max.y, box.max.z).multiplyScalar(scale).add(wrapper.position)); wrapper.updateMatrixWorld(true);
  }

  /** What the model measures now, in units of the view, and how many times bigger than usual it is. */
  measure(settings: Settings): { size: [number, number, number]; big: number } { this.stand(settings); this.arrange(settings); const size = this.body?.getSize(new THREE.Vector3()); return { size: size ? [size.x, size.y, size.z] : [0, this.tall, 0], big: this.big }; }

  private get meshes() { const list: THREE.Mesh[] = []; if (this.loaded) this.model.traverse((node) => { if (node instanceof THREE.Mesh) list.push(node); }); return list; }
  /** What the model is made of. */
  parts(): { id: number; name: string; triangles: number; hidden: boolean }[] {
    return this.meshes.map((mesh, id) => ({ id, name: mesh.name || mesh.parent?.name || `Pieza ${id + 1}`, triangles: Math.round((mesh.geometry.index?.count ?? mesh.geometry.getAttribute("position").count) / 3), hidden: !mesh.visible }));
  }
  /** Which ones are not drawn. They do not cast a shadow either: without its roof, there is light in a house. */
  hide(ids: ReadonlySet<number>) { this.meshes.forEach((mesh, id) => { mesh.visible = !ids.has(id); }); }

  /** Stands the picture up, again if its background or its relief have changed. */
  private stand(settings: Settings): Card | null {
    const pictures = this.pictures, key = [settings.cutout, settings.cutoutTolerance, settings.cutoutInside, settings.relief, settings.sheet, settings.columns, settings.rows].join(); if (!pictures || key === this.cardKey) return this.card;
    const card = makeCard(pictures, settings, TALL); this.clearModel();
    this.pictures = pictures; this.card = card; this.cardKey = key; this.model = card.mesh; this.tall = card.tall; this.pivot.add(card.mesh); this.materials.adopt(card.mesh); return card;
  }

  /** A picture that fills its rectangle: it has no silhouette. */
  opaque(settings: Settings) { return this.stand(settings)?.opaque ?? false; }

  /** The animations of a picture and how many frames each one has. */
  animations(settings: Settings): { id: string; count: number; /** How long each frame lasts, if the file says it. */ ms?: number[] }[] { const said = new Map((this.pictures?.clips ?? []).map((clip, i) => [clipId(clip, i), clip.ms])); return [...this.stand(settings)?.clips ?? []].map(([id, count]) => { const ms = said.get(id); return { id, count, ...(ms?.length === count ? { ms } : {}) }; }); }
  /** The file of Aseprite that is open, with the frames of it that each animation takes. */
  get aseprite() { const file = this.pictures?.aseprite; return file && { ...file, clips: Object.fromEntries((this.pictures!.clips ?? [{ name: "", frames: [0], ms: [100] }]).map((clip, i): [string, number[]] => [this.pictures!.clips ? clipId(clip, i) : "static", clip.frames])) }; }
  /** How a picture should be cut, if it is a sprite sheet. */
  detect(settings: Settings) { return this.pictures ? detect(this.pictures, settings) : { sheet: "none" as const, columns: 1, rows: 1 }; }
  /** The sheet and where it is cut. */
  cuts(settings: Settings) { return this.pictures && cuts(this.pictures, settings); }
  /** What the pictures measure, and what part of them the drawing takes. */
  taken(settings: Settings) { const card = this.stand(settings); return card && { box: card.box, whole: card.whole, height: card.size[1], width: card.size[0] }; }
  /** What a drawing measures in its own pixels, on its longest side. */
  native(settings: Settings) { const card = this.stand(settings); return card ? Math.max(...card.size) : 0; }

  get source() { return this.loaded ? { name: this.loaded.name, credit: this.loaded.credit } : { name: "explorer", credit: undefined }; }

  /** How tall what is open is, in the units of the view. */
  get height() { return this.tall; }

  private pose(index: number, settings: Settings, angle: number) {
    const time = index / settings.frames, phase = time * Math.PI * 2, amount = settings.motionAmount / 100, { motion } = settings, card = this.stand(settings); this.arrange(settings); const { big } = this;
    if (card) this.materials.wear(card.maps(settings.clip, Math.floor(index * (card.clips.get(settings.clip) ?? 1) / settings.frames)));
    else if (this.mixer) {
      const clip = this.clips.get(settings.clip), key = `${settings.clip}|${settings.inPlace}`;
      if (key !== this.active) { this.mixer.stopAllAction(); if (this.active) this.mixer.uncacheRoot(this.mixer.getRoot()); if (clip) this.mixer.clipAction(settings.inPlace ? onTheSpot(clip, this.model) : clip).play(); this.active = key; }
      this.mixer.setTime(time * (clip?.duration ?? 1));
    } else this.demo.pose(time, settings.clip);
    const lift = motion === "bounce" ? Math.abs(Math.sin(phase / 2 * 2)) * amount * .7 : motion === "float" ? (Math.sin(phase) + 1) * amount * .16 : 0;
    const squash = motion === "bounce" ? 1 - (1 - Math.min(1, Math.abs(Math.sin(phase)) * 3)) * amount * .28 : 1, sway = motion === "sway" ? Math.sin(phase) * amount * .7 : 0;
    this.pivot.position.set(motion === "shake" ? (index % 2 ? 1 : -1) * amount * .06 * big : 0, lift * big, 0);
    // The model turns and the light stays: what a game sees when a character walks another way.
    this.pivot.rotation.y = -THREE.MathUtils.degToRad(angle) + (motion === "spin" ? phase : 0); this.pivot.updateMatrixWorld(true);
    this.materials.setShape(settings.grid ? this.tall / (settings.grid * 2) : 0, THREE.MathUtils.degToRad(settings.twist), sway * big, settings.stretch / 100 * squash, this.tall);
    const tilt = THREE.MathUtils.degToRad(settings.elevation), half = settings.span / 2, ratio = this.ratioOf(settings);
    // The other directions of a character look at the same place of the world, and not of the model: their feet do not move.
    const [x, z] = turned(settings.targetX, settings.targetZ, settings.angle), y = settings.targetY;
    Object.assign(this.camera, { left: -half, right: half, top: half * ratio, bottom: -half * ratio });
    // It sees 12 units deep, or as far as the model goes.
    const deep = Math.max(6, this.farthest(settings)), away0 = 14 + deep; this.camera.near = 14; this.camera.far = 14 + deep * 2;
    this.camera.position.set(x, y + Math.sin(tilt) * away0, z + Math.cos(tilt) * away0); this.camera.lookAt(x, y, z); this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld();
    const side = THREE.MathUtils.degToRad(settings.light), up = THREE.MathUtils.degToRad(settings.lightHeight);
    const middle = this.shade(settings, ratio, [x, y, z]), away = middle.away; this.key.position.set(middle.at[0] + Math.sin(side) * Math.cos(up) * away, middle.at[1] + Math.sin(up) * away, middle.at[2] + Math.cos(side) * Math.cos(up) * away);
    this.key.color.set(settings.keyColor); this.key.intensity = settings.keyLight / 100 * 3; this.key.castShadow = settings.castShadows;
    this.fill.color.set(settings.fillColor); this.fill.groundColor.set(settings.fillColor).multiplyScalar(.45); this.fill.intensity = settings.fillLight / 100 * 3;
    this.materials.setLight(settings, this.key, big); this.cut(settings, tilt);
  }

  /** From what is looked at to the last corner of the model. */
  private farthest({ targetX, targetY, targetZ }: Settings): number {
    const { body } = this; if (!body) return 0;
    const reach = (from: number, to: number, at: number) => Math.max(Math.abs(from - at), Math.abs(to - at)); return Math.hypot(reach(body.min.x, body.max.x, targetX), reach(body.min.y, body.max.y, targetY), reach(body.min.z, body.max.z, targetZ));
  }

  /** Where there are shadows: over the whole model as usual, and around what is seen when one is close to it or it is big. */
  private shade(settings: Settings, ratio: number, target: [number, number, number]): { at: [number, number, number]; away: number } {
    const { key, reach } = this, { camera } = key.shadow, near = Boolean(this.body) && (this.big !== 1 || settings.span < 1.8 || settings.targetX !== 0 || settings.targetZ !== 0), far = this.farthest(settings);
    const wide = near ? Math.min(far, settings.span * Math.hypot(1, ratio) * 1.5) : reach, away = near ? far * 2.4 : reach * 2.4, at: [number, number, number] = near ? target : [0, TALL / 2, 0];
    Object.assign(camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: near ? away * .01 : .5, far: near ? away + far * 1.6 : reach * 6 }); camera.updateProjectionMatrix();
    key.shadow.normalBias = near ? .03 * wide / 3.4 : .03; key.target.position.set(...at); key.target.updateMatrixWorld();
    if (near !== this.near) { this.near = near; key.shadow.mapSize.setScalar(near || reach > 4 ? 2048 : 1024); key.shadow.map?.dispose(); key.shadow.map = null; }
    return { at, away };
  }

  /** Two planes that go with the camera. The shadows are still those of the whole model. */
  private cut({ cutNear, cutFar }: Settings, tilt: number) {
    const planes: THREE.Plane[] = [];
    if (cutNear || cutFar) {
      const ahead = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt)), box = new THREE.Box3().setFromObject(this.pivot), corner = new THREE.Vector3(); let front = -Infinity, back = Infinity;
      for (let i = 0; i < 8; i++) { const at = corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).dot(ahead); front = Math.max(front, at); back = Math.min(back, at); }
      const deep = front - back;
      if (cutNear) planes.push(this.cuts3D[0]!.set(ahead.clone().negate(), front - deep * cutNear / 100));
      if (cutFar) planes.push(this.cuts3D[1]!.set(ahead, -(back + deep * cutFar / 100)));
    }
    this.renderer.clippingPlanes = planes;
  }

  /** The place of the model that is seen at a point of the picture (from 0 to 1), in the world of the view; `null`, there is nothing there. */
  pick(index: number, settings: Settings, x: number, y: number): [number, number, number] | null {
    this.pose(index, settings, settings.angle); this.ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.camera);
    const hit = this.ray.intersectObject(this.pivot, true).find(({ point, object }) => object.visible && this.renderer.clippingPlanes.every((plane) => plane.distanceToPoint(point) >= 0));
    return hit ? [hit.point.x, hit.point.y, hit.point.z] : null;
  }

  private shoot(layer: Layer | "id", settings: Settings, width: number, height = width): Uint8ClampedArray {
    this.materials.use(layer, settings); this.renderer.render(this.scene, this.camera);
    const gl = this.renderer.getContext(), raw = new Uint8ClampedArray(width * height * 4), out = new Uint8ClampedArray(raw.length), row = width * 4;
    gl.pixelStorei(gl.PACK_ALIGNMENT, 4); gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(raw.buffer));
    for (let y = 0; y < height; y++) out.set(raw.subarray(y * row, y * row + row), (height - 1 - y) * row);
    return out;
  }

  /** Every layer of a frame, `samples` times larger than it will be. */
  private passes(index: number, settings: Settings, angle: number): Passes {
    const width = settings.size * settings.samples, height = Math.round(settings.size * this.ratioOf(settings)) * settings.samples; this.pose(index, settings, angle); this.renderer.setSize(width, height, false);
    return { width, height, ...Object.fromEntries(ALL.map((layer) => [layer, this.shoot(layer, settings, width, height)])) } as Passes;
  }

  /** `at`: where its corner is, if it is a piece of a bigger picture. */
  frame(index: number, settings: Settings, angle = settings.angle, previous?: Frame, at?: readonly [number, number]): Frame { return finish(this.passes(index, settings, angle), settings, previous, at); }

  /** What the model takes, seen from here: how many units wide and high, and the camera that has it in the middle. */
  bounds(settings: Settings): { width: number; height: number } & Target { const seen = this.silhouette(settings, [settings.angle]); if (!seen) return { width: 0, height: 0, targetX: 0, targetY: this.tall / 2, targetZ: 0 }; const { left, right, top, bottom, view } = seen; return { width: right - left, height: top - bottom, ...pan(view, (left + right) / 2, (top + bottom) / 2) }; }


  /** The model as it is, smooth and large, to compare. */
  preview(canvas: HTMLCanvasElement, index: number, settings: Settings, width = 480) {
    const height = Math.round(width * this.ratioOf(settings)); this.pose(index, settings, settings.angle); this.renderer.setSize(width, height, false); this.materials.use("final", { ...settings, shading: this.pictures ? "flat" : "pbr" });
    this.renderer.render(this.scene, this.camera); canvas.width = width; canvas.height = height; canvas.getContext("2d")!.drawImage(this.renderer.domElement, 0, 0);
  }

  /** The view in which an opaque picture fills a scene from edge to edge, or any other thing is seen whole. */
  whole(settings: Settings): Pick<Settings, "span" | "targetY"> {
    const card = this.stand(settings), { ratio } = this; if (card?.opaque) { const k = TALL / Math.max(...card.size); return { span: Math.min(card.size[0] * k, card.size[1] * k / ratio), targetY: card.tall / 2 }; }
    this.ratio = 1; try { const { span, targetY } = this.fit({ ...settings, height: 0 }, [settings.angle]); return { span: Math.min(14, span / Math.min(1, ratio)), targetY }; } finally { this.ratio = ratio; }
  }
  /** How a scene is being looked at, to know what is in front of what. */
  space({ span, size, elevation, targetY }: Settings): Space { return { unit: span / size, tilt: THREE.MathUtils.degToRad(elevation), targetY, width: size, height: Math.round(size * this.ratio) }; }

  /** The tightest view in which nothing is cut, in any of these directions, at any moment. */
  fit(settings: Settings, angles: readonly number[]): Pick<Settings, "span" | "targetX" | "targetY" | "targetZ"> {
    const card = this.stand(settings), ratio = settings.height ? settings.height / settings.size : 1, middle0 = { targetX: 0, targetZ: 0 };
    if (card && settings.motion === "none" && !settings.elevation && angles.every((a) => !a)) {
      // A drawing smaller than the canvas is not stretched: each of its pixels is one of the result, and they fall in the same place.
      const longest = Math.max(...card.size), margin = card.opaque ? 0 : 2, pixel = TALL / longest;
      if (Math.max(card.size[0], card.size[1] / ratio) + margin <= settings.size) return { ...middle0, span: settings.size * pixel, targetY: Math.ceil(card.size[1] / 2) * pixel };
      // A whole picture takes the canvas from edge to edge; the rest leave room for the line.
      const wide = ratio === 1 ? TALL : Math.max(card.size[0], card.size[1] / ratio) * pixel; return { ...middle0, span: card.opaque ? wide : wide * settings.size / (settings.size - 4), targetY: this.tall / 2 };
    }
    const seen = this.silhouette(settings, angles); if (!seen) return { ...middle0, span: settings.span, targetY: settings.targetY };
    const { left, right, top, bottom, unit, view, side } = seen, reach = Math.max(-left, right) * 2 / unit, need = Math.max(reach, (top - bottom) / unit / ratio) + 2, middle = (top + bottom) / 2 / unit, fine = this.big === 1 ? 100 : 1e4;
    // Room for the outline and a spare pixel on each side.
    return { ...middle0, span: Math.round(Math.min(unit * side, need * unit * settings.size / (settings.size - 6)) * fine) / fine, targetY: Math.round((view.targetY + middle * unit / Math.max(.2, Math.cos(THREE.MathUtils.degToRad(settings.elevation)))) * fine) / fine };
  }

  /** The box of everything that is seen from any of these directions, at any moment: in units, from the middle of `view`. */
  private silhouette(settings: Settings, angles: readonly number[]) {
    this.stand(settings); this.arrange(settings);
    const side = 160, wide: Settings = { ...settings, targetX: 0, targetZ: 0, cutNear: 0, cutFar: 0, size: side, height: side, samples: 1, span: this.big === 1 ? 12 : this.farthest({ ...settings, targetX: 0, targetY: this.tall / 2, targetZ: 0 }) * 2.4, targetY: this.tall / 2 }, steps = Math.min(settings.frames, 12); let left = side, right = 0, top = side, bottom = 0;
    this.renderer.setSize(side, side, false);
    for (const angle of angles) for (let i = 0; i < steps; i++) {
      this.pose(Math.floor(i * settings.frames / steps), wide, angle); const data = this.shoot("albedo", wide, side);
      for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) if (data[(y * side + x) * 4 + 3]) { if (x < left) left = x; if (x + 1 > right) right = x + 1; if (y < top) top = y; if (y + 1 > bottom) bottom = y + 1; }
    }
    if (right <= left) return null;
    const unit = wide.span / side; return { left: (left - side / 2) * unit, right: (right - side / 2) * unit, top: (side / 2 - top) * unit, bottom: (side / 2 - bottom) * unit, unit, side, view: wide };
  }

  /** Where the point between the feet falls in a frame, in pixels. */
  foot(settings: Settings) { const p = this.pivotPoint(settings); return { x: Math.round((p.x + 1) / 2 * settings.size), y: Math.round((1 - p.y) / 2 * settings.size * this.ratioOf(settings)) }; }
  private pivotPoint(settings: Settings) { this.pose(0, { ...settings, motion: "none" }, settings.angle); return new THREE.Vector3(0, 0, 0).project(this.camera); }

  dispose() { this.dead = true; this.turn++; this.clearModel(); this.materials.dispose(); this.key.dispose(); if (this.shared) return; this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
