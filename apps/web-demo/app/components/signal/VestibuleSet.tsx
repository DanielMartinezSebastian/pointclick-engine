"use client";

import { DoubleSide } from "three";
import { ROOM } from "../../../lab-content/signal/scene";
import { Block, dice, Door, HerLight, Lamp, Shine, Sign, Tube, usePainting, WallServices } from "./pieces";
import { COUNTER_HEIGHT } from "./dimensions";

const { half, back, front, height, door } = ROOM, LONG = front - back, MIDDLE = (front + back) / 2;

/** A picture that is not there any more: who stands in it, cut by the bad reception. */
function Television({ off }: { off: boolean }) {
  const screen = usePainting(64, 48, (c) => { c.fillStyle = "#8c8c8c"; c.fillRect(0, 0, 64, 48); c.fillStyle = "#c8c8c8"; for (let y = 0; y < 48; y += 4) c.fillRect(0, y, 64, 1); c.fillStyle = "#0a0a0a"; c.beginPath(); c.arc(32, 19, 7, 0, 7); c.fill(); c.fillRect(22, 27, 20, 21); const d = dice(7); for (let i = 0; i < 9; i++) { c.fillStyle = d() > 0.5 ? "#f4f4f4" : "#1c1c1c"; c.fillRect(d() * 40, d() * 46, 14 + d() * 30, 1 + d() * 4); } });
  return <group position={[-5.1, 6.8, -12]} rotation={[0.12, 0.28, 0.03]}><Block at={[0, 0, -0.65]} size={[3.5, 2.8, 1.3]} color="#4a4a4a" /><mesh position={[-0.2, 0.05, 0.02]}><planeGeometry args={[2.6, 2.1]} />{off ? <meshStandardMaterial color="#1a1a1a" roughness={0.25} /> : <meshBasicMaterial map={screen} toneMapped={false} />}</mesh><Block at={[0, 1.9, -1]} size={[0.25, 1.2, 0.25]} /></group>;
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
export function VestibuleSet({ powered = true, unlocked = true, keyThere = true, off = false, open = false }: { /** The crank has been turned. */ powered?: boolean; /** The box of the key. */ unlocked?: boolean; keyThere?: boolean; /** The broadcast is over. */ off?: boolean; /** The way out. */ open?: boolean }) {
  const tiles = usePainting(128, 128, (c) => { const d = dice(3); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 118 + Math.floor(d() * 22); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x * 32, y * 32, 32, 32); } c.fillStyle = "#1a1a1a"; for (let i = 0; i < 4; i++) { c.fillRect(i * 32, 0, 1, 128); c.fillRect(0, i * 32, 128, 2); } }, [5, 5]);
  const plaster = usePainting(128, 128, (c) => { c.fillStyle = "#4c4c4c"; c.fillRect(0, 0, 128, 128); const d = dice(5); for (let i = 0; i < 150; i++) { const v = 34 + Math.floor(d() * 66); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(d() * 128, d() * 128, 2 + d() * 5, 6 + d() * 26); } }, [4, 2]);
  const wall = <meshStandardMaterial map={plaster} roughness={0.95} side={DoubleSide} />, a = door.x - door.width / 2, b = door.x + door.width / 2;
  return <>
    <HerLight />
    <WallServices half={half} back={back} front={front} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, MIDDLE]} receiveShadow><planeGeometry args={[half * 2, LONG]} /><meshStandardMaterial map={tiles} roughness={0.36} metalness={0.05} /></mesh>
    <mesh position={[(-half + a) / 2, height / 2, back - 0.3]} castShadow receiveShadow><boxGeometry args={[a + half, height, 0.6]} />{wall}</mesh><mesh position={[(half + b) / 2, height / 2, back - 0.3]} castShadow receiveShadow><boxGeometry args={[half - b, height, 0.6]} />{wall}</mesh><mesh position={[door.x, (height + door.height) / 2, back - 0.3]} castShadow receiveShadow><boxGeometry args={[door.width, height - door.height, 0.6]} />{wall}</mesh>
    {[-half, half].map((x) => <mesh key={x} position={[x, height / 2, MIDDLE]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[LONG, height]} />{wall}</mesh>)}
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, height, MIDDLE]}><planeGeometry args={[half * 2, LONG]} /><meshStandardMaterial color="#141414" /></mesh>
    {/* The door, and its bars, which are seen on the floor. */}
    <Outside />{open && <Shine at={[door.x - 1, 2.7, back - 2.3]} size={[1.8, 5.4, 0.05]} color="#9a9a9a" />}{[a, door.x - 2, door.x, door.x + 2, b].map((x, i) => !(open && i === 1) && <Block key={x} at={[x, door.height / 2, back]} size={[i === 2 ? 0.34 : 0.22, door.height, 0.3]} color="#777777" />)}<Block at={[door.x, 2.1, back]} size={[door.width, 0.16, 0.25]} color="#777777" /><Block at={[door.x, door.height, back]} size={[door.width + 0.6, 0.35, 0.5]} color="#777777" />
    {/* A gallery that nobody reaches. */}
    <Block at={[0, 9.2, back + 0.9]} size={[half * 2, 0.9, 1.8]} /><Block at={[-half + 0.9, 9.2, -5]} size={[1.8, 0.9, 18]} /><Block at={[half - 0.9, 9.2, -5]} size={[1.8, 0.9, 18]} />
    {[10.6, 11.4].map((y) => <group key={y}><Block at={[0, y, back + 1.8]} size={[half * 2, 0.08, 0.08]} color="#888888" /><Block at={[-half + 1.8, y, -5]} size={[0.08, 0.08, 18]} color="#888888" /><Block at={[half - 1.8, y, -5]} size={[0.08, 0.08, 18]} color="#888888" /></group>)}{Array.from({ length: 13 }, (_, i) => <Block key={i} at={[-half + 2 + i * 2.4, 10.5, back + 1.8]} size={[0.08, 1.8, 0.08]} color="#888888" />)}
    {[-10, -3].map((z) => <group key={z}><Block at={[0, 15.4, z]} size={[half * 2, 0.5, 0.5]} color="#555555" /><Block at={[0, 13.9, z]} size={[half * 2, 0.3, 0.3]} color="#555555" />{Array.from({ length: 12 }, (_, i) => <Block key={i} at={[-half + 1.5 + i * 2.8, 14.6, z]} size={[0.16, 2, 0.16]} rotation={[0, 0, i % 2 ? 0.8 : -0.8]} color="#555555" />)}</group>)}<Block at={[7.5, 14.6, 0]} size={[1.6, 1.6, 26]} color="#444444" />
    {[[-9.5, 12.2], [9, 12.2]].map(([x, y]) => <Shine key={x} at={[x!, y!, back + 0.02]} size={[2.2, 1.7, 0.02]} color="#383838" />)}
    <Tube at={[-4, 9.4, -3]} long={3.6} /><Tube at={[4.6, 9.8, -4]} long={5} /><Tube at={[1.8, 7.2, -11]} long={5} />
    <Lamp at={[-10.5, 6.6, -9.5]} on={powered} /><Lamp at={[13, 6.4, -12.6]} on={powered} /><Television off={off} />
    {/* The crank and its box, behind the counter; the door of the archive. */}
    <Block at={[-12, 4, back + 0.3]} size={[1.5, 2.4, 0.5]} color="#8a8a8a" /><Block at={powered ? [-11.9, 3.4, back + 0.8] : [-11.4, 3.9, back + 0.8]} size={powered ? [0.18, 1, 0.18] : [1, 0.18, 0.18]} color="#cccccc" /><Sign at={[-12, 4.8, back + 0.57]} size={[1.3, 0.4]} lines={["EMERGENCIA"]} />{powered && <Shine at={[-12.45, 3.3, back + 0.58]} size={[0.16, 0.16, 0.05]} />}<Block at={[-9.2, 3.9, back + 0.2]} size={[1, 1.7, 0.3]} color="#7a7a7a" />{unlocked ? <><Block at={[-8.55, 3.9, back + 0.6]} size={[0.08, 1.7, 0.8]} color="#aaaaaa" /><Block at={[-9.2, 3.9, back + 0.36]} size={[0.8, 1.5, 0.02]} color="#080808" />{keyThere && <><Shine at={[-9.2, 4.2, back + 0.42]} size={[0.26, 0.26, 0.04]} /><Shine at={[-9.2, 3.75, back + 0.42]} size={[0.08, 0.7, 0.04]} /></>}</> : <Shine at={[-9, 4.5, back + 0.37]} size={[0.14, 0.14, 0.04]} color="#777777" />}
    <Door x={13} back={back} name="ARCHIVO" lit={powered} />
    {/* Reception drawers belong to the counter's existing collision volume. */}
    {[-12, -9.1, -6.2].map((x) => <group key={x}>
      <Block at={[x, 1.18, -5.57]} size={[2.6, 1.45, 0.05]} color="#333333" />
      <Block at={[x, 1.58, -5.5]} size={[0.55, 0.1, 0.13]} color="#777777" />
    </group>)}
    <Block at={[-8.8, 0.2, -5.55]} size={[9.8, 0.35, 0.12]} color="#181818" />
    <group position={[0, COUNTER_HEIGHT - 1.15, 0]}>
      <Block at={[-8.9, 1.65, -6.3]} size={[1, 0.6, 0.7]} color="#8a8a8a" />
      <Block at={[-8.9, 1.65, -5.93]} size={[0.7, 0.34, 0.04]} color="#161616" />
    </group>
  </>;
}
