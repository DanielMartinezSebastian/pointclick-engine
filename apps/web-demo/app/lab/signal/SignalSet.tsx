"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AdditiveBlending, CanvasTexture, DoubleSide, NearestFilter, RepeatWrapping, type DirectionalLight, type Object3D } from "three";
import { ROOM } from "../../../lab-content/signal/scene";
import { HER_LAYER } from "./SignalPass";

type Vec = [number, number, number];
const { half, back, front, height, door } = ROOM, LONG = front - back, MIDDLE = (front + back) / 2;

/** A picture drawn here: no files. */
function usePainting(width: number, tall: number, paint: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const texture = useMemo(() => { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = tall; paint(canvas.getContext("2d")!); const made = new CanvasTexture(canvas); made.magFilter = NearestFilter; if (repeat) { made.wrapS = made.wrapT = RepeatWrapping; made.repeat.set(...repeat); } return made; }, []); // eslint-disable-line react-hooks/exhaustive-deps -- each one is painted once
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
/** The same disorder each time. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function Block({ at, size, color = "#3c3c3c", rotation }: { at: Vec; size: Vec; color?: string; rotation?: Vec }) { return <mesh position={at} rotation={rotation} castShadow receiveShadow><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.9} /></mesh>; }
function Shine({ at, size, color = "#ffffff" }: { at: Vec; size: Vec; color?: string }) { return <mesh position={at}><boxGeometry args={size} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>; }
/** The dust that a lamp lights. */
function Glow({ at, tall, wide, strength }: { at: Vec; tall: number; wide: number; strength: number }) {
  const fade = usePainting(4, 64, (c) => { const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, "#fff"); g.addColorStop(1, "#000"); c.fillStyle = g; c.fillRect(0, 0, 4, 64); });
  return <mesh position={[at[0], at[1] - tall / 2, at[2]]}><cylinderGeometry args={[0.35, wide, tall, 20, 1, true]} /><meshBasicMaterial map={fade} color="#ffffff" transparent opacity={strength} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} /></mesh>;
}
function Lamp({ at }: { at: Vec }) { const [x, y, z] = at; return <><Block at={[x, y + 0.9, z - 0.6]} size={[0.12, 0.12, 1.3]} /><mesh position={[x, y + 0.35, z]}><coneGeometry args={[0.85, 0.8, 16, 1, true]} /><meshStandardMaterial color="#222222" side={DoubleSide} /></mesh><Shine at={[x, y, z]} size={[0.9, 0.12, 0.9]} /><Glow at={[x, y, z]} tall={4.4} wide={2.4} strength={0.1} /></>; }
function Tube({ at, long }: { at: Vec; long: number }) { const [x, y, z] = at; return <><Block at={[x, y + 0.25, z]} size={[long + 0.5, 0.3, 0.7]} color="#555555" /><Shine at={[x + long * 0.2, y, z]} size={[long * 0.55, 0.14, 0.3]} /><Block at={[x - long / 2, (y + height) / 2, z]} size={[0.06, height - y, 0.06]} /><Block at={[x + long / 2, (y + height) / 2, z]} size={[0.06, height - y, 0.06]} /><Glow at={[x + long * 0.2, y, z]} tall={2.6} wide={long * 0.42} strength={0.05} /></>; }

/** A picture that is not there any more: who stands in it, cut by the bad reception. */
function Television() {
  const screen = usePainting(64, 48, (c) => { c.fillStyle = "#8c8c8c"; c.fillRect(0, 0, 64, 48); c.fillStyle = "#c8c8c8"; for (let y = 0; y < 48; y += 4) c.fillRect(0, y, 64, 1); c.fillStyle = "#0a0a0a"; c.beginPath(); c.arc(32, 19, 7, 0, 7); c.fill(); c.fillRect(22, 27, 20, 21); const d = dice(7); for (let i = 0; i < 9; i++) { c.fillStyle = d() > 0.5 ? "#f4f4f4" : "#1c1c1c"; c.fillRect(d() * 40, d() * 46, 14 + d() * 30, 1 + d() * 4); } });
  return <group position={[-5.1, 6.8, -12]} rotation={[0.12, 0.28, 0.03]}><Block at={[0, 0, -0.65]} size={[3.5, 2.8, 1.3]} color="#4a4a4a" /><mesh position={[-0.2, 0.05, 0.02]}><planeGeometry args={[2.6, 2.1]} /><meshBasicMaterial map={screen} toneMapped={false} /></mesh><Block at={[0, 1.9, -1]} size={[0.25, 1.2, 0.25]} /></group>;
}
function Outside() {
  const sky = usePainting(160, 112, (c) => {
    c.fillStyle = "#3a3a3a"; c.fillRect(0, 0, 160, 112); c.fillStyle = "#585858"; c.fillRect(0, 58, 160, 54); c.fillStyle = "#ffffff"; c.beginPath(); c.arc(62, 30, 9, 0, 7); c.fill();
    c.strokeStyle = "#050505"; c.fillStyle = "#050505"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(130, 20); c.lineTo(122, 90); c.moveTo(130, 20); c.lineTo(138, 90); for (let y = 34; y < 88; y += 9) { const w = (y - 22) * 0.118; c.moveTo(130 - w, y); c.lineTo(130 + w * 1.15, y + 9); c.moveTo(130 + w, y); c.lineTo(130 - w * 1.15, y + 9); } c.stroke();
    const d = dice(11); for (let i = 0; i < 90; i++) { c.beginPath(); c.arc(d() * 160, 88 + d() * 24, 5 + d() * 7, 0, 7); c.fill(); } for (let i = 0; i < 34; i++) { c.beginPath(); c.arc(d() * 40, 34 + d() * 60, 4 + d() * 7, 0, 7); c.fill(); }
  });
  return <mesh position={[door.x, 3, back - 2.5]}><planeGeometry args={[10, 7]} /><meshBasicMaterial map={sky} toneMapped={false} /></mesh>;
}

/** What is only seen: walls, floor, ceiling, lamps, the night. What one bumps into is in the content (`models`). */
export function SignalSet() {
  const tiles = usePainting(128, 128, (c) => { const d = dice(3); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 118 + Math.floor(d() * 22); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x * 32, y * 32, 32, 32); } c.fillStyle = "#1a1a1a"; for (let i = 0; i < 4; i++) { c.fillRect(i * 32, 0, 1, 128); c.fillRect(0, i * 32, 128, 2); } }, [5, 5]);
  const plaster = usePainting(128, 128, (c) => { c.fillStyle = "#4c4c4c"; c.fillRect(0, 0, 128, 128); const d = dice(5); for (let i = 0; i < 150; i++) { const v = 34 + Math.floor(d() * 66); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(d() * 128, d() * 128, 2 + d() * 5, 6 + d() * 26); } }, [4, 2]);
  const wall = <meshStandardMaterial map={plaster} roughness={0.95} side={DoubleSide} />, a = door.x - door.width / 2, b = door.x + door.width / 2;
  const [aim, setAim] = useState<Object3D | null>(null), fill = useRef<DirectionalLight>(null);
  useEffect(() => { fill.current?.layers.set(HER_LAYER); }, [aim]);
  return <>
    {/* A light that only she has: she would be a stain against the door for ever. */}
    <object3D ref={setAim} position={[0, 0, -6]} />{aim && <directionalLight ref={fill} target={aim} position={[7, 9, 12]} intensity={2.6} />}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, MIDDLE]} receiveShadow><planeGeometry args={[half * 2, LONG]} /><meshStandardMaterial map={tiles} roughness={0.36} metalness={0.05} /></mesh>
    <mesh position={[(-half + a) / 2, height / 2, back - 0.3]} castShadow receiveShadow><boxGeometry args={[a + half, height, 0.6]} />{wall}</mesh><mesh position={[(half + b) / 2, height / 2, back - 0.3]} castShadow receiveShadow><boxGeometry args={[half - b, height, 0.6]} />{wall}</mesh><mesh position={[door.x, (height + door.height) / 2, back - 0.3]} castShadow receiveShadow><boxGeometry args={[door.width, height - door.height, 0.6]} />{wall}</mesh>
    {[-half, half].map((x) => <mesh key={x} position={[x, height / 2, MIDDLE]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[LONG, height]} />{wall}</mesh>)}
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, height, MIDDLE]}><planeGeometry args={[half * 2, LONG]} /><meshStandardMaterial color="#141414" /></mesh>
    {/* The door, and its bars, which are seen on the floor. */}
    <Outside />{[a, door.x - 2, door.x, door.x + 2, b].map((x, i) => <Block key={x} at={[x, door.height / 2, back]} size={[i === 2 ? 0.34 : 0.22, door.height, 0.3]} color="#777777" />)}<Block at={[door.x, 2.1, back]} size={[door.width, 0.16, 0.25]} color="#777777" /><Block at={[door.x, door.height, back]} size={[door.width + 0.6, 0.35, 0.5]} color="#777777" />
    {/* A gallery that nobody reaches. */}
    <Block at={[0, 9.2, back + 0.9]} size={[half * 2, 0.9, 1.8]} /><Block at={[-half + 0.9, 9.2, -5]} size={[1.8, 0.9, 18]} /><Block at={[half - 0.9, 9.2, -5]} size={[1.8, 0.9, 18]} />
    {[10.6, 11.4].map((y) => <group key={y}><Block at={[0, y, back + 1.8]} size={[half * 2, 0.08, 0.08]} color="#888888" /><Block at={[-half + 1.8, y, -5]} size={[0.08, 0.08, 18]} color="#888888" /><Block at={[half - 1.8, y, -5]} size={[0.08, 0.08, 18]} color="#888888" /></group>)}{Array.from({ length: 13 }, (_, i) => <Block key={i} at={[-half + 2 + i * 2.4, 10.5, back + 1.8]} size={[0.08, 1.8, 0.08]} color="#888888" />)}
    {[-10, -3].map((z) => <group key={z}><Block at={[0, 15.4, z]} size={[half * 2, 0.5, 0.5]} color="#555555" /><Block at={[0, 13.9, z]} size={[half * 2, 0.3, 0.3]} color="#555555" />{Array.from({ length: 12 }, (_, i) => <Block key={i} at={[-half + 1.5 + i * 2.8, 14.6, z]} size={[0.16, 2, 0.16]} rotation={[0, 0, i % 2 ? 0.8 : -0.8]} color="#555555" />)}</group>)}<Block at={[7.5, 14.6, 0]} size={[1.6, 1.6, 26]} color="#444444" />
    {[[-9.5, 12.2], [9, 12.2]].map(([x, y]) => <Shine key={x} at={[x!, y!, back + 0.02]} size={[2.2, 1.7, 0.02]} color="#383838" />)}
    <Tube at={[-4, 9.4, -3]} long={3.6} /><Tube at={[4.6, 9.8, -4]} long={5} /><Tube at={[1.8, 7.2, -11]} long={5} />
    <Lamp at={[-10.5, 6.6, -9.5]} /><Lamp at={[13, 6.4, -12.6]} /><Television />
    {/* The crank and its box, behind the counter; the door of the archive. */}
    <Block at={[-12, 4, back + 0.3]} size={[1.5, 2.4, 0.5]} color="#8a8a8a" /><Block at={[-11.4, 3.9, back + 0.8]} size={[1, 0.18, 0.18]} color="#cccccc" /><Block at={[-9.2, 3.9, back + 0.2]} size={[1, 1.7, 0.3]} color="#7a7a7a" />
    <Block at={[13, 2.6, back + 0.1]} size={[3, 5.2, 0.3]} color="#222222" />{[11.4, 14.6].map((x) => <Block key={x} at={[x, 2.7, back + 0.2]} size={[0.25, 5.4, 0.4]} color="#aaaaaa" />)}<Block at={[13, 5.4, back + 0.2]} size={[3.4, 0.25, 0.4]} color="#aaaaaa" /><Block at={[13, 4.2, back + 0.3]} size={[1.3, 0.5, 0.05]} color="#bbbbbb" />
  </>;
}
