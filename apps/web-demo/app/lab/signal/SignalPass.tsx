"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, DepthTexture, FloatType, HalfFloatType, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget, type Light, type SpotLight, type Material, type Object3D, type PerspectiveCamera as Camera } from "three";
import { PICTURE, RECEPTORS } from "../../../lab-content/signal/scene";
import { LEFT, type SignalSettings } from "./settings";
import { COMPOSE, ENLARGE, THINGS, VERTEX } from "./shader";
import { chargeOf, createTrail, MARKS, strengthOf, walkTrail } from "./trail";
import { inPicture, keepInside, seenOf } from "./view";

/** She is painted on her own, and has a light that the room does not see. */
export const HER_LAYER = 1;
const HEIGHT = 2, STAGES = { shadow: 0, memory: 1, vera: 2 } as const;
/** The only lamp with shadows is far outside. Counting depth from near it, hers would begin a metre away from her feet. */
const NEAR = 14;
/** What still comes off her when she stands. */
const AT_REST = 0.12;
/** Seconds that the view stays where it was dragged to, and how much she walks before it goes with her. */
const HOLD = 2.5, EASE = 2.6, QUIET = { x: 0.14, y: 0.1 };

export interface SignalView { /** In screen pixels, for the next frame. */ drag: [number, number]; held: number; centre: [number, number] | null; /** What is measured, for whoever shows it. */ seen: { share: number; rows: number; pixel: number; marks: number; fps: number } }
export const createView = (): SignalView => ({ drag: [0, 0], held: 0, centre: null, seen: { share: 0, rows: 0, pixel: 1, marks: 0, fps: 60 } });

const target = (depth: boolean) => { const made = new WebGLRenderTarget(1, 1, { minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, ...(depth ? { type: HalfFloatType, format: RGBAFormat } : {}) }); if (depth) made.depthTexture = new DepthTexture(1, 1, FloatType); return made; };

function build() {
  const room = target(true), her = target(true), done = target(false), plane = new PlaneGeometry(2, 2), flat = { vertexShader: VERTEX, depthTest: false, depthWrite: false, blending: NoBlending };
  const compose = new ShaderMaterial({ ...flat, fragmentShader: COMPOSE, uniforms: {
    uRoom: { value: room.texture }, uRoomDepth: { value: room.depthTexture }, uHer: { value: her.texture }, uHerDepth: { value: her.depthTexture }, uToClip: { value: new Matrix4() }, uToWorld: { value: new Matrix4() }, uCells: { value: new Vector2() }, uOrigin: { value: new Vector2() },
    uMarks: { value: Array.from({ length: MARKS }, () => new Vector4()) }, uSeen: { value: Array.from({ length: MARKS }, () => new Vector4()) }, uCount: { value: 0 }, uNear: { value: Array.from({ length: THINGS }, () => new Vector4()) }, uFar: { value: Array.from({ length: THINGS }, () => new Vector3()) }, uThings: { value: RECEPTORS.length },
    uBody: { value: new Vector3() }, uUnrest: { value: 0 }, uBack: { value: 0 }, uStage: { value: 0 }, uTime: { value: 0 }, uWidth: { value: 1 }, uChunk: { value: 1 }, uForce: { value: 1 }, uLight: { value: 1 }, uLines: { value: 0 }, uDither: { value: true }, uStill: { value: false },
  } });
  const enlarge = new ShaderMaterial({ ...flat, fragmentShader: ENLARGE, uniforms: { uPicture: { value: done.texture }, uPixel: { value: 1 }, uCells: { value: new Vector2() } } });
  const quad = new Mesh(plane, compose), stage = new Scene(); quad.frustumCulled = false; stage.add(quad);
  return { room, her, done, plane, compose, enlarge, quad, stage, eye: new OrthographicCamera(-1, 1, 1, -1, 0, 1) };
}

/** It takes over the camera of the scene, and the painting: the room and she, small and apart; then both together with what is broken; and that, enlarged. */
export function SignalPass({ settingsRef, viewRef }: { settingsRef: RefObject<SignalSettings>; viewRef: RefObject<SignalView> }) {
  const madeRef = useRef<ReturnType<typeof build> | null>(null);
  useEffect(() => { const made = build(); madeRef.current = made; return () => { madeRef.current = null; for (const each of [made.room, made.her, made.done, made.plane, made.compose, made.enlarge]) each.dispose(); }; }, []);
  const state = useRef({ trail: createTrail(), charges: RECEPTORS.map(() => 0), body: null as Object3D | null, materials: [] as Material[], time: 0, last: null as [number, number] | null, going: 0, back: 1, place: new Vector3(), buffer: new Vector2(), clear: new Color() });

  useFrame(({ gl, scene, size, camera }, delta) => {
    const now = camera as Camera, made = madeRef.current, set = settingsRef.current, look = viewRef.current, own = state.current; if (!made || !now.isPerspectiveCamera || !set || !look) return;
    const body = scene.getObjectByName("character:vera") ?? null;
    if (body !== own.body) { own.body = body; own.materials = []; body?.traverse((node) => { node.layers.enable(HER_LAYER); if (node instanceof Mesh) { node.material = Array.isArray(node.material) ? node.material.map((m: Material) => m.clone()) : node.material.clone(); own.materials.push(...[node.material].flat()); } }); }
    body?.children[0]?.scale.setScalar(set.tall); body?.getWorldPosition(own.place); const { x, z } = own.place, step = Math.min(delta, 0.1);
    // Which way she goes: what comes off her is left on the other side. It takes longer to settle than to begin.
    const [dx, dz] = own.last ? [x - own.last[0], z - own.last[1]] : [0, 0], way = Math.hypot(dx, dz), walks = step > 0 && way / step > 0.3 && way < 3; own.last = [x, z];
    if (walks && Math.abs(dx) > way * 0.25) own.back = -Math.sign(dx); own.going = walks ? Math.min(1, own.going + step / 0.25) : Math.max(AT_REST, own.going - step / 1.4);

    // The view: as much of the picture as makes her the size that was asked for. It moves by whole pixels.
    gl.getDrawingBufferSize(own.buffer); const pixel = Math.max(1, Math.round(own.buffer.y / set.rows)), cells = [Math.ceil(own.buffer.x / pixel), Math.ceil(own.buffer.y / pixel)] as const;
    const seen = seenOf((HEIGHT * set.tall * 100) / set.size, cells[0] / cells[1]), cell = seen[1] / cells[1], unit = seen[1] / Math.max(1, size.height), [hx, hy, near] = inPicture(x, 0, z), aim: [number, number] = [hx, hy - seen[1] * 0.24];
    let centre = look.centre ?? aim;
    if (look.drag[0] || look.drag[1]) { centre = [centre[0] - look.drag[0] * unit, centre[1] - look.drag[1] * unit]; look.drag = [0, 0]; look.held = HOLD; }
    else if ((look.held -= step) <= 0) { const way = (to: number, from: number, quiet: number) => { const far = to - from; return Math.sign(far) * Math.max(0, Math.abs(far) - quiet); }, ease = 1 - Math.exp(-EASE * step); centre = [centre[0] + way(aim[0], centre[0], seen[0] * QUIET.x) * ease, centre[1] + way(aim[1], centre[1], seen[1] * QUIET.y) * ease]; }
    look.centre = centre = keepInside(centre, seen);
    const left = Math.round((centre[0] - seen[0] / 2 + PICTURE.width / 2) / cell), top = Math.round((centre[1] - seen[1] / 2) / cell), whole = PICTURE.horizon * 2 * PICTURE.height;
    now.fov = (Math.atan(whole / 2 / PICTURE.distance) * 360) / Math.PI; now.near = 2; now.far = 90; now.position.set(0, PICTURE.eye, PICTURE.distance); now.rotation.set(0, 0, 0); now.setViewOffset(PICTURE.width / cell, whole / cell, left, top, cells[0], cells[1]); now.updateMatrixWorld();

    // What she leaves behind, and what gives in beside her.
    const stays = LEFT[set.stage], life = set.trail > 0 ? set.life * (stays === 1 ? 1 : stays * 1.5) : 0, u = made.compose.uniforms; own.time += step; walkTrail(own.trail, x, z, delta, life);
    own.trail.marks.forEach((mark, i) => (u.uMarks!.value as Vector4[])[i]!.set(mark.x, mark.z, strengthOf(mark, life), mark.seed)); u.uCount!.value = own.trail.marks.length;
    RECEPTORS.forEach(({ near: [nx, nz, radius], min, max }, i) => { own.charges[i] = chargeOf(own.charges[i]!, Math.hypot(x - nx, z - nz), radius, delta); (u.uNear!.value as Vector4[])[i]!.set(min[0], min[1], min[2], own.charges[i]! * set.contagion * stays); (u.uFar!.value as Vector3[])[i]!.set(max[0], max[1], max[2]); });

    for (const each of [made.room, made.her, made.done]) each.setSize(...cells);
    const shown = { rt: gl.getRenderTarget(), alpha: gl.getClearAlpha(), auto: gl.shadowMap.autoUpdate }; gl.getClearColor(own.clear);
    const visible = (on: boolean) => { for (const each of own.materials) { each.colorWrite = on; each.depthWrite = on; } };
    // Her shadow stays in the room, though she is not painted there.
    gl.setClearColor(0x000000, 0); visible(false); gl.setRenderTarget(made.room); gl.clear(); gl.render(scene, now);
    visible(true); scene.traverse((node) => { if (!(node as Light).isLight) return; node.layers.enable(HER_LAYER); const { shadow, castShadow } = node as SpotLight; if (castShadow && shadow && shadow.camera.near !== NEAR) { shadow.camera.near = NEAR; shadow.bias = -0.00015; shadow.mapSize.set(2048, 2048); shadow.map?.dispose(); shadow.map = null; shadow.camera.updateProjectionMatrix(); } }); now.layers.set(HER_LAYER); gl.shadowMap.autoUpdate = false; gl.setRenderTarget(made.her); gl.clear(); gl.render(scene, now); now.layers.set(0); gl.shadowMap.autoUpdate = shown.auto;

    const tall = (HEIGHT * set.tall * near) / cell;
    (u.uToClip!.value as Matrix4).multiplyMatrices(now.projectionMatrix, now.matrixWorldInverse); (u.uToWorld!.value as Matrix4).copy(u.uToClip!.value as Matrix4).invert(); (u.uCells!.value as Vector2).set(...cells); (u.uOrigin!.value as Vector2).set(left, -top - cells[1]);
    own.trail.marks.forEach((mark, i) => { const [mx, my, big] = inPicture(mark.x, 0, mark.z); (u.uSeen!.value as Vector4[])[i]!.set((mx + PICTURE.width / 2) / cell - left, cells[1] - (my / cell - top), big / cell, own.place.set(mark.x, 0, mark.z).project(now).z * 0.5 + 0.5); });
    (u.uBody!.value as Vector3).set((hx + PICTURE.width / 2) / cell - left, cells[1] - (hy / cell - top), tall);
    u.uBack!.value = own.back * own.going; u.uUnrest!.value = set.body * (stays === 1 ? 1 : stays * 0.8); u.uStage!.value = STAGES[set.stage]; u.uTime!.value = own.time; u.uWidth!.value = set.width; u.uChunk!.value = set.chunk; u.uForce!.value = Math.max(set.trail, 0.0001) * (stays || 1); u.uLight!.value = set.light; u.uLines!.value = set.lines; u.uDither!.value = set.dither; u.uStill!.value = set.still;
    made.quad.material = made.compose; gl.setRenderTarget(made.done); gl.render(made.stage, made.eye);
    made.enlarge.uniforms.uPixel!.value = pixel; (made.enlarge.uniforms.uCells!.value as Vector2).set(...cells); made.quad.material = made.enlarge; gl.setRenderTarget(shown.rt); gl.render(made.stage, made.eye); gl.setClearColor(own.clear, shown.alpha);
    look.seen = { share: (tall / cells[1]) * 100, rows: cells[1], pixel, marks: own.trail.marks.length, fps: look.seen.fps + ((delta > 0 ? 1 / delta : 60) - look.seen.fps) * 0.05 };
  }, 1);
  return null;
}
