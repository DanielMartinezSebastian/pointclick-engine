"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { MathUtils, Vector3, type Group, type PerspectiveCamera as Camera } from "three";
import { useSceneStore, useWorldStateStore } from "@pointclick-engine/engine-core";
import type { CharacterModelProps } from "@pointclick-engine/engine-renderer-r3f";
import { BRIDGE, DOCK, GATE, LEVER, PLATE, RAMP, STAIRS } from "../../../lab-content/stage-3d/scene";

type Vec = [number, number, number];
const FLOOR = "#3a3f55", WOOD = "#8a5f3c", METAL = "#6d7690", AMBER = "#ffb52e";
const HEADING = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 } as const;

function Block({ at, size, color, rotation }: { at: Vec; size: Vec; color: string; rotation?: Vec }) {
  return <mesh position={at} rotation={rotation} castShadow receiveShadow><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.85} /></mesh>;
}

/** A perspective camera that goes with the player without turning. */
export function FollowCamera() {
  const camera = useRef<Camera>(null), look = useRef(new Vector3(0, 1, 0));
  useFrame((_, delta) => {
    const [x, y, z] = useSceneStore.getState().playerPosition, ease = 1 - Math.exp(-4 * delta);
    look.current.lerp(new Vector3(MathUtils.clamp(x, -5, 5), y, MathUtils.clamp(z, -3, 2) - 1), ease);
    camera.current?.position.set(look.current.x * 0.85, look.current.y + 6.2, look.current.z + 11);
    camera.current?.lookAt(look.current);
  });
  return <PerspectiveCamera ref={camera} makeDefault fov={42} position={[0, 7, 12]} />;
}

/** The whole dock: floor, platform, stairs, ramp, gate, lever and plate. */
export function StageSet() {
  const open = useWorldStateStore((s) => s.flags["gate.open"] === true), lit = useWorldStateStore((s) => s.flags["lamp.on"] === true);
  const gate = useRef<Group>(null), lever = useRef<Group>(null);
  useFrame((_, delta) => {
    const ease = 1 - Math.exp(-3 * delta);
    if (gate.current) gate.current.position.y = MathUtils.lerp(gate.current.position.y, open ? -2.4 : 0, ease);
    if (lever.current) lever.current.rotation.x = MathUtils.lerp(lever.current.rotation.x, open ? 0.7 : -0.7, ease);
  });
  const { x0, x1, z0, z1, height } = DOCK, slope = Math.atan2(height, RAMP.x1 - RAMP.x0), rise = height / STAIRS.steps, depth = (STAIRS.z1 - STAIRS.z0) / STAIRS.steps;
  return (
    <>
      <directionalLight position={[-6, 12, 8]} intensity={1.4} color="#ffe2b8" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={12} shadow-camera-bottom={-12} />
      <pointLight position={[PLATE.x, height + 3, PLATE.z]} intensity={lit ? 60 : 0} color={AMBER} distance={12} />
      <Block at={[0, -0.1, 0]} size={[20, 0.2, 12]} color={FLOOR} />
      <Block at={[0, 2.4, -5.6]} size={[20, 5, 0.6]} color="#4a4666" />
      <Block at={[(x0 + x1) / 2, height / 2, (z0 + z1) / 2]} size={[x1 - x0, height, z1 - z0]} color="#565c78" />
      {Array.from({ length: STAIRS.steps }, (_, i) => (
        <Block key={i} at={[(STAIRS.x0 + STAIRS.x1) / 2, ((i + 1) * rise) / 2, STAIRS.z1 - (i + 0.5) * depth]} size={[STAIRS.x1 - STAIRS.x0, (i + 1) * rise, depth]} color="#7a81a0" />
      ))}
      <Block at={[(RAMP.x0 + RAMP.x1) / 2, height / 2 - 0.08, (RAMP.z0 + RAMP.z1) / 2]} size={[Math.hypot(RAMP.x1 - RAMP.x0, height), 0.16, RAMP.z1 - RAMP.z0]} rotation={[0, 0, slope]} color={WOOD} />
      <Block at={[(BRIDGE.x0 + BRIDGE.x1) / 2, height - 0.06, (BRIDGE.z0 + BRIDGE.z1) / 2]} size={[BRIDGE.x1 - BRIDGE.x0, 0.12, BRIDGE.z1 - BRIDGE.z0]} color={WOOD} />
      {[BRIDGE.z0, BRIDGE.z1].flatMap((z) => [-8.2, -5.6, -2.8, 0].map((x) => <Block key={`${x},${z}`} at={[x, height / 2 - 0.06, z]} size={[0.12, height - 0.12, 0.12]} color={METAL} />))}
      <group ref={gate}>{Array.from({ length: 11 }, (_, i) => <Block key={i} at={[GATE.x, 1.1, GATE.z0 + 0.4 + i * 0.92]} size={[0.12, 2.2, 0.12]} color={METAL} />)}
        <Block at={[GATE.x, 2.1, 0]} size={[0.16, 0.16, 10]} color={METAL} /></group>
      <Block at={[LEVER[0], 0.4, LEVER[2]]} size={[0.6, 0.8, 0.5]} color={METAL} />
      <group ref={lever} position={[LEVER[0], 0.8, LEVER[2]]} rotation={[-0.7, 0, 0]}><Block at={[0, 0.4, 0]} size={[0.1, 0.8, 0.1]} color={AMBER} /><mesh position={[0, 0.85, 0]} castShadow><sphereGeometry args={[0.14, 20, 14]} /><meshStandardMaterial color="#d8452f" /></mesh></group>
      <mesh position={[PLATE.x, height + 0.03, PLATE.z]} receiveShadow><boxGeometry args={[PLATE.half * 2, 0.06, PLATE.half * 2]} /><meshStandardMaterial color={lit ? AMBER : METAL} emissive={AMBER} emissiveIntensity={lit ? 0.8 : 0} /></mesh>
      <Block at={[-7.6, 0.6, -3.4]} size={[1.2, 1.2, 1.2]} color={WOOD} />
    </>
  );
}

/** A dummy made of meshes with the contract of `CharacterDefinition.model`: it walks, looks and talks. */
function Figure({ moving, facing, speaking, coat }: CharacterModelProps & { coat: string }) {
  const body = useRef<Group>(null), left = useRef<Group>(null), right = useRef<Group>(null), head = useRef<Group>(null), clock = useRef(0);
  useFrame((_, delta) => {
    if (!body.current || !left.current || !right.current || !head.current) return;
    clock.current += delta;
    const turn = MathUtils.euclideanModulo(HEADING[facing] - body.current.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
    body.current.rotation.y += turn * (1 - Math.exp(-12 * delta));
    const swing = moving ? Math.sin(clock.current * 11) * 0.7 : 0, ease = 1 - Math.exp(-14 * delta);
    left.current.rotation.x = MathUtils.lerp(left.current.rotation.x, swing, ease);
    right.current.rotation.x = MathUtils.lerp(right.current.rotation.x, -swing, ease);
    head.current.rotation.x = speaking ? Math.sin(clock.current * 9) * 0.09 : 0;
  });
  const leg = (ref: React.RefObject<Group | null>, x: number) => <group ref={ref} position={[x, 0.75, 0]}><mesh position={[0, -0.36, 0]} castShadow><capsuleGeometry args={[0.12, 0.5, 6, 12]} /><meshStandardMaterial color="#2c3350" /></mesh></group>;
  return (
    <group ref={body}>
      {leg(left, -0.16)}{leg(right, 0.16)}
      <mesh position={[0, 1.12, 0]} castShadow><capsuleGeometry args={[0.29, 0.45, 8, 18]} /><meshStandardMaterial color={coat} /></mesh>
      <group ref={head} position={[0, 1.78, 0]}>
        <mesh castShadow><sphereGeometry args={[0.26, 24, 18]} /><meshStandardMaterial color="#e8b796" /></mesh>
        <mesh position={[0, 0.1, -0.04]} castShadow><sphereGeometry args={[0.27, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#4a3a35" /></mesh>
        {[-0.09, 0.09].map((x) => <mesh key={x} position={[x, 0.02, 0.24]}><sphereGeometry args={[0.035, 10, 8]} /><meshStandardMaterial color="#20202c" /></mesh>)}
      </group>
    </group>
  );
}

export const Walker = (props: CharacterModelProps) => <Figure {...props} coat="#3f9c92" />;
export const Porter = (props: CharacterModelProps) => <Figure {...props} coat="#b5562f" />;
