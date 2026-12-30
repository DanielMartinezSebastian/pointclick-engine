"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Mesh, Vector3 } from "three";
import {
  createGameRuntime,
  resetGameState,
  useSpeechStore,
  useSceneStore,
  useWorldStateStore,
  type GameRuntime,
  type GameVec3,
  type NpcFacing,
  type PlayerLight,
} from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { GameViewportView, useGameViewportController, type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { readLightingFrame } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { buildScene, DEFAULTS, initialLights, rigCharacter, rigHeldItem, rigPlayerLight, SCENES, sourceScene, TORCH_FLAG, type RigLight, type SceneId, type Settings } from "./model";

export type Telemetry = {
  position: GameVec3; facing: NpcFacing; frame: string; lights: string[]; occluders: number;
  hand: GameVec3 | null; tip: GameVec3 | null; fill: GameVec3 | null; torch: GameVec3 | null;
  actor: [number, number, number, number] | null; fps: number;
  center: GameVec3 | null;
  motion: { north: number; south: number; east: number; west: number; wrongSide: number; renderWrongSide: number };
};
type Props = { sceneId: SceneId; settings: Settings; lights: RigLight[]; quality: LightingQuality;
  direction: { facing: NpcFacing; revision: number }; reset: number; onTelemetry: (value: Telemetry) => void; onReady: () => void;
  placing: boolean; onPlace: (position: GameVec3) => void; placementHeight: number };

function Meter({ facing, quality, onTelemetry }: { facing: React.RefObject<NpcFacing>; quality: LightingQuality; onTelemetry: Props["onTelemetry"] }) {
  const meter = useRef({ elapsed: 0, frames: 0 });
  const point = useMemo(() => new Vector3(), []);
  const motion = useRef({ north: 0, south: 0, east: 0, west: 0, wrongSide: 0, renderWrongSide: 0 });
  const audit = useRef<{ mesh: Mesh; original: Mesh["onBeforeRender"]; hook: Mesh["onBeforeRender"] } | null>(null);
  useEffect(() => () => {
    const entry = audit.current;
    if (entry && entry.mesh.onBeforeRender === entry.hook) entry.mesh.onBeforeRender = entry.original;
  }, []);
  const last = useRef<GameVec3 | null>(null);
  useFrame(({ scene, camera }, delta) => {
    meter.current.elapsed += delta; meter.current.frames++;
    const state = readLightingFrame(quality);
    const actor = scene.getObjectByName("pointclick-character");
    let bounds: Telemetry["actor"] = null, frame = "", center: GameVec3 | null = null;
    if (actor instanceof Mesh) {
      if (audit.current?.mesh !== actor) {
        const old = audit.current;
        if (old && old.mesh.onBeforeRender === old.hook) old.mesh.onBeforeRender = old.original;
        const original = actor.onBeforeRender;
        const hook: Mesh["onBeforeRender"] = function (this: Mesh, ...args) {
          original.apply(this, args);
          const sample = readLightingFrame(quality), torch = sample.playerLights[0];
          if (torch?.id === "torch" && sample.held?.facing) {
            const gap = torch.position[2] - actor.matrixWorld.elements[14];
            if (sample.held.facing === "north" ? gap >= -0.005 : gap <= 0.005) motion.current.renderWrongSide++;
          }
        };
        actor.onBeforeRender = hook; audit.current = { mesh: actor, original, hook };
      }
      actor.updateWorldMatrix(true, false);
      center = point.setFromMatrixPosition(actor.matrixWorld).toArray();
      const { width = 1, height = 1 } = (actor.geometry as { parameters?: { width?: number; height?: number } }).parameters ?? {};
      const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => point.set(x * width / 2, y * height / 2, 0).applyMatrix4(actor.matrixWorld).project(camera).toArray());
      bounds = [(Math.min(...corners.map((p) => p[0])) + 1) / 2, (1 - Math.max(...corners.map((p) => p[1]))) / 2,
        (Math.max(...corners.map((p) => p[0])) + 1) / 2, (1 - Math.min(...corners.map((p) => p[1]))) / 2];
      frame = ((actor.material as { map?: { image?: { src?: string } } }).map?.image?.src ?? "").split("/").at(-1) ?? "";
    }
    const moving = center && last.current && Math.hypot(center[0] - last.current[0], center[2] - last.current[2]) > 0.00001;
    if (moving && center && state.held?.facing && state.playerLights[0]?.id === "torch") {
      const direction = state.held.facing;
      const gap = state.playerLights[0].position[2] - center[2];
      motion.current[direction]++;
      if (direction === "north" ? gap >= -0.005 : gap <= 0.005) motion.current.wrongSide++;
    }
    last.current = center;
    if (meter.current.elapsed < 0.2) return;
    onTelemetry({ position: [...useSceneStore.getState().playerPosition], facing: state.held?.facing ?? facing.current,
      frame, lights: state.lights.map((light) => light.id), occluders: state.occluders,
      hand: state.held?.hand ?? null, tip: state.held?.tip ?? null,
      fill: state.playerLights.find((light) => light.id.endsWith(":fill"))?.position ?? null,
      torch: state.playerLights[0]?.position ?? null, actor: bounds, center, motion: { ...motion.current },
      fps: Math.round(meter.current.frames / meter.current.elapsed) });
    meter.current = { elapsed: 0, frames: 0 };
  });
  return null;
}

function Viewport({ runtime, light, ...props }: Props & { runtime: GameRuntime; light: React.RefObject<PlayerLight> }) {
  const facing = useRef<NpcFacing>("south"), pulse = useRef({ x: 0, z: 0, until: 0 });
  const controller = useGameViewportController({ runtime, onRuntimeEvent: (event) => {
    if (event.type === "onMove" && event.action !== "idle") facing.current = event.action;
  } });
  const { normals, normalStrength, rim } = props.settings;
  const character = useMemo(() => rigCharacter({ normals, normalStrength, rim }), [normals, normalStrength, rim]);
  useEffect(() => {
    const source = buildScene(props.sceneId, props.settings, props.lights);
    useSceneStore.getState().setScene(source.id, toRuntimeScene(source));
    useSceneStore.getState().requestRespawn();
    facing.current = "south";
    // Settings updates below preserve the player; only scene/reset respawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.sceneId, props.reset]);
  useEffect(() => {
    Object.assign(light.current, rigPlayerLight(props.settings));
    useWorldStateStore.getState().setFlag(TORCH_FLAG, props.settings.torch && props.settings.torchIntensity > 0);
    const scene = buildScene(props.sceneId, props.settings, props.lights);
    useSceneStore.setState((s) => ({ scene: { ...s.scene, lighting: scene.lighting, planes: scene.planes } }));
  }, [props.sceneId, props.settings, props.lights, light]);
  useEffect(() => {
    if (!props.direction.revision) return;
    const [x, z] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[props.direction.facing];
    pulse.current = { x, z, until: Date.now() + 180 };
  }, [props.direction]);
  const getInput = useCallback(() => ({ active: Date.now() < pulse.current.until, x: pulse.current.x, z: pulse.current.z }), []);
  const [charactersReady, setCharactersReady] = useState(false), [loadedScene, setLoadedScene] = useState("");
  const ready = useCallback(() => setCharactersReady(true), []), background = useCallback(() => setLoadedScene(props.sceneId), [props.sceneId]);
  const { onReady } = props;
  useEffect(() => { if (charactersReady && loadedScene === props.sceneId) onReady(); }, [charactersReady, loadedScene, props.sceneId, onReady]);
  return <GameViewportView controller={controller} character={character} layout="container" canPickupItems={false}
    lightingQuality={props.quality} spriteRuntimeProps={{ getMobileInput: getInput, heldItem: rigHeldItem }}
    onSceneReady={ready} onBackgroundReady={background}
    canvasChildren={<><Meter facing={facing} quality={props.quality} onTelemetry={props.onTelemetry} />
      {props.placing && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, sourceScene(props.sceneId).ground.y + 0.23, 0]}
        onPointerDown={(event) => { event.stopPropagation(); props.onPlace([event.point.x, props.placementHeight, event.point.z]); }}>
        <planeGeometry args={[200, 200]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>}
    </>} />;
}

export default function RelightingScene(props: Props) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const light = useRef(rigPlayerLight(DEFAULTS));
  useEffect(() => {
    resetGameState(); useSpeechStore.getState().dismiss();
    useWorldStateStore.getState().setFlag(TORCH_FLAG, true);
    const scene = buildScene("mine", DEFAULTS, initialLights("mine"));
    const created = createGameRuntime({ scenes: SCENES.map(([id]) => buildScene(id, DEFAULTS, initialLights(id))), playerLight: light.current });
    useSceneStore.getState().setScene(scene.id, toRuntimeScene(scene));
    let active = true; queueMicrotask(() => { if (active) setRuntime(created); });
    return () => { active = false; created.dispose(); resetGameState(); };
  }, []);
  return runtime ? <Viewport {...props} runtime={runtime} light={light} /> : null;
}
