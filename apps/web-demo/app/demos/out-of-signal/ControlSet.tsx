"use client";

import { useWorldStateStore } from "@pointclick-engine/engine-core";
import { Block, Door, Glow, Lamp, noise, Reel, Screen, Shell, Shine, Sign } from "../../components/signal/pieces";

type C = CanvasRenderingContext2D;
/** The lobby, seen from here: the door, the moon, and who should not be there. */
const lobby = (who: "her" | "chair") => (c: C) => {
  c.fillStyle = "#4e4e4e"; c.fillRect(0, 0, 64, 48); c.fillStyle = "#8f8f8f"; c.fillRect(0, 34, 64, 14); c.fillStyle = "#262626"; c.fillRect(22, 8, 28, 27); c.fillStyle = "#6c6c6c"; c.fillRect(24, 10, 11, 24); c.fillRect(37, 10, 11, 24); c.fillStyle = "#f2f2f2"; c.fillRect(28, 13, 4, 4); c.fillStyle = "#060606";
  if (who === "her") { c.beginPath(); c.arc(16, 18, 4, 0, 7); c.fill(); c.fillRect(12, 20, 8, 3); c.fillRect(12, 22, 8, 12); c.fillRect(12, 33, 3, 9); c.fillRect(17, 33, 3, 9); } else { c.fillRect(12, 22, 8, 9); c.fillRect(11, 31, 11, 3); c.fillRect(11, 34, 2, 8); c.fillRect(20, 34, 2, 8); }
  c.fillStyle = "#0003"; for (let y = 1; y < 48; y += 3) c.fillRect(0, y, 64, 1);
};
/** The others: where, how big, and which noise. */
const WALL: readonly (readonly [number, number, number, number])[] = [[3.9, 2.5, 1.5, 3], [3.8, 4.6, 1.5, 8], [4.3, 6.9, 1.9, 0], [7.2, 7.4, 2.2, 15], [9.7, 6.4, 1.6, 23], [9.9, 4.2, 1.5, 0], [9.6, 2.3, 1.7, 31], [6.7, 1.95, 1.3, 0]];

/** The control room: the recorder, the board that lets the return through, and the wall of screens. */
export function ControlSet() {
  const flags = useWorldStateStore((s) => s.flags), stopped = flags.signalStopped === true, inserted = flags.reelInserted === true, returning = flags.routing !== "local", speed = stopped || flags.braking ? 0 : 1.6;
  return <Shell half={11} back={-9} front={18} height={12}>
    <Door x={-9.1} back={-9} name="RETORNO" lit />
    <Reel at={[-5.85, 4.05, -6.8]} full={inserted} speed={speed} /><Reel at={[-3.9, 4.05, -6.8]} radius={0.82} full={inserted} speed={speed * 1.2} /><Block at={[-4.9, 2.75, -6.82]} size={[1.5, 0.5, 0.14]} color="#1a1a1a" />{[-6.3, -5.7, -4, -3.4].map((x) => <Block key={x} at={[x, 2.6, -6.8]} size={[0.2, 0.2, 0.14]} color="#cccccc" />)}{!stopped && <Shine at={[-4.9, 2.75, -6.73]} size={[0.9, 0.14, 0.02]} />}<Lamp at={[-4.9, 7.6, -5.9]} />
    {/* The board. */}
    <Sign at={[0.5, 5.4, -6.34]} size={[2.9, 0.72]} lines={["EL RETORNO REPITE", "LO ÚLTIMO QUE OYE"]} /><Block at={[0.5, 5.4, -6.5]} size={[3.1, 0.9, 0.2]} color="#444444" /><Sign at={[-0.25, 4.5, -6.33]} size={[1.25, 0.32]} lines={["RETORNO"]} dark={!returning} /><Sign at={[1.3, 4.5, -6.33]} size={[1.1, 0.32]} lines={["LOCAL"]} dark={returning} />
    <group position={[0.5, 3.35, -6.28]} rotation={[0, 0, returning ? 0.75 : -0.75]}><Block at={[0, 0.42, 0]} size={[0.16, 0.95, 0.14]} color="#f2f2f2" /><mesh position={[0, 0.9, 0]}><sphereGeometry args={[0.18, 10, 8]} /><meshStandardMaterial color="#f2f2f2" /></mesh></group><mesh position={[0.5, 3.35, -6.33]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.36, 0.36, 0.1, 16]} /><meshStandardMaterial color="#222222" /></mesh>
    <Sign at={[0.5, 2.66, -6.2]} size={[1.25, 0.32]} lines={["DETENER"]} />{stopped ? <Block at={[0.5, 2.18, -6.24]} size={[0.5, 0.42, 0.06]} color="#333333" /> : <Shine at={[0.5, 2.18, -6.18]} size={[0.5, 0.42, 0.12]} />}
    {/* The cable: from the tape to the board, and the one that brings everything back. */}
    {stopped ? null : <><Shine at={[-1.75, 3.1, -6.7]} size={[1.7, 0.07, 0.07]} color="#aaaaaa" />{returning && <><Shine at={[2.5, 3.6, -6.8]} size={[1.1, 0.07, 0.07]} /><Shine at={[3, 2, -6.8]} size={[0.07, 3.2, 0.07]} /><Shine at={[-1, 0.42, -6.1]} size={[8, 0.07, 0.07]} /><Shine at={[-5, 1, -6.1]} size={[0.07, 1.2, 0.07]} /></>}</>}
    {/* The wall. */}
    <Screen name={stopped ? "chair" : "her"} at={[6.8, 4.5, -7.7]} size={[3.5, 2.7]} paint={lobby(stopped ? "chair" : "her")} />{WALL.map(([x, y, wide, seed], i) => <Screen key={i} name={stopped || !seed ? "off" : "on"} at={[x, y, -7.9 - (i % 3) * 0.2]} size={[wide, wide * 0.76]} rotation={[0, 0, ((i * 7) % 5 - 2) * 0.02]} paint={stopped || !seed ? undefined : noise(seed * 13 + 1)} />)}
    <Glow at={[-4.9, 7.6, -5.9]} tall={5} wide={2.8} strength={0.04} /><Block at={[0, 10.6, -5]} size={[22, 0.4, 0.4]} />{[1.9, 2.3, 2.7].map((x) => <Block key={x} at={[x, 9, -8.6]} size={[0.16, 6, 0.16]} color="#777777" />)}{[-8.8, 8.8].map((x) => <Block key={x} at={[x, 1.2, 9.5]} size={[4, 2.4, 2]} color="#0c0c0c" />)}
  </Shell>;
}
