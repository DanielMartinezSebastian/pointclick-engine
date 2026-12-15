"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { GameVec3, SceneLight } from "@pointclick-engine/engine-core";
import { UNIT } from "../../../adventure-content/layout";
import { COS, floorRow, pixelToWorld, worldToPixel, type Draft, type Pixel } from "../../../lab-content/scene-tuner/model";
import styles from "./scene-tuner.module.css";

export default function LightGizmos({ draft, selected, offset, onSelect, onMove }: {
  draft: Draft; selected: string; offset: Pixel; onSelect: (id: string) => void; onMove: (id: string, position: GameVec3) => void;
}) {
  const svg = useRef<SVGSVGElement>(null), drag = useRef<SceneLight | null>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => { const node = svg.current!; const observer = new ResizeObserver(() => setScale(node.clientWidth / 1920)); observer.observe(node); return () => observer.disconnect(); }, []);
  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    const point: Pixel = [Math.max(0, Math.min(1920, (event.clientX - box.left) / box.width * 1920)), Math.max(0, Math.min(1080, (event.clientY - box.top) / box.height * 1080))];
    onMove(drag.current.id, pixelToWorld(point, drag.current.position[2], offset));
  };
  return <svg ref={svg} className={styles.gizmos} viewBox="0 0 1920 1080" aria-label="Posiciones y alcance de las luces"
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
            event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); drag.current = light; onSelect(light.id);
          }} />
      </g>;
    })}
  </svg>;
}
