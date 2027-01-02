"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, CanvasTexture, DoubleSide, NearestFilter, RepeatWrapping, type DirectionalLight, type Group, type Object3D } from "three";
import { HER_LAYER } from "./SignalPass";
import { SERVICE_DOOR_HEIGHT } from "./dimensions";

export type Vec = [number, number, number];

/** A picture drawn here: no files. */
export function usePainting(width: number, tall: number, paint: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const texture = useMemo(() => { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = tall; paint(canvas.getContext("2d")!); const made = new CanvasTexture(canvas); made.magFilter = NearestFilter; if (repeat) { made.wrapS = made.wrapT = RepeatWrapping; made.repeat.set(...repeat); } return made; }, []); // eslint-disable-line react-hooks/exhaustive-deps -- each one is painted once
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
/** The same disorder each time. */
export const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export function Block({ at, size, color = "#3c3c3c", rotation }: { at: Vec; size: Vec; color?: string; rotation?: Vec }) { return <mesh position={at} rotation={rotation} castShadow receiveShadow><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.9} /></mesh>; }
export function Shine({ at, size, color = "#ffffff" }: { at: Vec; size: Vec; color?: string }) { return <mesh position={at}><boxGeometry args={size} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>; }
/** The dust that a lamp lights. */
export function Glow({ at, tall, wide, strength }: { at: Vec; tall: number; wide: number; strength: number }) {
  const fade = usePainting(4, 64, (c) => { const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, "#fff"); g.addColorStop(1, "#000"); c.fillStyle = g; c.fillRect(0, 0, 4, 64); });
  return <mesh position={[at[0], at[1] - tall / 2, at[2]]}><cylinderGeometry args={[0.35, wide, tall, 20, 1, true]} /><meshBasicMaterial map={fade} color="#ffffff" transparent opacity={strength} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} /></mesh>;
}
export function Lamp({ at, on = true }: { at: Vec; on?: boolean }) { const [x, y, z] = at; return <><Block at={[x, y + 0.9, z - 0.6]} size={[0.12, 0.12, 1.3]} /><mesh position={[x, y + 0.35, z]}><coneGeometry args={[0.85, 0.8, 16, 1, true]} /><meshStandardMaterial color="#222222" side={DoubleSide} /></mesh>{on && <><Shine at={[x, y, z]} size={[0.9, 0.12, 0.9]} /><Glow at={[x, y, z]} tall={4.4} wide={2.4} strength={0.1} /></>}</>; }
/** Where the long lamps hang from: that of the lobby. */
const ROOF = 17;
export function Tube({ at, long }: { at: Vec; long: number }) { const [x, y, z] = at; return <><Block at={[x, y + 0.25, z]} size={[long + 0.5, 0.3, 0.7]} color="#555555" /><Shine at={[x + long * 0.2, y, z]} size={[long * 0.55, 0.14, 0.3]} /><Block at={[x - long / 2, (y + ROOF) / 2, z]} size={[0.06, ROOF - y, 0.06]} /><Block at={[x + long / 2, (y + ROOF) / 2, z]} size={[0.06, ROOF - y, 0.06]} /><Glow at={[x + long * 0.2, y, z]} tall={2.6} wide={long * 0.42} strength={0.05} /></>; }


/** Letters on a plate. They are read when one goes closer. */
export function Sign({ at, size, lines, dark = false, rotation }: { at: Vec; size: [number, number]; lines: readonly string[]; dark?: boolean; rotation?: Vec }) {
  const plate = usePainting(Math.round(size[0] * 64), Math.round(size[1] * 64), (c) => { const { width, height } = c.canvas; c.fillStyle = dark ? "#0a0a0a" : "#e6e6e6"; c.fillRect(0, 0, width, height); c.fillStyle = dark ? "#f2f2f2" : "#0a0a0a"; c.textAlign = "center"; c.textBaseline = "middle"; const tall = Math.min((height / lines.length) * 0.78, (width / Math.max(...lines.map((line) => line.length))) * 1.5); c.font = `700 ${tall}px ui-monospace, Consolas, monospace`; lines.forEach((line, i) => c.fillText(line, width / 2, ((i + 0.55) * height) / lines.length)); });
  return <mesh position={at} rotation={rotation}><planeGeometry args={size} /><meshBasicMaterial map={plate} toneMapped={false} /></mesh>;
}

const MARKS: Record<"chair" | "eye" | "door", (c: CanvasRenderingContext2D) => void> = {
  chair: (c) => { c.fillRect(9, 4, 12, 12); c.fillRect(8, 17, 16, 4); c.fillRect(8, 21, 2, 8); c.fillRect(22, 21, 2, 8); c.fillRect(12, 21, 2, 6); c.fillRect(18, 21, 2, 6); },
  eye: (c) => { c.lineWidth = 2.5; c.beginPath(); c.moveTo(2, 16); c.quadraticCurveTo(16, 1, 30, 16); c.quadraticCurveTo(16, 31, 2, 16); c.stroke(); c.beginPath(); c.arc(16, 16, 5.5, 0, 7); c.fill(); },
  door: (c) => { c.lineWidth = 2; c.strokeRect(7, 3, 18, 27); c.beginPath(); c.moveTo(7, 3); c.lineTo(18, 7); c.lineTo(18, 31); c.lineTo(7, 30); c.fill(); },
};
export type MarkName = keyof typeof MARKS;
/** The drawings of the sequence, black on light. An arrow goes from each one to the next. */
export function Marks({ marks, at, size, rotation, light = "#f2f2f2" }: { marks: readonly MarkName[]; at: Vec; size: [number, number]; rotation?: Vec; light?: string }) {
  const draw = (c: CanvasRenderingContext2D) => { c.fillStyle = light; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.fillStyle = c.strokeStyle = "#080808"; marks.forEach((mark, i) => { c.save(); c.translate(i * 48, 0); MARKS[mark](c); if (i < marks.length - 1) { c.fillRect(34, 15, 9, 2); c.fillRect(40, 12, 2, 8); c.fillRect(42, 14, 2, 4); } c.restore(); }); };
  const strip = usePainting(marks.length * 48 - 16, 32, draw);
  return <mesh position={at} rotation={rotation}><planeGeometry args={size} /><meshBasicMaterial map={strip} toneMapped={false} /></mesh>;
}
/** A reel of tape, facing the room. It turns while `speed` is not 0. */
export function Reel({ at, radius = 0.95, speed = 0, full = true }: { at: Vec; radius?: number; speed?: number; /** Without it, only what it goes on. */ full?: boolean }) {
  const turning = useRef<Group>(null); useFrame((_, delta) => { if (turning.current) turning.current.rotation.z -= delta * speed; });
  return <group ref={turning} position={at}>{full && <><mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[radius, radius, 0.12, 24]} /><meshStandardMaterial color="#d8d8d8" roughness={0.7} /></mesh>{[0, 1, 2].map((i) => <mesh key={i} position={[Math.cos(i * 2.094) * radius * 0.56, Math.sin(i * 2.094) * radius * 0.56, 0.07]}><circleGeometry args={[radius * 0.26, 12]} /><meshBasicMaterial color="#050505" /></mesh>)}</>}
    <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.16, 0.16, 0.2, 10]} /><meshStandardMaterial color="#999999" /></mesh><Block at={[0, 0, 0.2]} size={[0.5, 0.08, 0.05]} color="#f0f0f0" /></group>;
}
/** An old television. `paint`, what is on it; without it, it is off. */
export function Screen({ at, size, rotation, paint, name }: { at: Vec; size: [number, number]; rotation?: Vec; paint?: (c: CanvasRenderingContext2D) => void; name: string }) {
  return <group position={at} rotation={rotation}><Block at={[0, 0, -0.5]} size={[size[0] * 1.25, size[1] * 1.28, 1]} color="#4a4a4a" />{paint ? <Glass key={name} size={size} paint={paint} /> : <mesh position={[0, 0, 0.02]}><planeGeometry args={size} /><meshStandardMaterial color="#1a1a1a" roughness={0.25} /></mesh>}</group>;
}
function Glass({ size, paint }: { size: [number, number]; paint: (c: CanvasRenderingContext2D) => void }) { const picture = usePainting(64, 48, paint); return <mesh position={[0, 0, 0.02]}><planeGeometry args={size} /><meshBasicMaterial map={picture} toneMapped={false} /></mesh>; }
export const noise = (seed: number, amount = 12) => (c: CanvasRenderingContext2D) => { const d = dice(seed); c.fillStyle = "#6c6c6c"; c.fillRect(0, 0, 64, 48); for (let y = 0; y < 48; y += 3) { c.fillStyle = y % 2 ? "#8c8c8c" : "#565656"; c.fillRect(0, y, 64, 1); } for (let i = 0; i < amount; i++) { c.fillStyle = d() > 0.5 ? "#dcdcdc" : "#141414"; c.fillRect(d() * 44 - 6, d() * 46, 12 + d() * 34, 1 + d() * 5); } };

/** Hardly any light of her own: enough for her shape not to be lost when every lamp is behind her. */
export function HerLight() {
  const [aim, setAim] = useState<Object3D | null>(null), fill = useRef<DirectionalLight>(null);
  useEffect(() => { fill.current?.layers.set(HER_LAYER); }, [aim]);
  return <><object3D ref={setAim} position={[0, 0, -6]} />{aim && <directionalLight ref={fill} target={aim} position={[7, 9, 12]} intensity={0.22} />}</>;
}
/** A room of four walls: floor, ceiling and plaster. */
export function Shell({ half, back, front, height, children }: { half: number; back: number; front: number; height: number; children?: ReactNode }) {
  const tiles = usePainting(128, 128, (c) => { const d = dice(3); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 118 + Math.floor(d() * 22); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x * 32, y * 32, 32, 32); } c.fillStyle = "#1a1a1a"; for (let i = 0; i < 4; i++) { c.fillRect(i * 32, 0, 1, 128); c.fillRect(0, i * 32, 128, 2); } }, [5, 5]);
  const plaster = usePainting(128, 128, (c) => { c.fillStyle = "#4c4c4c"; c.fillRect(0, 0, 128, 128); const d = dice(5); for (let i = 0; i < 150; i++) { const v = 34 + Math.floor(d() * 66); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(d() * 128, d() * 128, 2 + d() * 5, 6 + d() * 26); } }, [4, 2]);
  const long = front - back, middle = (front + back) / 2, wall = <meshStandardMaterial map={plaster} roughness={0.95} side={DoubleSide} />;
  return <>
    <HerLight />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, middle]} receiveShadow><planeGeometry args={[half * 2, long]} /><meshStandardMaterial map={tiles} roughness={0.36} metalness={0.05} /></mesh>
    <mesh position={[0, height / 2, back]} receiveShadow><planeGeometry args={[half * 2, height]} />{wall}</mesh>
    {[-half, half].map((x) => <mesh key={x} position={[x, height / 2, middle]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[long, height]} />{wall}</mesh>)}
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, height, middle]}><planeGeometry args={[half * 2, long]} /><meshStandardMaterial color="#141414" /></mesh><WallServices half={half} back={back} front={front} />{children}
  </>;
}
/** A door on the back wall, its frame and its plate. `lit`, one can go through. */
export function Door({ x, back, name, lit }: { x: number; back: number; name: string; lit: boolean }) {
  const h = SERVICE_DOOR_HEIGHT;
  return <group name={`service-door:${name}`}>
    <Block at={[x, h / 2, back + 0.1]} size={[2.8, h, 0.2]} color="#1c1c1c" />
    {[-1.5, 1.5].map((side) => <Block key={side} at={[x + side, (h + 0.2) / 2, back + 0.2]} size={[0.22, h + 0.2, 0.4]} color="#b4b4b4" />)}
    <Block at={[x, h + 0.2, back + 0.2]} size={[3.2, 0.24, 0.4]} color="#b4b4b4" />
    <Block at={[x, 0.33, back + 0.23]} size={[2.5, 0.55, 0.07]} color="#555555" />
    <Block at={[x + 0.95, 2.35, back + 0.3]} size={[0.18, 0.6, 0.12]} color="#777777" />
    <Block at={[x + 0.78, 2.5, back + 0.43]} size={[0.5, 0.12, 0.18]} color="#f2f2f2" />
    {[0.9, 3.9].map((y) => <Block key={y} at={[x - 1.3, y, back + 0.25]} size={[0.16, 0.38, 0.18]} color="#777777" />)}
    {lit && <><Shine at={[x, 0.05, back + 0.24]} size={[2.7, 0.1, 0.1]} /><Shine at={[x - 1.38, h / 2, back + 0.24]} size={[0.06, h, 0.06]} /></>}
    <Sign at={[x, 4.1, back + 0.24]} size={[2, 0.55]} lines={[name]} />
  </group>;
}

/** Wall-mounted services leave the walkable floor clear and give the rooms a human scale. */
export function WallServices({ half, back, front }: { half: number; back: number; front: number }) {
  const length = front - back, middle = (front + back) / 2;
  return <group name="wall-services">
    <Block at={[0, 0.22, back + 0.08]} size={[half * 2, 0.44, 0.12]} color="#262626" />
    {[-1, 1].map((side) => <group key={side}>
      <Block at={[side * (half - 0.08), 0.22, middle]} size={[0.12, 0.44, length]} color="#262626" />
      <Block at={[side * (half - 0.12), 3.4, middle]} size={[0.16, 0.12, length]} color="#707070" />
      {[back + 2.5, back + 7, back + 11.5].map((z) => <group key={z}>
        <Block at={[side * (half - 0.15), 1.1, z]} size={[0.22, 0.32, 0.3]} color="#777777" />
        <Block at={[side * (half - 0.13), 2.2, z]} size={[0.1, 2, 0.09]} color="#555555" />
      </group>)}
    </group>)}
  </group>;
}
