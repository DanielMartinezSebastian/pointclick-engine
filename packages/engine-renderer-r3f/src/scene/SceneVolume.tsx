"use client";

import { useMemo, useRef, useState } from "react";
import { PerspectiveCamera } from "@react-three/drei";
import { MathUtils, Vector3, type Object3D, type PerspectiveCamera as Camera } from "three";
import { useInventoryStateStore, usePlacedItemsStateStore, useSceneStore, useWorldStateStore, type GameVec3, type SceneCameraView, type SceneLight } from "@pointclick-engine/engine-core";
import { applyLightProfile, selectActiveLights } from "@pointclick-engine/engine-core/advanced";
import { useFrame } from "../game";
import { QUALITY_LIGHT_COUNT, type LightingQuality } from "../lighting/backgroundLights";
import { getLivingTime } from "./livingClock";

export const DEFAULT_VIEW_FOV = 42;
/** Narrower than this, the picture takes in more from top to bottom: what there is at the sides is not lost on a phone. */
const LEAST_ASPECT = 4 / 3;
export const fovFor = (fov: number, aspect: number): number => (aspect >= LEAST_ASPECT || !(aspect > 0) ? fov : MathUtils.radToDeg(2 * Math.atan((Math.tan(MathUtils.degToRad(fov) / 2) * LEAST_ASPECT) / aspect)));

/** The camera of a scene with volume (`camera.view`): still, or with the player as far as it is let. */
export function SceneViewCamera({ view }: { view: SceneCameraView }) {
  const camera = useRef<Camera>(null), gone = useRef<[number, number]>([0, 0]), seen = useRef(""), target = useMemo(() => new Vector3(), []);
  useFrame(({ size }, delta) => {
    const now = camera.current; if (!now) return;
    const { sceneId, playerPosition: [x, , z], scene: { playerSpawn } } = useSceneStore.getState(), { follow } = view, limit = (n: number, most = 0) => MathUtils.clamp(n, -most, most);
    const wanted = [limit(x - playerSpawn[0], follow?.x), limit(z - playerSpawn[2], follow?.z)] as const, smoothing = follow?.smoothing ?? 0.35, ease = seen.current !== sceneId || smoothing === 0 ? 1 : 1 - Math.exp(-delta / smoothing); seen.current = sceneId;
    gone.current = [MathUtils.lerp(gone.current[0], wanted[0], ease), MathUtils.lerp(gone.current[1], wanted[1], ease)];
    const [dx, dz] = gone.current; now.position.set(view.position[0] + dx, view.position[1], view.position[2] + dz); now.lookAt(target.set(view.target[0] + dx, view.target[1], view.target[2] + dz));
    const fov = fovFor(view.fov ?? DEFAULT_VIEW_FOV, size.width / Math.max(1, size.height)); if (Math.abs(now.fov - fov) > 0.01) { now.fov = fov; now.updateProjectionMatrix(); }
  });
  return <PerspectiveCamera ref={camera} makeDefault near={0.1} far={400} fov={view.fov ?? DEFAULT_VIEW_FOV} position={view.position} />;
}

/** What a light of the scene is worth for three: at its centre, the same; at its radius, nothing. */
const STRENGTH = 2.6;
function Lamp({ light, casts }: { light: SceneLight; casts: boolean }) {
  const lamp = useRef<Object3D & { intensity: number }>(null), [aim, setAim] = useState<Object3D | null>(null), [x, y, z] = light.position, [dx, dy, dz] = light.direction ?? [0, -1, 0] as GameVec3;
  useFrame(() => { if (!lamp.current) return; const now = light.profile ? applyLightProfile(light, getLivingTime()) : light; lamp.current.intensity = now.intensity * STRENGTH; lamp.current.position.set(...now.position); });
  // Without decay, three only dims it with its distance: it is what `evaluateLight` does.
  if (light.kind !== "spot") return <pointLight ref={lamp as never} position={light.position} color={light.color} distance={light.radius} decay={0} castShadow={casts} shadow-bias={-0.004} shadow-normalBias={0.03} />;
  return <><object3D ref={setAim} position={[x + dx, y + dy, z + dz]} />{aim && <spotLight ref={lamp as never} target={aim} position={light.position} color={light.color} distance={light.radius} decay={0} angle={Math.min(Math.PI / 2 - 0.01, (light.angle ?? Math.PI / 3) / 2)} penumbra={light.softness ?? 0.25} castShadow={casts} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} />}</>;
}

/** The light for what has volume: that of the scene (`lighting`) and, if it has none, a plain one from the left. */
export function SceneVolumeLights({ quality }: { quality: LightingQuality }) {
  const scene = useSceneStore((s) => s.scene), sceneId = useSceneStore((s) => s.sceneId), flags = useWorldStateStore((s) => s.flags), visitedSceneIds = useWorldStateStore((s) => s.visitedSceneIds), inventory = useInventoryStateStore((s) => s.slots), placedItems = usePlacedItemsStateStore((s) => s.items);
  const { lighting, ground } = scene, lights = useMemo(() => selectActiveLights(lighting?.lights, { flags, inventory, placedItems, sceneId, visitedSceneIds }).slice(0, QUALITY_LIGHT_COUNT[quality]), [lighting, quality, flags, inventory, placedItems, sceneId, visitedSceneIds]);
  const wide = Math.max(ground.maxX - ground.minX, ground.maxZ - ground.minZ) / 2 + 2, x = (ground.minX + ground.maxX) / 2, z = (ground.minZ + ground.maxZ) / 2, [sun, setSun] = useState<Object3D | null>(null);
  if (lighting) {
    // A shadow of a point light is six pictures: only one, the strongest, has it.
    const first = [...lights].sort((a, b) => Number(b.kind === "spot") - Number(a.kind === "spot") || b.intensity * b.radius - a.intensity * a.radius).find(({ castShadows }) => castShadows !== false);
    return <><ambientLight color={lighting.ambient.color} intensity={lighting.ambient.intensity * 2.2} />{lights.map((light) => <Lamp key={light.id} light={light} casts={light === first && quality !== "low"} />)}</>;
  }
  return <>
    <ambientLight intensity={1.1} color="#8bc2ff" /><object3D ref={setSun} position={[x, ground.y, z]} />
    {sun && <directionalLight target={sun} position={[x - 6, ground.y + 14, z + 8]} intensity={1.7} color="#ffe9cc" castShadow shadow-mapSize={[2048, 2048]} shadow-normalBias={0.04} shadow-camera-left={-wide} shadow-camera-right={wide} shadow-camera-top={wide} shadow-camera-bottom={-wide} shadow-camera-far={60} />}
  </>;
}
