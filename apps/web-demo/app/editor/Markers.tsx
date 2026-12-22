"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { GameVec2, GameVec3, ScenePlane } from "@pointclick-engine/engine-core";
import type { EntityRef } from "../../editor-model/commands";
import { BOX_EDGES, boxPixels, dragTo, floorPixel, handlePixel, placements, type Placement } from "../../editor-model/placement";
import type { SceneDoc } from "../../editor-model/sceneDoc";
import styles from "./editor.module.css";

const W = 1920, H = 1080;
const COLORS: Record<string, string> = {
  light: "#ffd27a", particles: "#c9a7ff", npc: "#b58cff", spawn: "#7fd49b", item: "#ffb36b", hotspot: "#6ea8ff",
  transition: "#4fe0ff", wall: "#ff7a8a", interaction: "#9ad0ff",
};
const path = (points: GameVec2[], close = true) => points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("") + (close ? "Z" : "");
const norm = (points: GameVec2[]) => points.map(([x, y]) => [x * W, y * H] as GameVec2);

/**
 * Marcadores sobre la vista de juego (21.08), en píxeles del fondo (la cámara está quieta en el encuadre de autor).
 * Todo lo que tiene posición lleva un tirador: arrastrarlo lo mueve (un arrastre es un paso de deshacer). Lo
 * seleccionado enseña además su forma: caja, volumen, máscara del plano, zona transitable o rectángulo de la capa.
 */
export function Markers({ doc, visible = true, selected, locked, onSelect, onMove, onEndMove }: {
  doc: SceneDoc;
  /** Sin marcadores (tecla M) la vista queda limpia; la capa sigue ahí para que los clics no lleguen al juego. */
  visible?: boolean;
  selected: ReadonlySet<string>;
  locked: ReadonlySet<string>;
  onSelect: (ref: EntityRef | null, additive: boolean) => void;
  onMove: (ref: EntityRef, position: GameVec3) => void;
  onEndMove: () => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Placement | null>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const node = svg.current!;
    const observer = new ResizeObserver(() => setScale(node.clientWidth / W || 1));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const px = (n: number) => n / scale;
  const toPixel = (event: PointerEvent<SVGSVGElement>): GameVec2 => {
    const box = event.currentTarget.getBoundingClientRect();
    return [Math.max(0, Math.min(W, ((event.clientX - box.left) / box.width) * W)), Math.max(0, Math.min(H, ((event.clientY - box.top) / box.height) * H))];
  };
  const end = () => {
    if (!drag.current) return;
    drag.current = null;
    onEndMove();
  };

  const list = placements(doc);
  const shapes = [...selected].map((key) => {
    const [kind, ...rest] = key.split(":");
    const id = rest.join(":");
    if (kind === "plane") {
      const plane = doc.planes?.find((p) => p.id === id) as ScenePlane | undefined;
      const outline = plane?.mask ?? (plane?.rect && [[plane.rect[0], plane.rect[1]], [plane.rect[0] + plane.rect[2], plane.rect[1]], [plane.rect[0] + plane.rect[2], plane.rect[1] + plane.rect[3]], [plane.rect[0], plane.rect[1] + plane.rect[3]]]);
      const silhouette = typeof plane?.castShadow === "object" ? plane.castShadow.silhouette : undefined;
      return <g key={key}>
        {outline && <path d={path(norm(outline as GameVec2[]))} className={styles.shape} />}
        {silhouette && <path d={path(norm(silhouette))} className={styles.shapeAlt} />}
      </g>;
    }
    if (kind === "ground" && doc.ground.walkable) {
      return <g key={key}>
        <path d={path(doc.ground.walkable.outline.map(floorPixel))} className={styles.shape} />
        {doc.ground.walkable.holes?.map((hole, i) => <path key={i} d={path(hole.map(floorPixel))} className={styles.shapeAlt} />)}
      </g>;
    }
    if (kind === "overlay") {
      const rect = doc.overlays?.find((o) => o.id === id)?.rect ?? [0, 0, 1, 1];
      return <rect key={key} x={rect[0] * W} y={rect[1] * H} width={rect[2] * W} height={rect[3] * H} className={styles.shape} />;
    }
    if (kind === "shadow-wall") {
      const wall = doc.lighting?.shadowWalls?.find((s) => s.id === id);
      return wall ? <g key={key}><path d={path(norm(wall.mask))} className={styles.shape} /><path d={path(norm(wall.base), false)} className={styles.shapeAlt} /></g> : null;
    }
    return null;
  });

  return (
    <svg
      ref={svg}
      className={styles.markers}
      viewBox={`0 0 ${W} ${H}`}
      data-testid="editor-markers"
      onPointerDown={(e) => { if (e.target === e.currentTarget) onSelect(null, false); }}
      onPointerMove={(e) => { if (drag.current) onMove(drag.current.ref, dragTo(drag.current, toPixel(e))); }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {visible && shapes}
      {visible && list.map((p) => {
        const [x, y] = handlePixel(p);
        const active = selected.has(p.key);
        const color = COLORS[p.ref.kind] ?? "#d9dce3";
        const box = p.halfSize && (active || p.ref.kind === "hotspot" || p.ref.kind === "transition") ? boxPixels(p.position, p.halfSize) : undefined;
        return (
          <g key={p.key} style={{ color }} opacity={active ? 1 : 0.75}>
            {box && <path d={BOX_EDGES.map(([i, j]) => `M${box[i]![0]} ${box[i]![1]}L${box[j]![0]} ${box[j]![1]}`).join("")}
              stroke="currentColor" strokeWidth={active ? 2 : 1} strokeDasharray={active ? undefined : "6 6"} fill="none" vectorEffect="non-scaling-stroke" />}
            {p.ref.kind === "light" && active && <circle cx={x} cy={y} r={(doc.lighting?.lights?.find((l) => l.id === p.ref.id)?.radius ?? 0) * 1080 / 19.28}
              stroke="currentColor" strokeDasharray="8 8" fill="none" vectorEffect="non-scaling-stroke" />}
            <circle cx={x} cy={y} r={px(active ? 9 : 6)} fill="#15171c" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            {(active || p.ref.kind !== "wall") && <text x={x + px(12)} y={y - px(10)} fontSize={px(11)} fill="currentColor">{p.ref.id}</text>}
            <circle
              cx={x} cy={y} r={px(16)} fill="transparent"
              className={locked.has(p.key) ? undefined : styles.handle}
              data-testid={`marker-${p.key}`}
              aria-label={`${locked.has(p.key) ? "Seleccionar" : "Mover"} ${p.ref.id}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelect(p.ref, e.shiftKey);
                if (locked.has(p.key)) return;
                e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId);
                drag.current = p;
              }}
            />
          </g>
        );
      })}
    </svg>
  );
}
