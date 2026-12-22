"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { GameVec3, SceneParticleEmitter } from "@pointclick-engine/engine-core";
import { UNIT } from "../../../adventure-content/layout";
import { COS, floorRow, pixelToWorld, worldToPixel, type Draft, type Pixel } from "../../../lab-content/scene-tuner/model";
import styles from "./scene-tuner.module.css";

/** Lo que se arrastra: una luz o un emisor de partículas (los dos mantienen su z al arrastrar). */
type Dragged = { kind: "light" | "emitter"; id: string; position: GameVec3 };
/** Las 12 aristas del volumen de un emisor proyectadas al fondo. */
function boxEdges([x, y, z]: GameVec3, [w, h, d]: GameVec3, offset: Pixel): string {
  const c = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((e) => worldToPixel([x + a * w / 2, y + b * h / 2, z + e * d / 2], offset))));
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  return edges.map(([i, j]) => `M${c[i]![0]} ${c[i]![1]}L${c[j]![0]} ${c[j]![1]}`).join("");
}
export default function LightGizmos({ draft, selected, selectedEmitter, offset, onSelect, onMove, onSelectEmitter, onMoveEmitter }: {
  draft: Draft; selected: string; selectedEmitter: string; offset: Pixel; onSelect: (id: string) => void; onMove: (id: string, position: GameVec3) => void;
  onSelectEmitter: (id: string) => void; onMoveEmitter: (id: string, position: GameVec3) => void;
}) {
  const svg = useRef<SVGSVGElement>(null), drag = useRef<Dragged | null>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => { const node = svg.current!; const observer = new ResizeObserver(() => setScale(node.clientWidth / 1920)); observer.observe(node); return () => observer.disconnect(); }, []);
  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    const point: Pixel = [Math.max(0, Math.min(1920, (event.clientX - box.left) / box.width * 1920)), Math.max(0, Math.min(1080, (event.clientY - box.top) / box.height * 1080))];
    const position = pixelToWorld(point, drag.current.position[2], offset);
    if (drag.current.kind === "light") onMove(drag.current.id, position); else onMoveEmitter(drag.current.id, position);
  };
  return <svg ref={svg} className={styles.gizmos} viewBox="0 0 1920 1080" aria-label="Posiciones y alcance de las luces y las partículas"
    onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
    {draft.depthScale && (["far", "near"] as const).map((key) => {
      const y = floorRow(draft.depthScale![key].z) + offset[1] / UNIT;
      return <g key={key} opacity=".8"><path d={`M0 ${y}H1920`} stroke="#a8d7c6" strokeDasharray="12 12" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <text x="20" y={y - 10} fill="#dcefe5" fontSize={11 / scale}>{key === "far" ? "Escala lejana" : "Escala cercana"}</text></g>;
    })}
    {(draft.lighting.lights ?? []).map((light) => {
      const [x, y] = worldToPixel(light.position, offset), radius = light.radius / UNIT, active = light.id === selected;
      const direction = light.direction ?? [0, -1, 0];
      const target = worldToPixel(light.position.map((v, i) => v + direction[i]) as GameVec3, offset);
      const theta = Math.atan2(target[1] - y, target[0] - x), half = (light.angle ?? Math.PI / 3) / 2;
      return <g key={light.id} stroke={active ? "#ecc88a" : "#b3d6c3"} fill="none">
        {active && <>
          <circle cx={x} cy={y} r={radius} strokeWidth="1" strokeDasharray="8 8" vectorEffect="non-scaling-stroke" />
          {light.kind === "area" && <rect x={x - (light.size?.[0] ?? 3) / UNIT / 2} y={y - (light.size?.[1] ?? 2) * COS / UNIT / 2}
            width={(light.size?.[0] ?? 3) / UNIT} height={(light.size?.[1] ?? 2) * COS / UNIT} strokeWidth="2" vectorEffect="non-scaling-stroke" />}
          {light.kind === "spot" && <path d={`M${x} ${y}L${x + radius * Math.cos(theta - half)} ${y + radius * Math.sin(theta - half)}A${radius} ${radius} 0 0 1 ${x + radius * Math.cos(theta + half)} ${y + radius * Math.sin(theta + half)}Z`} fill="#ecc88a12" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
        </>}
        <circle cx={x} cy={y} r={9 / scale} fill="#294139" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <path d={`M${x - 15 / scale} ${y}H${x + 15 / scale}M${x} ${y - 15 / scale}V${y + 15 / scale}`} strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <text x={x + 17 / scale} y={y - 12 / scale} fontSize={11 / scale} fill="#f2e7d0" stroke="none">{light.id}</text>
        <circle cx={x} cy={y} r={22 / scale} fill="transparent" stroke="none" className={styles.handle}
          data-testid={`light-${light.id}`} aria-label={`Mover luz ${light.id}`} onPointerDown={(event) => {
            event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); drag.current = { kind: "light", id: light.id, position: light.position }; onSelect(light.id);
          }} />
      </g>;
    })}
    {(draft.lighting.particles ?? []).map((emitter: SceneParticleEmitter) => {
      const [x, y] = worldToPixel(emitter.position, offset), active = emitter.id === selectedEmitter, r = 10 / scale;
      return <g key={emitter.id} stroke={active ? "#ecc88a" : "#c9a7ff"} fill="none">
        <path d={boxEdges(emitter.position, emitter.spread, offset)} strokeWidth={active ? 1.5 : 1} strokeDasharray={active ? undefined : "6 6"} opacity={active ? 1 : .6} vectorEffect="non-scaling-stroke" />
        <path d={`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`} fill="#294139" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <text x={x + 17 / scale} y={y - 12 / scale} fontSize={11 / scale} fill="#eadcff" stroke="none">{emitter.id}</text>
        <circle cx={x} cy={y} r={22 / scale} fill="transparent" stroke="none" className={styles.handle}
          data-testid={`emitter-${emitter.id}`} aria-label={`Mover partículas ${emitter.id}`} onPointerDown={(event) => {
            event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); drag.current = { kind: "emitter", id: emitter.id, position: emitter.position }; onSelectEmitter(emitter.id);
          }} />
      </g>;
    })}
  </svg>;
}
