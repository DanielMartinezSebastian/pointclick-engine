"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, DepthTexture, FloatType, HalfFloatType, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget, type Light, type SpotLight, type Material, type MeshStandardMaterial, type Object3D, type PerspectiveCamera as Camera } from "three";
import { getSceneState, getSpeechState } from "@pointclick-engine/engine-core";
import { useCameraLookStore } from "@pointclick-engine/engine-core/advanced";
import { LEFT, SIZES, type GlitchSettings } from "./glitch";
import { VERA_HEIGHT as HEIGHT } from "./dimensions";
import { LENS, type SignalRoom } from "./room";
import { COMPOSE, ENLARGE, THINGS, VERTEX } from "./shader";
import { chargeOf, createTrail, MARKS, strengthOf, walkTrail } from "./trail";
import { inPicture, keepInside, nearer, seenOf } from "./view";

/** She is painted on her own, and has a light that the room does not see. */
export const HER_LAYER = 1;
const STAGES = { shadow: 0, memory: 1, vera: 2 } as const;
/** The only lamp with shadows is far outside. Counting depth from near it, hers would begin a metre away from her feet. */
const NEAR = 14;
/** What still comes off her when she stands. */
const AT_REST = 0.12;
/** Seconds that the view stays where it was dragged to, and how much she walks before it goes with her. */
const HOLD = 2.5, /** And how far she goes from something that is being seen whole for the view to come back to her. */ AWAY = 1.1, EASE = 2.6, QUIET = { x: 0.14, y: 0.1 };

/** Something that deserves to be seen whole: so many units across, and so many up, around a point. It holds until she walks away. */
export interface CloseUp { at: readonly [number, number, number]; span: readonly [number, number] }
/** With somebody talking, how much closer; and how long it takes, as it comes and as it goes. */
const TALK = 1.55, TALK_IN = 1.5, TALK_OUT = 2.4;
export interface SignalView { /** In screen pixels, for the next frame. */ drag: [number, number]; held: number; centre: [number, number] | null;
  /** How she is seen right now, in %: it goes little by little to where it is wanted. */ size: number | null; /** Whether it goes closer by itself when she talks. */ director: boolean; close: (CloseUp & { from?: [number, number] }) | null; scene: string; /** What is measured, for whoever shows it. */ seen: { share: number; rows: number; pixel: number; marks: number; fps: number } }
export const createView = (): SignalView => ({ drag: [0, 0], held: 0, centre: null, size: null, director: true, close: null, scene: "", seen: { share: 0, rows: 0, pixel: 1, marks: 0, fps: 60 } });

const target = (depth: boolean) => { const made = new WebGLRenderTarget(1, 1, { minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, ...(depth ? { type: HalfFloatType, format: RGBAFormat } : {}) }); if (depth) made.depthTexture = new DepthTexture(1, 1, FloatType); return made; };

function build() {
  const room = target(true), her = target(true), done = target(false), plane = new PlaneGeometry(2, 2), flat = { vertexShader: VERTEX, depthTest: false, depthWrite: false, blending: NoBlending };
  const compose = new ShaderMaterial({ ...flat, fragmentShader: COMPOSE, uniforms: {
    uRoom: { value: room.texture }, uRoomDepth: { value: room.depthTexture }, uHer: { value: her.texture }, uHerDepth: { value: her.depthTexture }, uToClip: { value: new Matrix4() }, uToWorld: { value: new Matrix4() }, uCells: { value: new Vector2() }, uOrigin: { value: new Vector2() },
    uMarks: { value: Array.from({ length: MARKS }, () => new Vector4()) }, uSeen: { value: Array.from({ length: MARKS }, () => new Vector4()) }, uCount: { value: 0 }, uNear: { value: Array.from({ length: THINGS }, () => new Vector4()) }, uFar: { value: Array.from({ length: THINGS }, () => new Vector3()) }, uThings: { value: 0 }, uSafeFrom: { value: Array.from({ length: THINGS }, () => new Vector3()) }, uSafeTo: { value: Array.from({ length: THINGS }, () => new Vector3()) }, uSafe: { value: 0 },
    uBody: { value: new Vector3() }, uUnrest: { value: 0 }, uBack: { value: 0 }, uStage: { value: 0 }, uTime: { value: 0 }, uWidth: { value: 1 }, uChunk: { value: 1 }, uForce: { value: 1 }, uLight: { value: 1 }, uLines: { value: 0 }, uDither: { value: true }, uStill: { value: false },
  } });
  const enlarge = new ShaderMaterial({ ...flat, fragmentShader: ENLARGE, uniforms: { uPicture: { value: done.texture }, uPixel: { value: 1 }, uCells: { value: new Vector2() } } });
  const quad = new Mesh(plane, compose), stage = new Scene(); quad.frustumCulled = false; stage.add(quad);
  return { room, her, done, plane, compose, enlarge, quad, stage, eye: new OrthographicCamera(-1, 1, 1, -1, 0, 1) };
}

/** It takes over the camera of the scene, and the painting: the room and she, small and apart; then both together with what is broken; and that, enlarged. */
export function SignalPass({ room, settingsRef, viewRef }: { room: SignalRoom; settingsRef: RefObject<GlitchSettings>; viewRef: RefObject<SignalView> }) {
  const madeRef = useRef<ReturnType<typeof build> | null>(null);
  useEffect(() => { const made = build(); madeRef.current = made; return () => { madeRef.current = null; for (const each of [made.room, made.her, made.done, made.plane, made.compose, made.enlarge]) each.dispose(); }; }, []);
  const state = useRef({ trail: createTrail(), charges: [] as number[], talked: 0, look: 0, body: null as Object3D | null, materials: [] as Material[], time: 0, last: null as [number, number] | null, going: 0, back: 1, place: new Vector3(), buffer: new Vector2(), clear: new Color() });

  useFrame(({ gl, scene, size, camera }, delta) => {
    const now = camera as Camera, made = madeRef.current, set = settingsRef.current, look = viewRef.current, own = state.current; if (!made || !now.isPerspectiveCamera || !set || !look) return;
    const { picture } = room, { sceneId, scene: content } = getSceneState();
    if (look.scene !== sceneId) { look.scene = sceneId; look.centre = null; look.close = null; look.size = null; own.trail = createTrail(); own.charges = []; own.last = null; }
    const body = scene.getObjectByName("character:vera") ?? null;
    if (body !== own.body) { own.body = body; own.materials = []; body?.traverse((node) => { node.layers.enable(HER_LAYER); if (node instanceof Mesh) { node.material = Array.isArray(node.material) ? node.material.map((m: Material) => m.clone()) : node.material.clone(); own.materials.push(...[node.material].flat()); } }); for (const each of own.materials as MeshStandardMaterial[]) { const { r, g, b } = each.color; each.transparent = true; each.blending = NoBlending; each.opacity = 0.55 + 0.45 * Math.min(1, r * 0.2126 + g * 0.7152 + b * 0.0722); } }
    body?.children[0]?.scale.setScalar(set.tall); body?.getWorldPosition(own.place); const { x, z } = own.place, step = Math.min(delta, 0.1);
    // Which way she goes: what comes off her is left on the other side. It takes longer to settle than to begin.
    const [dx, dz] = own.last ? [x - own.last[0], z - own.last[1]] : [0, 0], way = Math.hypot(dx, dz), walks = step > 0 && way / step > 0.3 && way < 3; own.last = [x, z];
    if (walks && Math.abs(dx) > way * 0.25) own.back = -Math.sign(dx); own.going = walks ? Math.min(1, own.going + step / 0.25) : Math.max(AT_REST, own.going - step / 1.4);

    // The view: as much of the picture as makes her the size that was asked for. It moves by whole pixels.
    gl.getDrawingBufferSize(own.buffer); const pixel = Math.max(1, Math.round(own.buffer.y / set.rows)), cells = [Math.ceil(own.buffer.x / pixel), Math.ceil(own.buffer.y / pixel)] as const;
    const aspect = cells[0] / cells[1], [hx, hy, near] = inPicture(x, 0, z, picture);
    // How close, and at what. What a script asks for goes first (`act.lookAt`); then something to be seen whole; then whoever talks; and then, what the player has chosen.
    const order = useCameraLookStore.getState().look, asked = order && order.at !== null && order.sceneId === sceneId ? order : null, thing = asked && typeof asked.at === "string" && asked.at !== "player" ? content.hotspots?.find(({ id }) => id === asked.at) : undefined;
    if (look.close) { look.close.from ??= [x, z]; if (Math.hypot(x - look.close.from[0], z - look.close.from[1]) > AWAY) look.close = null; }
    own.talked = look.director && getSpeechState().visible ? 0.8 : Math.max(0, own.talked - step);
    let wanted = set.size, hurry = 0.35, spot: readonly [number, number, number] | null = null;
    if (asked) { wanted = set.size * (asked.zoom ?? 1); if (thing) { const [, , big] = inPicture(...thing.position, picture); wanted = Math.min(wanted, (HEIGHT * set.tall * 100 * aspect) / (thing.halfSize[0] * 2.2 * big)); } hurry = asked.ms / 3000; spot = thing ? thing.position : null; }
    else if (look.close) { const [wide, high] = look.close.span, [, , big] = inPicture(...look.close.at, picture); wanted = (HEIGHT * set.tall * 100) / (Math.max(wide / aspect, high) * big); hurry = 0.45; spot = look.close.at; }
    else if (own.talked > 0) { wanted = Math.max(set.size, Math.min(set.size * TALK, 42)); hurry = TALK_IN / 3; } else if (order && order.at === null && order.sceneId === sceneId && own.look === order.id) hurry = order.ms / 3000; else if (look.size !== null && look.size > set.size * 1.02 && own.talked === 0 && own.look === -1) hurry = TALK_OUT / 3;
    if (own.talked > 0) own.look = -1; else if (order) own.look = order.id;
    wanted = Math.min(SIZES[1] * 1.4, Math.max(SIZES[0], wanted)); look.size = look.size === null || hurry <= 0 ? wanted : nearer(look.size, wanted, 1 - Math.exp(-step / hurry));
    const seen = seenOf((HEIGHT * set.tall * 100) / look.size, aspect, picture), cell = seen[1] / cells[1], unit = seen[1] / Math.max(1, size.height);
    const placed = spot ? inPicture(...spot, picture) : null, aim: [number, number] = placed ? [placed[0], placed[1]] : [hx, hy - seen[1] * 0.24];
    let centre = look.centre ?? aim;
    if (look.drag[0] || look.drag[1]) { centre = [centre[0] - look.drag[0] * unit, centre[1] - look.drag[1] * unit]; look.drag = [0, 0]; look.held = HOLD; }
    else if ((look.held -= step) <= 0) { const way = (to: number, from: number, quiet: number) => { const far = to - from; return Math.sign(far) * Math.max(0, Math.abs(far) - quiet); }, still = placed ? 0 : 1, ease = 1 - Math.exp(-step / (placed ? Math.max(0.05, hurry) : 1 / EASE)); centre = [centre[0] + way(aim[0], centre[0], seen[0] * QUIET.x * still) * ease, centre[1] + way(aim[1], centre[1], seen[1] * QUIET.y * still) * ease]; }
    look.centre = centre = keepInside(centre, seen, picture);
    const left = Math.round((centre[0] - seen[0] / 2 + picture.width / 2) / cell), top = Math.round((centre[1] - seen[1] / 2) / cell), whole = LENS.horizon * 2 * picture.height;
    now.fov = (Math.atan(whole / 2 / LENS.distance) * 360) / Math.PI; now.near = 2; now.far = 90; now.position.set(0, LENS.eye, LENS.distance); now.rotation.set(0, 0, 0); now.setViewOffset(picture.width / cell, whole / cell, left, top, cells[0], cells[1]); now.updateMatrixWorld();

    // What she leaves behind, and what gives in beside her.
    const stays = LEFT[set.stage], life = set.trail > 0 ? set.life * (stays === 1 ? 1 : stays * 1.5) : 0, u = made.compose.uniforms; own.time += step; walkTrail(own.trail, x, z, delta, life);
    own.trail.marks.forEach((mark, i) => (u.uMarks!.value as Vector4[])[i]!.set(mark.x, mark.z, strengthOf(mark, life), mark.seed)); u.uCount!.value = own.trail.marks.length;
    room.receptors.forEach(({ near: [nx, nz, radius], min, max }, i) => { own.charges[i] = chargeOf(own.charges[i] ?? 0, Math.hypot(x - nx, z - nz), radius, delta); (u.uNear!.value as Vector4[])[i]!.set(min[0], min[1], min[2], own.charges[i]! * set.contagion * stays); (u.uFar!.value as Vector3[])[i]!.set(max[0], max[1], max[2]); });

    u.uThings!.value = room.receptors.length; u.uSafe!.value = room.safe?.length ?? 0; room.safe?.forEach(({ min, max }, i) => { (u.uSafeFrom!.value as Vector3[])[i]!.set(min[0], min[1], min[2]); (u.uSafeTo!.value as Vector3[])[i]!.set(max[0], max[1], max[2]); });

    for (const each of [made.room, made.her, made.done]) each.setSize(...cells);
    const shown = { rt: gl.getRenderTarget(), alpha: gl.getClearAlpha(), auto: gl.shadowMap.autoUpdate }; gl.getClearColor(own.clear);
    const visible = (on: boolean) => { for (const each of own.materials) { each.colorWrite = on; each.depthWrite = on; } };
    scene.traverse((node) => { if (!(node as Light).isLight) return; node.layers.enable(HER_LAYER); const { shadow, castShadow } = node as SpotLight; if (castShadow && shadow && shadow.camera.near !== NEAR) { shadow.camera.near = NEAR; shadow.bias = -0.00015; shadow.mapSize.set(2048, 2048); shadow.map?.dispose(); shadow.map = null; shadow.camera.updateProjectionMatrix(); } });
    // Her shadow stays in the room, though she is not painted there.
    gl.setClearColor(0x000000, 0); visible(false); gl.setRenderTarget(made.room); gl.clear(); gl.render(scene, now);
    visible(true); now.layers.set(HER_LAYER); gl.shadowMap.autoUpdate = false; gl.setRenderTarget(made.her); gl.clear(); gl.render(scene, now); now.layers.set(0); gl.shadowMap.autoUpdate = shown.auto;

    const tall = (HEIGHT * set.tall * near) / cell;
    (u.uToClip!.value as Matrix4).multiplyMatrices(now.projectionMatrix, now.matrixWorldInverse); (u.uToWorld!.value as Matrix4).copy(u.uToClip!.value as Matrix4).invert(); (u.uCells!.value as Vector2).set(...cells); (u.uOrigin!.value as Vector2).set(left, -top - cells[1]);
    own.trail.marks.forEach((mark, i) => { const [mx, my, big] = inPicture(mark.x, 0, mark.z, picture); (u.uSeen!.value as Vector4[])[i]!.set((mx + picture.width / 2) / cell - left, cells[1] - (my / cell - top), (big * HEIGHT * set.tall) / 2 / cell, own.place.set(mark.x, 0, mark.z).project(now).z * 0.5 + 0.5); });
    (u.uBody!.value as Vector3).set((hx + picture.width / 2) / cell - left, cells[1] - (hy / cell - top), tall);
    u.uBack!.value = own.back * own.going; u.uUnrest!.value = set.body * (stays === 1 ? 1 : stays * 0.8); u.uStage!.value = STAGES[set.stage]; u.uTime!.value = own.time; u.uWidth!.value = set.width; u.uChunk!.value = set.chunk; u.uForce!.value = Math.max(set.trail, 0.0001) * (stays || 1); u.uLight!.value = set.light; u.uLines!.value = set.lines; u.uDither!.value = set.dither; u.uStill!.value = set.still;
    made.quad.material = made.compose; gl.setRenderTarget(made.done); gl.render(made.stage, made.eye);
    made.enlarge.uniforms.uPixel!.value = pixel; (made.enlarge.uniforms.uCells!.value as Vector2).set(...cells); made.quad.material = made.enlarge; gl.setRenderTarget(shown.rt); gl.render(made.stage, made.eye); gl.setClearColor(own.clear, shown.alpha);
    look.seen = { share: (tall / cells[1]) * 100, rows: cells[1], pixel, marks: own.trail.marks.length, fps: look.seen.fps + ((delta > 0 ? 1 / delta : 60) - look.seen.fps) * 0.05 };
  }, 1);
  return null;
}
