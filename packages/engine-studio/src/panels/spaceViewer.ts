// The room in three dimensions: the same scene that the game draws, seen from any side, with what the game does not draw over it (floor, walls, boxes, lights, the camera) and the arrows
// that move things. It has its own canvas, and the game does not know of it.
import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, BufferGeometry, Color, ConeGeometry, DoubleSide, EdgesGeometry, Float32BufferAttribute, GridHelper, Group, Line, LineBasicMaterial, LineDashedMaterial, LineLoop, LineSegments, MathUtils, Mesh, MeshBasicMaterial, NearestFilter, Object3D,
  OrthographicCamera, PerspectiveCamera, Plane, Quaternion, Raycaster, Scene, ShapeUtils, SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer, WireframeGeometry, type Camera, type Texture,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import type { GameVec2, GameVec3 } from "@pointclick-engine/engine-core";
import { extentOf, type Backdrop, type Body } from "../editor/space";
import { degreesOf, spun } from "../stage/turning";
import type { Grip, SpaceLayer, SpaceView } from "../editor/view";

export interface SpaceScene {
  room: string; bodies: readonly Body[]; backdrop: Backdrop; background: string; pixelated: boolean;
  /** The square of the floor, and how high the feet are. */
  ground: { x: GameVec2; z: GameVec2; feet: number };
  chosen: string | null; grip: Grip; snap: boolean; unseen: readonly SpaceLayer[]; colours: Readonly<Record<string, string>>;
  /** Whether the floor can be walked outside what is drawn. */
  volume: boolean;
}
/** What is being dragged, from how it was when it was taken. */
export type Dragged = { what: "move"; to: GameVec3 } | { what: "turn"; to: GameVec3 } | /** A drawing, as many pixels of the mouse. */ { what: "spin"; dx: number; dy: number; lean: boolean } | { what: "size"; by: GameVec3 } | { what: "point"; index: number; fresh: boolean; to: GameVec2 } | { what: "approach"; to: GameVec3 };
export interface SpaceHost {
  /** What the game draws, and its camera. */
  game(): { scene: Scene; camera: Camera } | null;
  choose(path: string | null): void;
  /** A place was being asked for: it is this one. */
  aimed(place: GameVec3 | null): boolean;
  /** `first`, it has just been taken; `last`, it has been let go. */
  drag(path: string, dragged: Dragged, when: "first" | "on" | "last"): void;
  cut(path: string, index: number): void;
  /** It is being turned: it can no longer be seen from a fixed side. */
  freed(): void;
  menu(at: { clientX: number; clientY: number }, path: string | null, /** On the floor. */ place: GameVec3 | null, below: readonly string[]): void;
  story(path: string): void;
  /** Once for each picture: to place what is written over it. */
  drawn(project: (at: GameVec3) => { x: number; y: number; seen: boolean }, over: string | null): void;
}

const LAYER: Readonly<Record<string, SpaceLayer>> = { floor: "floor", holes: "floor", areas: "floor", walls: "walls", hotspots: "things", npcs: "things", transitions: "things", initialItems: "things", spawn: "things", lights: "lights", particles: "lights", overlays: "planes", planes: "planes", piece: "planes", models: "models", camera: "game", target: "game" };
/** Those that are behind everything when something is pressed. */
const LAST: readonly string[] = ["floor", "overlays", "planes", "areas", "holes"];
const BACK = "#0d1420", CHOSEN = "#ffc857", KNOB = 9, FOV = 42;
/** What is drawn over everything, so that it is always found. */
const OVER = 1000;
/** Where each room was being looked at. */
const eyes = new Map<string, { position: Vector3; target: Vector3; zoom: number }>();

export type SpaceViewer = ReturnType<typeof createSpaceViewer>;
export function createSpaceViewer(canvas: HTMLCanvasElement, host: SpaceHost) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); renderer.toneMapping = ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.autoClear = false;
  const marks = new Scene(), painted = new Scene(), drawn = new Group(), proxy = new Object3D(); marks.add(drawn, proxy, new AmbientLight());
  const near = new PerspectiveCamera(FOV, 1, 0.1, 600), flat = new OrthographicCamera(-10, 10, 10, -10, -400, 600); let eye: Camera & { isPerspectiveCamera?: boolean } = near;
  const orbit = new OrbitControls(near, canvas); orbit.zoomToCursor = true; orbit.mouseButtons = { LEFT: 0, MIDDLE: 0, RIGHT: 2 }; orbit.minDistance = 0.3; orbit.maxDistance = 300; orbit.screenSpacePanning = true;
  const arrows = new TransformControls(near, canvas), gizmo = arrows.getHelper(); arrows.size = 0.85; marks.add(gizmo);
  const loader = new TextureLoader(), pictures = new Map<string, Texture>(), made: { dispose(): void }[] = [];
  let now: SpaceScene | null = null, view: SpaceView = "free", looked = false, size: [number, number] = [1, 1], request = 0, gone = false, over: string | null = null;
  const keep = <T extends { dispose(): void }>(thing: T): T => { made.push(thing); return thing; };

  // ── What is drawn over the game ──
  const picture = (url: string, pixelated: boolean): Texture => { let one = pictures.get(url); if (!one) { one = loader.load(url); one.colorSpace = SRGBColorSpace; if (pixelated) { one.magFilter = one.minFilter = NearestFilter; one.generateMipmaps = false; } pictures.set(url, one); } return one; };
  const surface = (colour: string, opacity: number) => keep(new MeshBasicMaterial({ color: colour, transparent: true, opacity, side: DoubleSide, depthWrite: false, toneMapped: false })), stroke = (colour: string, on: boolean, dashed = false) => keep(dashed ? new LineDashedMaterial({ color: colour, dashSize: 0.25, gapSize: 0.15, toneMapped: false, depthTest: !on }) : new LineBasicMaterial({ color: colour, toneMapped: false, depthTest: !on, transparent: !on, opacity: on ? 1 : 0.75 }));
  const points = (list: readonly (readonly number[])[]) => keep(new BufferGeometry().setFromPoints(list.map(([x, y, z]) => new Vector3(x, y, z))));
  const line = (list: readonly (readonly number[])[], colour: string, { on = false, closed = false, dashed = false } = {}) => { const one = new (closed ? LineLoop : Line)(points(list), stroke(colour, on, dashed)); if (dashed) one.computeLineDistances(); one.renderOrder = on ? OVER : 1; return one; };
  /** A face from its corners, that can have dents. */
  function face(corners: readonly (readonly number[])[], uvs?: readonly GameVec2[], flatten: "floor" | "front" = "floor"): BufferGeometry {
    const geometry = keep(new BufferGeometry()); geometry.setAttribute("position", new Float32BufferAttribute(corners.flat(), 3)); if (uvs) geometry.setAttribute("uv", new Float32BufferAttribute(uvs.flat(), 2));
    geometry.setIndex(ShapeUtils.triangulateShape(corners.map(([x, y, z]) => new Vector2(x, flatten === "floor" ? z : y)), []).flat()); return geometry;
  }
  const solid = (geometry: BufferGeometry, colour: string, opacity: number, path: string) => { const one = new Mesh(geometry, surface(colour, opacity)); one.userData.path = path; return one; };

  function bodyMarks(body: Body, scene: SpaceScene): Object3D[] {
    const { at, form, kind, path } = body, on = path === scene.chosen, colour = scene.colours[kind] ?? "#c9ced8", edge = on ? CHOSEN : colour, [x, y, z] = at, feet = scene.ground.feet, dashed = body.conditional && !on;
    switch (form.what) {
      case "box": {
        const geometry = keep(new BoxGeometry(...(form.half.map((n) => Math.max(0.02, n * 2)) as GameVec3))), group = new Group(); group.position.set(x, y, z); group.rotation.y = form.turn; group.add(solid(geometry, colour, on ? 0.3 : 0.14, path)); const edges = new LineSegments(keep(new EdgesGeometry(geometry)), stroke(edge, on, dashed)); if (dashed) edges.computeLineDistances(); edges.renderOrder = on ? OVER : 1; group.add(edges);
        // Where it stands, for something that hangs.
        return [group, ...(on && Math.abs(y - form.half[1] - feet) > 0.05 ? [line([[x, y - form.half[1], z], [x, feet, z]], edge, { on, dashed: true })] : []), ...(body.approach && on ? [line([at, body.approach], edge, { on, dashed: true })] : [])];
      }
      case "person": {
        const h = form.height, w = h * 0.16, ring = Array.from({ length: 28 }, (_, i) => { const a = (i * Math.PI * 2) / 28; return [x + Math.cos(a) * w * 1.3, y + 0.02, z + Math.sin(a) * w * 1.3]; }), body3 = solid(keep(new BoxGeometry(w * 2, h, w * 1.2)), colour, on ? 0.22 : 0.02, path); body3.position.set(x, y + h / 2, z);
        return [body3, line(ring, edge, { on, closed: true }), line([[x, y, z], [x, y + h, z]], edge, { on }), ...(kind === "spawn" ? [line([[x - w, y + 0.02, z + w * 1.8], [x, y + 0.02, z + w * 2.8], [x + w, y + 0.02, z + w * 1.8]], edge, { on })] : []), ...(body.approach && on ? [line([at, body.approach], edge, { on, dashed: true })] : [])];
      }
      case "outline": {
        const lift = kind === "floor" ? 0.01 : 0.025, top = form.points.map(([px, pz], i) => [px, form.heights[i]! + lift, pz] as const), red = form.closed && !on ? scene.colours.walls! : edge, raised = form.heights.some((h) => Math.abs(h - feet) > 0.01);
        return [solid(face(top), form.closed ? scene.colours.walls! : colour, on ? 0.26 : kind === "floor" ? 0.1 : 0.2, path), line(top, red, { on, closed: true }), ...(raised ? top.map(([px, py, pz]) => line([[px, py, pz], [px, feet, pz]], red, { on })) : [])];
      }
      case "light": {
        const bulb = solid(keep(new SphereGeometry(on ? 0.2 : 0.16, 16, 12)), form.colour, 1, path); bulb.position.set(x, y, z); const out: Object3D[] = [bulb, line([[x, y, z], [x, feet, z]], form.colour, { dashed: true })];
        if (on) { const reach = new LineSegments(keep(new WireframeGeometry(keep(new SphereGeometry(form.reach, 20, 10)))), keep(new LineBasicMaterial({ color: form.colour, transparent: true, opacity: 0.16, toneMapped: false }))); reach.position.set(x, y, z); out.push(reach); }
        if (form.cone) { const long = Math.min(form.reach, 8), cone = new LineSegments(keep(new EdgesGeometry(keep(new ConeGeometry(long * Math.tan(Math.min(1.5, form.cone.angle / 2)), long, 16, 1, true).translate(0, -long / 2, 0)), 1)), stroke(form.colour, false)); cone.position.set(x, y, z); cone.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), new Vector3(...form.cone.direction).normalize())); out.push(cone); }
        return out;
      }
      case "card": {
        const corners = form.corners.map((one) => one.at), material = keep(new MeshBasicMaterial({ map: picture(form.image, scene.pixelated), side: DoubleSide, transparent: true, alphaTest: 0.05, opacity: body.conditional ? 0.6 : 1, toneMapped: false })), one = new Mesh(face(corners, form.corners.map(({ uv }) => uv), "front"), material); one.userData.path = path;
        const border = line(corners, edge, { on, closed: true }); if (!on) (border.material as LineBasicMaterial).opacity = 0.22; return [one, border];
      }
      case "model": {
        // The model itself is drawn by the game: here, only what it takes.
        const [a, b, c, d, e, f, g, h] = form.corners as [GameVec3, GameVec3, GameVec3, GameVec3, GameVec3, GameVec3, GameVec3, GameVec3], out: Object3D[] = on ? [line([a, b, c, d], CHOSEN, { on, closed: true }), line([e, f, g, h], CHOSEN, { on, closed: true }), ...([[a, e], [b, f], [c, g], [d, h]] as const).map((two) => line(two, CHOSEN, { on }))] : [];
        if (form.outline && !scene.unseen.includes("walls")) { const ground = form.outline.map(([px, pz]) => [px, feet + 0.03, pz] as const); if (ground.length > 2) out.push(line(ground, scene.colours.walls!, { closed: true, on }), new Mesh(face(ground), surface(scene.colours.walls!, 0.16))); } return out;
      }
      case "camera": {
        const view = new PerspectiveCamera(form.fov, 16 / 9, 0.1, 1); view.position.set(x, y, z); view.lookAt(...form.target); view.updateMatrixWorld(true); const far = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([px, py]) => { const high = Math.tan(MathUtils.degToRad(form.fov / 2)) * 1.6; return new Vector3(px * high * (16 / 9), py * high, -1.6).applyMatrix4(view.matrixWorld).toArray(); });
        const body3 = solid(keep(new BoxGeometry(0.45, 0.45, 0.6)), colour, on ? 0.5 : 0.3, path); body3.position.copy(view.position); body3.quaternion.copy(view.quaternion); return [body3, line(far, edge, { on, closed: true }), ...far.map((corner) => line([at, corner], edge, { on })), line([at, form.target], edge, { dashed: true })];
      }
      default: { const one = solid(keep(new SphereGeometry(0.16, 14, 10)), colour, 0.9, path); one.position.set(x, y, z); return [one]; }
    }
  }
  /** The corners that are dragged, and the place where one goes before using it. */
  let knobs: { path: string; index: number; what: "point" | "fresh" | "approach"; mesh: Mesh }[] = [];
  function knobsOf(body: Body, feet: number): void {
    const add = (what: "point" | "fresh" | "approach", index: number, at: readonly number[], colour: string) => { const mesh = new Mesh(keep(new SphereGeometry(1, 12, 8)), keep(new MeshBasicMaterial({ color: colour, depthTest: false, transparent: true, opacity: what === "fresh" ? 0.55 : 1, toneMapped: false }))); mesh.position.set(at[0]!, at[1]!, at[2]!); mesh.renderOrder = OVER + 1; drawn.add(mesh); knobs.push({ path: body.path, index, what, mesh }); };
    const outline = body.form.what === "outline" ? body.form.points.map(([x, z], i) => [x, (body.form as { heights: readonly number[] }).heights[i]!, z]) : body.form.what === "model" && body.form.outline ? body.form.outline.map(([x, z]) => [x, feet + 0.03, z]) : [];
    outline.forEach((at, i) => { const next = outline[(i + 1) % outline.length]!; add("point", i, at, CHOSEN); add("fresh", i + 1, at.map((n, j) => (n + next[j]!) / 2), "#6f86b8"); });
    if (body.approach) add("approach", 0, body.approach, "#7fd88f");
  }

  function draw(scene: SpaceScene): void {
    made.splice(0).forEach((one) => one.dispose()); drawn.clear(); painted.clear(); knobs = []; const { ground, unseen } = scene, seen = (body: Body) => !unseen.includes(LAYER[body.kind] ?? "things");
    const wide = Math.ceil(Math.max(ground.x[1] - ground.x[0], ground.z[1] - ground.z[0]) / 2) * 2 + 4, grid = new GridHelper(wide, wide, "#3d5379", "#22324f"); grid.position.set((ground.x[0] + ground.x[1]) / 2, ground.feet - 0.005, (ground.z[0] + ground.z[1]) / 2); keep(grid.geometry); keep(grid.material); (grid.material as LineBasicMaterial).toneMapped = false; drawn.add(grid);
    if (!unseen.includes("planes")) for (const quad of scene.backdrop) painted.add(new Mesh(face(quad.map(({ at }) => at), quad.map(({ uv }) => uv), quad.every(({ at }) => at[2] === quad[0]!.at[2]) ? "front" : "floor"), keep(new MeshBasicMaterial({ map: picture(scene.background, scene.pixelated), side: DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }))));
    for (const body of scene.bodies) { if (!seen(body) && body.path !== scene.chosen) continue; for (const one of bodyMarks(body, scene)) (body.form.what === "card" ? painted : drawn).add(one); }
    const chosen = scene.bodies.find(({ path }) => path === scene.chosen); if (chosen) knobsOf(chosen, ground.feet);
  }

  // ── The arrows ──
  let held: { path: string; body: Body; first: boolean } | null = null;
  function hold(body: Body | undefined, scene: SpaceScene): void {
    const can = body && { move: body.moves, turn: body.turns, size: body.sizes }[scene.grip]; if (!body || !can?.some(Boolean)) { arrows.detach(); return; }
    if (!held) { proxy.position.set(...body.at); proxy.rotation.set(...(body.turn.map(MathUtils.degToRad) as GameVec3)); proxy.scale.set(1, 1, 1); }
    arrows.setMode(({ move: "translate", turn: "rotate", size: "scale" } as const)[scene.grip]); arrows.setSpace(scene.grip === "move" ? "world" : "local"); arrows.showX = can[0]; arrows.showY = can[1]; arrows.showZ = can[2]; arrows.translationSnap = scene.snap ? 0.25 : null; arrows.rotationSnap = scene.snap ? MathUtils.degToRad(15) : null; arrows.scaleSnap = scene.snap ? 0.25 : null; if (arrows.object !== proxy) arrows.attach(proxy);
  }
  const taken = (): Dragged => { const { grip } = now!; return grip === "move" ? { what: "move", to: proxy.position.toArray() as GameVec3 } : grip === "turn" ? { what: "turn", to: degreesOf(proxy.quaternion) } : { what: "size", by: proxy.scale.toArray() as GameVec3 }; };
  arrows.addEventListener("dragging-changed", ({ value }) => {
    orbit.enabled = !value; if (value) { const body = now?.bodies.find(({ path }) => path === now!.chosen); held = body ? { path: body.path, body, first: true } : null; return; }
    if (held && !held.first) host.drag(held.path, taken(), "last"); held = null; if (now) hold(now.bodies.find(({ path }) => path === now!.chosen), now);
  });
  arrows.addEventListener("objectChange", () => { if (!held) return; host.drag(held.path, taken(), held.first ? "first" : "on"); held.first = false; });

  // ── With the mouse ──
  const ray = new Raycaster(), pointer = new Vector2(), hit = new Vector3();
  const aim = (e: { clientX: number; clientY: number }) => { const box = canvas.getBoundingClientRect(); pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2); ray.setFromCamera(pointer, eye); if (!eye.isPerspectiveCamera) ray.ray.origin.addScaledVector(ray.ray.direction, -200); };
  const onPlane = (height: number): GameVec3 | null => (ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -height), hit) ? (hit.toArray() as GameVec3) : null);
  /** What is under the mouse, the nearest first; the floor and what is painted, last. */
  function under(): string[] {
    const found = ray.intersectObjects([...drawn.children, ...painted.children], true).flatMap(({ object, distance }) => (object instanceof Mesh && typeof object.userData.path === "string" ? [{ path: object.userData.path as string, distance }] : []));
    if (now && !now.unseen.includes("models")) for (const body of now.bodies) { const model = body.form.what === "model" && host.game()?.scene.getObjectByName(`model:${body.id}`), [first] = model ? ray.intersectObject(model, true) : []; if (first) found.push({ path: body.path, distance: first.distance }); }
    const kinds = new Map(now?.bodies.map(({ path, kind }) => [path, kind])), last = (path: string) => { const place = LAST.indexOf(kinds.get(path) ?? ""); return place < 0 ? 9 : place; }; return [...new Set(found.sort((a, b) => last(b.path) - last(a.path) || a.distance - b.distance).map(({ path }) => path))];
  }
  /** On something that is stood on, or on the floor. */
  function place(): GameVec3 | null { const floor = now && onPlane(now.ground.feet); if (!floor || !now) return null; for (const body of now.bodies) if (body.form.what === "model" && /\/models\//.test(body.path)) { const model = host.game()?.scene.getObjectByName(`model:${body.id}`), [first] = model ? ray.intersectObject(model, true) : [], up = first?.face?.normal.clone().transformDirection(first.object.matrixWorld); if (first && up && up.y > 0.7 && first.point.y > now.ground.feet + 0.05 && first.point.distanceTo(ray.ray.origin) < new Vector3(...floor).distanceTo(ray.ray.origin)) return first.point.toArray().map((n) => Math.round(n * 100) / 100) as GameVec3; } return floor.map((n) => Math.round(n * 100) / 100) as GameVec3; }
  const knobUnder = () => { const [first] = ray.intersectObjects(knobs.map(({ mesh }) => mesh), false); return knobs.find(({ mesh }) => mesh === first?.object); };
  /** What is turned with the middle button, as if it were taken with the hand. */
  let round: { body: Body; x: number; y: number; pointer: number; first: boolean } | null = null;
  const turnIt = (e: PointerEvent, last: boolean) => {
    const { body, x, y, first } = round!, dx = e.clientX - x, dy = e.clientY - y; if (first && Math.hypot(dx, dy) < 3) return;
    host.drag(body.path, body.kind === "piece" ? { what: "spin", dx, dy, lean: e.shiftKey } : { what: "turn", to: spun(body.turn, dx, dy, { eye: eye.quaternion, roll: e.shiftKey, upright: !body.turns[0], snap: now?.snap ?? false }) }, last ? "last" : first ? "first" : "on"); round!.first = false;
  };
  /** What the middle button takes: what is selected if it is under the mouse, and if not, what was brought. Over the rest, the whole room turns. */
  const toTurn = (): Body | undefined => { const all = under(), body = (path: string | undefined) => now?.bodies.find((one) => one.path === path); if (all.includes(now?.chosen ?? "")) { const own = body(now!.chosen!); if (own?.turns[1]) return own; } /* The boxes of what can be touched are not in the way: nobody sees them while playing. */ return all.map(body).find((one) => one && ["models", "piece"].includes(one.kind) && one.turns[1]); };
  let pressedAt: { x: number; y: number; button: number } | null = null, pulled: { knob: (typeof knobs)[number]; height: number; first: boolean; pointer: number } | null = null;
  const pull = (e: PointerEvent, last: boolean) => { const one = pulled!; aim(e); const at = onPlane(one.height); if (!at || (last && one.first)) return; const snap = (n: number) => (now?.snap ? Math.round(n * 4) / 4 : Math.round(n * 100) / 100); host.drag(one.knob.path, one.knob.what === "approach" ? { what: "approach", to: [snap(at[0]), one.height, snap(at[2])] } : { what: "point", index: one.knob.index, fresh: one.knob.what === "fresh", to: [snap(at[0]), snap(at[2])] }, last ? "last" : one.first ? "first" : "on"); one.first = false; };
  const down = (e: PointerEvent) => {
    canvas.focus({ preventScroll: true }); aim(e); pressedAt = { x: e.clientX, y: e.clientY, button: e.button }; const knob = arrows.axis ? undefined : knobUnder();
    if (knob && e.button === 0 && e.altKey && knob.what === "point") { host.cut(knob.path, knob.index); pressedAt = null; e.stopImmediatePropagation(); return; }
    if (e.button === 1) {
      const body = toTurn(); if (body) { if (body.path !== now?.chosen) host.choose(body.path); round = { body, x: e.clientX, y: e.clientY, pointer: e.pointerId, first: true }; canvas.setPointerCapture(e.pointerId); pressedAt = null; e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (!e.shiftKey) free();
    }
    if (knob && e.button === 0) { pulled = { knob, height: knob.mesh.position.y, first: true, pointer: e.pointerId }; orbit.enabled = false; canvas.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); }
  };
  const move = (e: PointerEvent) => { if (round) { if (e.pointerId === round.pointer) { turnIt(e, false); e.stopImmediatePropagation(); } return; } if (pulled) { if (e.pointerId === pulled.pointer) { pull(e, false); e.stopImmediatePropagation(); } return; } if (e.buttons) return; aim(e); over = arrows.axis ? null : under()[0] ?? null; canvas.style.cursor = knobUnder() || arrows.axis ? "grab" : over ? "pointer" : ""; };
  const up = (e: PointerEvent) => {
    if (round) { if (!round.first) turnIt(e, true); round = null; pressedAt = null; e.stopImmediatePropagation(); return; }
    if (pulled) { pull(e, true); pulled = null; orbit.enabled = true; pressedAt = null; e.stopImmediatePropagation(); return; }
    const from = pressedAt; pressedAt = null; if (!from || from.button !== 0 || e.button !== 0 || held || arrows.axis || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 4) return;
    // With Alt, the next one under it.
    aim(e); if (host.aimed(place())) return; const all = under(); host.choose(all[e.altKey ? (all.indexOf(now?.chosen ?? "") + 1) % all.length : 0] ?? null);
  };
  let rightAt: [number, number] | null = null; const right = (e: MouseEvent) => { e.preventDefault(); const from = rightAt; rightAt = null; if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 4) return; aim(e); const knob = knobUnder(); if (knob?.what === "point") { host.cut(knob.path, knob.index); return; } const all = under(), found = all.find((path) => path === now?.chosen) ?? all[0] ?? null; host.menu(e, found, place(), all.filter((path) => path !== found)); };
  const rightDown = (e: PointerEvent) => { if (e.button === 2) rightAt = [e.clientX, e.clientY]; }, twice = (e: MouseEvent) => { aim(e); const path = now?.chosen; if (path && !arrows.axis && under().includes(path)) host.story(path); }, leave = () => { over = null; }, still = (e: MouseEvent) => { if (e.button === 1) e.preventDefault(); };
  // Before the controls of three, that listen to the same canvas.
  const { parentElement: frame } = canvas; for (const [name, listener] of [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up]] as const) frame!.addEventListener(name, listener as EventListener, true); canvas.addEventListener("pointerdown", rightDown); canvas.addEventListener("contextmenu", right); canvas.addEventListener("dblclick", twice); canvas.addEventListener("pointerleave", leave); canvas.addEventListener("mousedown", still);

  // ── From where it is looked at ──
  const middle = (): { at: Vector3; reach: number } => { const { x, z, feet } = now!.ground, tall = now!.backdrop.flat().reduce((most, { at }) => Math.max(most, at[1] - feet), 0) || 4; return { at: new Vector3((x[0] + x[1]) / 2, feet + Math.min(tall, 10) * 0.3, (z[0] + z[1]) / 2), reach: Math.max(4, Math.hypot(x[1] - x[0], z[1] - z[0]) / 2) }; };
  const WAYS: Readonly<Record<"top" | "front" | "side", Vector3>> = { top: new Vector3(0, 1, 0.0001), front: new Vector3(0, 0, 1), side: new Vector3(1, 0, 0) };
  const shape = () => { const [w, h] = size, aspect = w / h; near.aspect = aspect; near.updateProjectionMatrix(); const half = (flat.top - flat.bottom) / 2 || 10; flat.left = -half * aspect; flat.right = half * aspect; flat.updateProjectionMatrix(); };
  function frameOn(at: Vector3, reach: number): void {
    if (view === "game") return; const aspect = size[0] / size[1], wanted = reach / Math.min(1, aspect);
    if (view === "free") { const way = near.position.clone().sub(orbit.target); if (way.lengthSq() < 0.01) way.set(-0.55, 0.6, 1); near.position.copy(at).addScaledVector(way.normalize(), (wanted / Math.tan(MathUtils.degToRad(FOV / 2))) * 1.05); }
    else { flat.zoom = 1; flat.top = wanted * 1.15; flat.bottom = -flat.top; flat.position.copy(at).addScaledVector(WAYS[view], 60); shape(); } orbit.target.copy(at); orbit.update();
  }
  function look(next: SpaceView, room: string): void {
    looked = true; view = next; const known = eyes.get(`${room} ${next}`), { at, reach } = middle(); eye = next === "free" ? near : flat; orbit.object = eye as PerspectiveCamera; orbit.enabled = next !== "game"; orbit.enableRotate = next === "free"; orbit.mouseButtons = { LEFT: next === "free" ? 0 : 2, MIDDLE: 0, RIGHT: 2 }; (arrows as unknown as { camera: Camera }).camera = eye;
    if (next === "game") return; orbit.target.copy(at);
    if (known) { eye.position.copy(known.position); orbit.target.copy(known.target); if (next !== "free") { flat.zoom = known.zoom; flat.top = eyes.get(`${room} ${next} high`)?.zoom ?? 10; flat.bottom = -flat.top; } shape(); orbit.update(); return; }
    if (next === "free") near.position.copy(at).add(new Vector3(-0.6, 0.55, 1)); frameOn(at, reach * (next === "free" ? 0.8 : 0.85));
  }
  /** From any side, and from the camera of the game, one begins to go round from where one is looking. */
  function free(): void {
    if (view === "free" || !now) return; const ahead = new Vector3(0, 0, -1).applyQuaternion(eye.quaternion), { at } = middle(), target = view === "game" ? at.clone() : orbit.target.clone(), high = eye.isPerspectiveCamera ? 0 : flat.top / flat.zoom;
    if (view === "game") { ray.setFromCamera(new Vector2(0, 0), eye); if (!eye.isPerspectiveCamera) ray.ray.origin.addScaledVector(ray.ray.direction, -200); const floor = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -now.ground.feet), hit); if (floor && floor.z > now.ground.z[0] - 4) target.copy(floor); }
    const far = high ? high / Math.tan(MathUtils.degToRad(FOV / 2)) : Math.max(2, eye.position.distanceTo(target)); remember(); eyes.set(`${now.room} free`, { position: target.clone().addScaledVector(ahead, -far), target, zoom: 1 }); look("free", now.room); host.freed();
  }
  function remember(): void { if (!now || !looked || view === "game") return; eyes.set(`${now.room} ${view}`, { position: eye.position.clone(), target: orbit.target.clone(), zoom: view === "free" ? 1 : flat.zoom }); if (view !== "free") eyes.set(`${now.room} ${view} high`, { position: new Vector3(), target: new Vector3(), zoom: flat.top }); }

  // ── Each picture ──
  /** What the game draws over its whole picture, or stuck to its camera: from any other side it would be in the way. */
  const inTheWay = (scene: Scene): Object3D[] => { const out: Object3D[] = []; scene.traverseVisible((node) => { if (node instanceof Mesh && (!node.frustumCulled || node.renderOrder <= -90) && node.name !== "pointclick-character") out.push(node); else if (now?.unseen.includes("models") && node.name.startsWith("model:")) out.push(node); else if (now?.unseen.includes("lights") && node.type === "Points") out.push(node); }); return out; };
  const onScreen = new Vector3(), project = ([x, y, z]: GameVec3) => { onScreen.set(x, y, z).project(eye); return { x: ((onScreen.x + 1) / 2) * size[0], y: ((1 - onScreen.y) / 2) * size[1], seen: onScreen.z < 1 && Math.abs(onScreen.x) < 1.05 && Math.abs(onScreen.y) < 1.05 }; };
  const back = new Color(BACK);
  function paint(): void {
    request = requestAnimationFrame(paint); const game = host.game(); if (!game || !now || gone) return;
    if (view === "game") { const { camera } = game, same = camera as PerspectiveCamera & OrthographicCamera; eye = same.isPerspectiveCamera ? near : flat; eye.position.copy(camera.position); eye.quaternion.copy(camera.quaternion); if (same.isPerspectiveCamera) { near.fov = same.fov; near.aspect = size[0] / size[1]; near.updateProjectionMatrix(); } else { const half = (same.top - same.bottom) / same.zoom / 2, aspect = (same.right - same.left) / (same.top - same.bottom), fit = Math.max(half, (half * aspect) / (size[0] / size[1])); flat.zoom = 1; flat.top = fit; flat.bottom = -fit; shape(); } eye.updateMatrixWorld(); (arrows as unknown as { camera: Camera }).camera = eye; }
    else { if (near.fov !== FOV) { near.fov = FOV; near.updateProjectionMatrix(); } orbit.update(); }
    for (const { mesh, what } of knobs) { const far = eye.isPerspectiveCamera ? mesh.position.distanceTo(eye.position) * Math.tan(MathUtils.degToRad(near.fov / 2)) : flat.top / flat.zoom; mesh.scale.setScalar((far * (what === "fresh" ? KNOB * 0.7 : KNOB) * 2) / size[1] / 1.6); }
    const hidden = inTheWay(game.scene), background = game.scene.background; for (const node of hidden) node.visible = false; game.scene.background = null;
    try { renderer.setClearColor(back, 1); renderer.clear(); renderer.render(painted, eye); renderer.render(game.scene, eye); renderer.render(marks, eye); } finally { for (const node of hidden) node.visible = true; game.scene.background = background; }
    host.drawn(project, over);
  }

  return {
    /** What there is now. */
    show(next: SpaceScene, from: SpaceView): void { const other = now?.room !== next.room, turns = other || from !== view; if (turns) remember(); now = next; draw(next); if (turns || (from !== "game" && orbit.object !== eye)) look(from, next.room); hold(next.bodies.find(({ path }) => path === next.chosen), next); if (!request) paint(); },
    resize(width: number, height: number): void { size = [Math.max(1, width), Math.max(1, height)]; renderer.setSize(...size, false); shape(); },
    fit(path: string | null): void { if (!now) return; const body = now.bodies.find((one) => one.path === path); if (body) { const { middle: at, reach } = extentOf(body); frameOn(new Vector3(...at), reach * 1.5); } else { const { at, reach } = middle(); frameOn(at, reach * 0.8); } },
    eye: () => (view === "free" ? { position: near.position.toArray() as GameVec3, target: orbit.target.toArray() as GameVec3, fov: FOV } : null),
    dragging: () => held !== null || pulled !== null || round !== null,
    /** For a test: where a place of the world is in the page. */
    where: (at: GameVec3) => { const box = canvas.getBoundingClientRect(), { x, y } = project(at); return [box.left + x, box.top + y] as const; },
    dispose(): void { remember(); gone = true; cancelAnimationFrame(request); arrows.detach(); arrows.dispose(); orbit.dispose(); made.splice(0).forEach((one) => one.dispose()); pictures.forEach((one) => one.dispose()); renderer.dispose(); renderer.forceContextLoss(); for (const [name, listener] of [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up]] as const) frame!.removeEventListener(name, listener as EventListener, true); canvas.removeEventListener("pointerdown", rightDown); canvas.removeEventListener("contextmenu", right); canvas.removeEventListener("dblclick", twice); canvas.removeEventListener("pointerleave", leave); canvas.removeEventListener("mousedown", still); },
  };
}
