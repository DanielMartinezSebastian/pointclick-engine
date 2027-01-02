"use client";

import { useWorldStateStore } from "@pointclick-engine/engine-core";
import { dialFlag, STRIP, type Mark } from "../../../demo-content/out-of-signal/content";
import { Block, Door, Lamp, Marks, noise, Reel, Screen, Shell, Shine, Sign } from "../../components/signal/pieces";
import { ARCHIVE_PANEL } from "../../components/signal/dimensions";

const TILT: [number, number, number] = [-0.35, 0, 0];

/** The archive: the shelves, the viewer with its three drawings, and the cabinet that asks for them. */
export function ArchiveSet() {
  const flags = useWorldStateStore((s) => s.flags), solved = flags.archiveSolved === true, taken = flags.reelTaken === true;
  return <Shell half={11} back={-9} front={18} height={12}>
    <Door x={-9.1} back={-9} name="VESTÍBULO" lit /><Door x={9.4} back={-9} name="CONTROL" lit={solved} />
    {/* Years of tape. */}
    {[0.9, 2.7, 4.5, 6.3].map((y, row) => <group key={y}><Block at={[-5.9, y - 0.75, -7.75]} size={[3.4, 0.12, 0.3]} color="#8a8a8a" />{[0, 1, 2, 3, 4].map((i) => !(row === 2 && i === 3) && <mesh key={i} position={[-7.2 + i * 0.66, y, -7.7]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.62, 0.62, 0.2, 18]} /><meshStandardMaterial color={(i + row) % 3 ? "#8c8c8c" : "#cfcfcf"} roughness={0.5} /></mesh>)}</group>)}
    <Screen name={flags.signalStopped ? "off" : "on"} at={[-1.9, 7.3, -7.4]} size={[2, 1.55]} rotation={[0.16, 0.08, -0.02]} paint={flags.signalStopped ? undefined : noise(21, 16)} /><Block at={[-1.9, 9.6, -7.9]} size={[0.16, 3, 0.16]} />
    {/* The viewer. What appears later is out of the strip, and does not change it. */}
    <Block at={[-0.6, 2.85, -6.95]} size={[5.4, 1.9, 0.3]} color="#6a6a6a" rotation={TILT} /><Marks marks={STRIP} at={[-0.85, 2.92, -6.72]} size={[4.3, 1.45]} rotation={TILT} />{taken && <Marks marks={["chair"]} at={[1.68, 2.92, -6.72]} size={[0.62, 0.62]} rotation={TILT} light="#8a8a8a" />}
    <Sign at={[-0.6, 4.15, -7]} size={[3, 0.36]} lines={["ORDEN DE EMISIÓN →"]} dark />
    {/* The cabinet. */}
    {STRIP.map((_, i) => { const mark = (flags[dialFlag(i)] ?? "chair") as Mark, x = 4.7 + i * 1.1; return <group key={i}><Block at={[x, ARCHIVE_PANEL.symbols, -7.04]} size={[1, 1, 0.1]} color="#1c1c1c" /><Marks key={mark} marks={[mark]} at={[x, ARCHIVE_PANEL.symbols, -6.97]} size={[0.84, 0.84]} /><mesh position={[x, ARCHIVE_PANEL.handles, -6.95]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.28, 0.32, 0.26, 14]} /><meshStandardMaterial color="#c4c4c4" /></mesh><Block at={[x, ARCHIVE_PANEL.handles, -6.8]} size={[0.08, 0.5, 0.06]} color="#101010" rotation={[0, 0, mark === "chair" ? 0.7 : mark === "eye" ? 0 : -0.7]} /></group>; })}
    <Sign at={[5.8, ARCHIVE_PANEL.check, -6.98]} size={[1.9, 0.5]} lines={["COMPROBAR"]} />{solved ? <Shine at={[7.15, ARCHIVE_PANEL.check, -6.96]} size={[0.24, 0.24, 0.06]} /> : <Block at={[7.15, ARCHIVE_PANEL.check, -6.96]} size={[0.24, 0.24, 0.06]} color="#222222" />}
    {solved ? <><Block at={[7.5, 1.3, -6.2]} size={[0.14, 2.5, 1.7]} color="#777777" />{!taken && <Reel at={[5.7, 1.35, -7.3]} radius={0.9} />}</> : <><Block at={[5.8, 1.3, -7.02]} size={[3.5, 2.5, 0.12]} color="#5e5e5e" /><Block at={[4.5, 1.4, -6.9]} size={[0.14, 0.8, 0.14]} color="#d0d0d0" /></>}
    <Lamp at={[-9, 6.4, -7.4]} /><Lamp at={[9.4, 6.4, -7.4]} on={solved} />
    <Block at={[0, 10.6, -5]} size={[22, 0.4, 0.4]} /><Block at={[3, 10, -1]} size={[1.2, 1.2, 16]} color="#333333" />{[-8.6, 9].map((x) => <Block key={x} at={[x, 1.3, 9.5]} size={[4, 2.6, 2]} color="#0c0c0c" />)}
  </Shell>;
}
