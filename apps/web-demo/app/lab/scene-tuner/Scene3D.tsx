"use client";

import { Component, Suspense, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Html, Line, OrbitControls, TransformControls, useTexture } from "@react-three/drei";
import { BufferGeometry, CameraHelper, Color, ConeGeometry, LineBasicMaterial, DoubleSide, Float32BufferAttribute, type Group, OrthographicCamera, Quaternion, ShapeUtils, SRGBColorSpace, Vector2, Vector3, type Texture } from "three";
import { type GameSceneConfig, type GameVec3, type SceneLight, type ScenePlane } from "@pointclick-engine/engine-core";
import { characterHeightAt } from "@pointclick-engine/engine-core/advanced";
import { CAMERA_POSITION, CAMERA_ROTATION } from "@pointclick-engine/engine-renderer-r3f/advanced";
import type { Draft, Pixel } from "../../../lab-content/scene-tuner/model";
import { backdropQuads, backZ, FEET_Y, frontZ, planeCard, planeOutline, planeZ, VIEW_SIZE, type Vertex } from "../../../lab-content/scene-tuner/view3d";
import styles from "./scene-tuner.module.css";

/** `focus`: what has the arrows, the selected light or the selected particle emitter. */
type Props = { source: GameSceneConfig; draft: Draft; selected: string; pose: { x: number; z: number; offset: Pixel }; onSelect: (id: string) => void;
  onMove: (id: string, position: GameVec3) => void; selectedEmitter: string; focus: "light" | "emitter";
  onSelectEmitter: (id: string) => void; onMoveEmitter: (id: string, position: GameVec3) => void };

/** A mesh from vertices with UV; `outline` is triangulated (concave masks included). */
function geometry(vertices: Vertex[], outline?: [number, number][]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(vertices.flatMap((v) => v.position), 3));
  g.setAttribute("uv", new Float32BufferAttribute(vertices.flatMap((v) => v.uv), 2));
  const faces = outline ? ShapeUtils.triangulateShape(outline.map(([x, y]) => new Vector2(x, -y)), []) : [[0, 1, 2], [0, 2, 3]];
  g.setIndex(faces.flat());
  return g;
}
function Backdrop({ source, back }: { source: GameSceneConfig; back: number }) {
  const map = useTexture(source.background, (t) => { (t as Texture).colorSpace = SRGBColorSpace; });
  const quads = useMemo(() => backdropQuads(back), [back]);
  const floor = useMemo(() => geometry(quads.floor), [quads]), wall = useMemo(() => geometry(quads.wall), [quads]);
  return <group>
    <mesh geometry={floor}><meshBasicMaterial map={map} side={DoubleSide} /></mesh>
    <mesh geometry={wall}><meshBasicMaterial map={map} side={DoubleSide} /></mesh>
  </group>;
}
function PlaneCard({ plane, z, background, hovered, onHover }: { plane: ScenePlane; z: number; background: string; hovered: boolean; onHover: (id: string | null) => void }) {
  const map = useTexture(plane.image ?? background, (t) => { (t as Texture).colorSpace = SRGBColorSpace; });
  const vertices = useMemo(() => planeCard(plane, z), [plane, z]);
  const g = useMemo(() => geometry(vertices, planeOutline(plane) as [number, number][]), [vertices, plane]);
  const edge = useMemo(() => [...vertices, vertices[0]].map((v) => v.position), [vertices]);
  const shadow = plane.castShadow !== undefined && plane.castShadow !== false;
  const top = vertices.reduce((a, v) => (v.position[1] > a[1] ? v.position : a), vertices[0].position);
  return <group>
    <mesh geometry={g} onPointerOver={(e) => { e.stopPropagation(); onHover(plane.id); }} onPointerOut={() => onHover(null)}>
      <meshBasicMaterial map={map} side={DoubleSide} transparent alphaTest={.05} opacity={plane.when ? .55 : 1} />
    </mesh>
    <Line points={edge} color={shadow ? "#ff9a3c" : "#7fd6c0"} lineWidth={hovered ? 2.5 : 1} />
    {hovered && <Html position={top} center className={styles.label3d}>{plane.id}{shadow ? " · sombra" : ""}{plane.when ? " · condicional" : ""}</Html>}
  </group>;
}
function LightMarker({ light, selected, onSelect }: { light: SceneLight; selected: boolean; onSelect: (id: string) => void }) {
  const [x, y, z] = light.position;
  const cone = useMemo(() => {
    if (light.kind !== "spot") return null;
    const length = Math.min(light.radius, 12), g = new ConeGeometry(length * Math.tan((light.angle ?? Math.PI / 3) / 2), length, 20, 1, true);
    g.translate(0, -length / 2, 0); // Vertex on the light, opening towards -Y before it is turned.
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), new Vector3(...(light.direction ?? [0, -1, 0])).normalize());
    return { g, turn };
  }, [light]);
  const pick = (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect(light.id); };
  return <group>
    <mesh position={light.position} onClick={pick}><sphereGeometry args={[selected ? .45 : .3, 16, 12]} /><meshBasicMaterial color={light.color} /></mesh>
    {selected && <mesh position={light.position}><sphereGeometry args={[light.radius, 24, 16]} /><meshBasicMaterial color={light.color} wireframe transparent opacity={.12} /></mesh>}
    {cone && <mesh geometry={cone.g} position={light.position} quaternion={cone.turn}><meshBasicMaterial color={light.color} wireframe transparent opacity={selected ? .5 : .2} /></mesh>}
    {light.kind === "area" && <mesh position={light.position}><planeGeometry args={light.size ?? [3, 2]} /><meshBasicMaterial color={light.color} wireframe transparent opacity={.6} side={DoubleSide} /></mesh>}
    <Line points={[[x, y, z], [x, FEET_Y, z]]} color={light.color} lineWidth={1} dashed dashSize={.3} gapSize={.2} transparent opacity={.7} />
    <Html position={[x, y + (selected ? 2.4 : .7), z]} center className={selected ? `${styles.label3d} ${styles.selected3d}` : styles.label3d}>{light.id}</Html>
  </group>;
}
function Figure({ at, label, height, color }: { at: [number, number]; label: string; height: number; color: string }) {
  const radius = Math.max(.25, height * .16);
  return <group position={[at[0], FEET_Y + height / 2, at[1]]}>
    <mesh><capsuleGeometry args={[radius, Math.max(.1, height - radius * 2), 6, 12]} /><meshBasicMaterial color={color} transparent opacity={.85} /></mesh>
    <Html position={[0, height / 2 + .5, 0]} center className={styles.label3d}>{label}</Html>
  </group>;
}
const round = (n: number) => Math.round(n * 100) / 100;
/**
 * X/Y/Z arrows on the selected light or emitter. While dragging, the draft is updated some ten times per second (the view of the game follows it); on
 * letting go, with the rounded position.
 */
function Mover({ id, position: at, onMove, host }: { id: string; position: GameVec3; onMove: Props["onMove"]; host: HTMLDivElement | null }) {
  const [handle, setHandle] = useState<Group | null>(null);
  const last = useRef(0), dragging = useRef(false);
  const emit = (final: boolean) => {
    if (!handle) return;
    const now = performance.now();
    if (!final && now - last.current < 100) return;
    last.current = now;
    const position = handle.position.toArray() as GameVec3;
    onMove(id, final ? position.map(round) as GameVec3 : position);
  };
  // Without a position prop: while dragging, the arrow rules; otherwise, the draft.
  useLayoutEffect(() => { if (handle && !dragging.current) handle.position.set(...at); }, [handle, at]);
  // Telemetry for the smoke test: where the selected light falls on the canvas.
  useFrame(({ camera, size }) => {
    if (!handle || !host) return;
    const p = handle.position.clone().project(camera);
    host.setAttribute("data-selected-screen", `${Math.round((p.x + 1) / 2 * size.width)},${Math.round((1 - p.y) / 2 * size.height)}`);
  });
  return <>
    <group ref={setHandle} />
    {handle && <TransformControls object={handle} mode="translate" size={1.4}
      onMouseDown={() => { dragging.current = true; }} onObjectChange={() => emit(false)}
      onMouseUp={() => { dragging.current = false; emit(true); }} />}
  </>;
}
function GameCamera({ offset }: { offset: Pixel }) {
  const helper = useMemo(() => {
    const [w, h] = VIEW_SIZE, camera = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, .1, 45);
    camera.position.set(...CAMERA_POSITION); camera.rotation.set(...CAMERA_ROTATION); camera.updateMatrixWorld();
    const helper = new CameraHelper(camera), muted = new Color("#6f8f84");
    helper.setColors(muted, muted, new Color("#13241d"), muted, muted);
    const material = helper.material as LineBasicMaterial; material.transparent = true; material.opacity = .35;
    return helper;
  }, []);
  return <group position={[offset[0], 0, 0]}><primitive object={helper} /></group>;
}

/** A failure of the 3D view (an image that does not load, for example) must not bring the editor down. */
class ViewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p className={styles.note}>La vista 3D no se ha podido cargar.</p> : this.props.children; }
}
export default function Scene3D(props: Props) {
  return <ViewBoundary key={props.source.id}><View {...props} /></ViewBoundary>;
}
function View({ source, draft, selected, pose, onSelect, onMove, selectedEmitter, focus, onSelectEmitter, onMoveEmitter }: Props) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const back = backZ(source), front = frontZ();
  const height = (z: number) => (draft.depthScale ? characterHeightAt(draft.depthScale, z) : 2.3);
  const walk = source.ground?.walkable;
  const planes = draft.planes ?? [], lights = draft.lighting.lights ?? [], selectedLight = lights.find((l) => l.id === selected),
    selectedEmitterData = (draft.lighting.particles ?? []).find((e) => e.id === selectedEmitter), emitters = draft.lighting.particles ?? [];
  const loop = (points: [number, number][]) => [...points, points[0]].map(([x, z]) => [x, FEET_Y + .03, z] as GameVec3);
  return <div ref={setHost} className={styles.stage3d} data-testid="tuner-3d" data-lights={lights.length} data-planes={planes.length}>
    <Canvas camera={{ position: [-30, 18, front + 22], fov: 40, near: .1, far: 400 }} dpr={[1, 1.5]} onPointerMissed={() => setHovered(null)}>
      <color attach="background" args={["#13241d"]} />
      <Suspense fallback={null}>
        <Backdrop source={source} back={back} />
        {planes.map((plane) => <PlaneCard key={plane.id} plane={plane} z={planeZ(plane, back, front)} background={source.background}
          hovered={hovered === plane.id} onHover={setHovered} />)}
      </Suspense>
      {walk && <Line points={loop(walk.outline)} color="#4fe0ff" lineWidth={1.5} />}
      {walk?.holes?.map((hole, i) => <Line key={i} points={loop(hole)} color="#ff5c8a" lineWidth={1} />)}
      {lights.map((light) => <LightMarker key={light.id} light={light} selected={light.id === selected} onSelect={onSelect} />)}
      {focus === "light" && selectedLight && <Mover key={`light:${selectedLight.id}`} id={selectedLight.id} position={selectedLight.position} onMove={onMove} host={host} />}
      {emitters.map((e) => { const active = e.id === selectedEmitter; return <group key={e.id}>
        <mesh position={e.position} onClick={(event) => { event.stopPropagation(); onSelectEmitter(e.id); }}>
          <boxGeometry args={e.spread} /><meshBasicMaterial color={active ? "#ecc88a" : e.color} wireframe transparent opacity={active ? .8 : .35} />
        </mesh>
        <Html position={[e.position[0], e.position[1] + e.spread[1] / 2 + .5, e.position[2]]} center className={active ? `${styles.label3d} ${styles.selected3d}` : styles.label3d}>{e.id}</Html>
      </group>; })}
      {focus === "emitter" && selectedEmitterData && <Mover key={`emitter:${selectedEmitterData.id}`} id={selectedEmitterData.id} position={selectedEmitterData.position} onMove={onMoveEmitter} host={host} />}
      <Figure at={[pose.x, pose.z]} label="David" height={height(pose.z)} color="#ecc88a" />
      {source.npcs?.map((npc) => <Figure key={npc.id} at={[npc.position[0], npc.position[2]]} label={npc.id} height={height(npc.position[2])} color="#b58cff" />)}
      <GameCamera offset={pose.offset} />
      <OrbitControls makeDefault target={[0, 0, (back + front) / 2]} />
    </Canvas>
  </div>;
}
