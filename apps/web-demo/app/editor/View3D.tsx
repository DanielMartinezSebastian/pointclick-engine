"use client";

import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, Line, OrbitControls, TransformControls, useTexture } from "@react-three/drei";
import {
  BufferGeometry, CameraHelper, Color, DoubleSide, Float32BufferAttribute, type Group, LineBasicMaterial, OrthographicCamera,
  ShapeUtils, SRGBColorSpace, Vector2, type Texture,
} from "three";
import { type GameSceneConfig, type GameVec3, type ScenePlane } from "@pointclick-engine/engine-core";
import { characterHeightAt } from "@pointclick-engine/engine-core/advanced";
import { CAMERA_POSITION, CAMERA_ROTATION } from "@pointclick-engine/engine-renderer-r3f/advanced";
import type { EntityRef } from "../../editor-model/commands";
import { placements, type Placement } from "../../editor-model/placement";
import type { SceneDoc } from "../../editor-model/sceneDoc";
import { backdropQuads, backZ, FEET_Y, frontZ, planeCard, planeOutline, planeZ, VIEW_SIZE, type Vertex } from "../../lab-content/scene-tuner/view3d";
import styles from "./editor.module.css";

const COLORS: Record<string, string> = {
  light: "#ffd27a", particles: "#c9a7ff", npc: "#b58cff", spawn: "#7fd49b", item: "#ffb36b", hotspot: "#6ea8ff",
  transition: "#4fe0ff", wall: "#ff7a8a", interaction: "#9ad0ff",
};

function geometry(vertices: Vertex[], outline?: [number, number][]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(vertices.flatMap((v) => v.position), 3));
  g.setAttribute("uv", new Float32BufferAttribute(vertices.flatMap((v) => v.uv), 2));
  const faces = outline ? ShapeUtils.triangulateShape(outline.map(([x, y]) => new Vector2(x, -y)), []) : [[0, 1, 2], [0, 2, 3]];
  g.setIndex(faces.flat());
  return g;
}
function Backdrop({ background, back }: { background: string; back: number }) {
  const map = useTexture(background, (t) => { (t as Texture).colorSpace = SRGBColorSpace; });
  const quads = useMemo(() => backdropQuads(back), [back]);
  const floor = useMemo(() => geometry(quads.floor), [quads]), wall = useMemo(() => geometry(quads.wall), [quads]);
  return <group>
    <mesh geometry={floor}><meshBasicMaterial map={map} side={DoubleSide} /></mesh>
    <mesh geometry={wall}><meshBasicMaterial map={map} side={DoubleSide} /></mesh>
  </group>;
}
function PlaneCard({ plane, z, background, selected, onSelect }: { plane: ScenePlane; z: number; background: string; selected: boolean; onSelect: (e: ThreeEvent<MouseEvent>) => void }) {
  const map = useTexture(plane.image ?? background, (t) => { (t as Texture).colorSpace = SRGBColorSpace; });
  const vertices = useMemo(() => planeCard(plane, z), [plane, z]);
  const g = useMemo(() => geometry(vertices, planeOutline(plane) as [number, number][]), [vertices, plane]);
  const edge = useMemo(() => [...vertices, vertices[0]!].map((v) => v.position), [vertices]);
  const shadow = plane.castShadow !== undefined && plane.castShadow !== false;
  return <group>
    <mesh geometry={g} onClick={onSelect}><meshBasicMaterial map={map} side={DoubleSide} transparent alphaTest={0.05} /></mesh>
    <Line points={edge} color={selected ? "#6ea8ff" : shadow ? "#ff9a3c" : "#5f6b7d"} lineWidth={selected ? 3 : 1} />
  </group>;
}

const round = (n: number) => Math.round(n * 100) / 100;
/** Flechas X/Y/Z sobre lo seleccionado. Mientras se arrastra manda diez cambios por segundo; al soltar, redondeado. */
function Mover({ placement, onMove, onEnd }: { placement: Placement; onMove: (ref: EntityRef, position: GameVec3) => void; onEnd: () => void }) {
  const [handle, setHandle] = useState<Group | null>(null);
  const last = useRef(0), dragging = useRef(false);
  const emit = (final: boolean) => {
    if (!handle) return;
    const now = performance.now();
    if (!final && now - last.current < 100) return;
    last.current = now;
    onMove(placement.ref, handle.position.toArray().map(round) as GameVec3);
    if (final) onEnd();
  };
  useLayoutEffect(() => { if (handle && !dragging.current) handle.position.set(...placement.position); }, [handle, placement.position]);
  return <>
    <group ref={setHandle} />
    {handle && <TransformControls object={handle} mode="translate" size={1.2}
      onMouseDown={() => { dragging.current = true; }} onObjectChange={() => emit(false)}
      onMouseUp={() => { dragging.current = false; emit(true); }} />}
  </>;
}
function GameCamera() {
  const helper = useMemo(() => {
    const [w, h] = VIEW_SIZE, camera = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 45);
    camera.position.set(...CAMERA_POSITION); camera.rotation.set(...CAMERA_ROTATION); camera.updateMatrixWorld();
    const helper = new CameraHelper(camera), muted = new Color("#5f6b7d");
    helper.setColors(muted, muted, new Color("#15171c"), muted, muted);
    const material = helper.material as LineBasicMaterial; material.transparent = true; material.opacity = 0.35;
    return helper;
  }, []);
  return <primitive object={helper} />;
}

export type CameraPreset = "perspective" | "top" | "front";
/** Lleva la cámara 3D a un punto de vista: perspectiva libre, planta (desde arriba) o alzado (la del juego). */
function PresetCamera({ preset, center }: { preset: CameraPreset; center: GameVec3 }) {
  const { camera, controls } = useThree() as unknown as { camera: { position: { set: (...v: number[]) => void }; up: { set: (...v: number[]) => void }; lookAt: (...v: number[]) => void }; controls: { target: { set: (...v: number[]) => void }; update: () => void } | null };
  useEffect(() => {
    const [cx, cy, cz] = center;
    if (preset === "top") { camera.position.set(cx, 70, cz + 0.01); camera.up.set(0, 0, -1); }
    else if (preset === "front") { camera.position.set(CAMERA_POSITION[0], CAMERA_POSITION[1] + 6, CAMERA_POSITION[2] + 30); camera.up.set(0, 1, 0); }
    else { camera.position.set(cx - 30, 18, cz + 32); camera.up.set(0, 1, 0); }
    controls?.target.set(cx, preset === "front" ? cy + 2 : cy, cz);
    camera.lookAt(cx, cy, cz);
    controls?.update();
  }, [preset, center, camera, controls]);
  return null;
}

class ViewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p className={styles.viewNote}>La vista 3D no se ha podido cargar.</p> : this.props.children; }
}

type Props = {
  doc: SceneDoc;
  scene: GameSceneConfig;
  selected: ReadonlySet<string>;
  active: string | null;
  locked: ReadonlySet<string>;
  onSelect: (ref: EntityRef | null, additive: boolean) => void;
  onMove: (ref: EntityRef, position: GameVec3) => void;
  onEndMove: () => void;
};

/**
 * Vista 3D del editor (21.09): el fondo sobre suelo y pared, los planos como cartones a su profundidad, la zona
 * transitable, la cámara del juego y todo lo colocable. Clic selecciona; lo activo lleva flechas X/Y/Z.
 */
export function View3D(props: Props) {
  // Su propio Suspense, como la vista de juego: una suspensión no debe volver a montar el canvas del editor.
  return <ViewBoundary key={props.doc.id}><Suspense fallback={null}><View {...props} /></Suspense></ViewBoundary>;
}
function View({ doc, scene, selected, active, locked, onSelect, onMove, onEndMove }: Props) {
  const [preset, setPreset] = useState<CameraPreset>("perspective");
  const back = backZ(scene), front = frontZ();
  const center = useMemo<GameVec3>(() => [0, -1, (back + front) / 2], [back, front]);
  const height = (z: number) => (doc.depthScale ? characterHeightAt(doc.depthScale, z) : 2.3);
  const list = placements(doc);
  const mover = list.find((p) => p.key === active && !locked.has(p.key));
  const walk = doc.ground.walkable;
  const loop = (points: [number, number][]) => [...points, points[0]!].map(([x, z]) => [x, FEET_Y + 0.03, z] as GameVec3);
  const pick = (ref: EntityRef) => (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect(ref, e.shiftKey); };
  return (
    <div className={styles.view3d} data-testid="editor-3d" data-preset={preset}>
      <div className={styles.cameraPresets} role="group" aria-label="Punto de vista 3D">
        {(["perspective", "top", "front"] as const).map((p) => (
          <button key={p} type="button" aria-pressed={preset === p} onClick={() => setPreset(p)} data-testid={`camera-${p}`}>
            {{ perspective: "Perspectiva", top: "Planta", front: "Alzado" }[p]}
          </button>
        ))}
      </div>
      <Canvas camera={{ position: [-30, 18, front + 22], fov: 40, near: 0.1, far: 400 }} dpr={[1, 1.5]} onPointerMissed={() => onSelect(null, false)}>
        <color attach="background" args={["#101217"]} />
        <Suspense fallback={null}>
          <Backdrop background={doc.background} back={back} />
          {(scene.planes ?? []).map((plane) => <PlaneCard key={plane.id} plane={plane} z={planeZ(plane, back, front)} background={doc.background}
            selected={selected.has(`plane:${plane.id}`)} onSelect={pick({ kind: "plane", id: plane.id })} />)}
        </Suspense>
        {walk && <Line points={loop(walk.outline)} color={selected.has("ground:ground") ? "#6ea8ff" : "#4fe0ff"} lineWidth={1.5} />}
        {walk?.holes?.map((hole, i) => <Line key={i} points={loop(hole)} color="#ff5c8a" lineWidth={1} />)}
        {list.map((p) => {
          const on = selected.has(p.key), color = COLORS[p.ref.kind] ?? "#d9dce3";
          const [x, y, z] = p.position;
          const body = p.ref.kind === "npc" || p.ref.kind === "spawn";
          return <group key={p.key}>
            {body ? (
              <mesh position={[x, FEET_Y + height(z) / 2, z]} onClick={pick(p.ref)}>
                <capsuleGeometry args={[Math.max(0.25, height(z) * 0.16), Math.max(0.1, height(z) * 0.68), 6, 12]} />
                <meshBasicMaterial color={color} transparent opacity={on ? 0.95 : 0.6} />
              </mesh>
            ) : p.halfSize ? (
              <mesh position={p.position} onClick={pick(p.ref)}>
                <boxGeometry args={p.halfSize.map((v) => Math.max(0.05, v * 2)) as GameVec3} />
                <meshBasicMaterial color={color} wireframe transparent opacity={on ? 0.9 : 0.4} />
              </mesh>
            ) : (
              <mesh position={p.position} onClick={pick(p.ref)}>
                <sphereGeometry args={[on ? 0.45 : 0.3, 16, 12]} />
                <meshBasicMaterial color={color} />
              </mesh>
            )}
            {p.ref.kind === "light" && <Line points={[[x, y, z], [x, FEET_Y, z]]} color={color} lineWidth={1} dashed dashSize={0.3} gapSize={0.2} transparent opacity={0.6} />}
            {(on || p.ref.kind !== "wall") && <Html position={[x, (body ? FEET_Y + height(z) : y) + 0.7, z]} center className={on ? `${styles.label3d} ${styles.label3dOn}` : styles.label3d}>{p.ref.id}</Html>}
          </group>;
        })}
        {mover && <Mover key={mover.key} placement={mover} onMove={onMove} onEnd={onEndMove} />}
        <GameCamera />
        <OrbitControls makeDefault target={[0, 0, (back + front) / 2]} />
        <PresetCamera preset={preset} center={center} />
      </Canvas>
    </div>
  );
}
