"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { GameVec2, GameVec3, ScenePlane } from "@pointclick-engine/engine-core";
import type { DocPath, EntityRef } from "../../editor-model/commands";
import {
  BOX_EDGES, boxPixels, editablePolygons, editHandles, encodePolygon, floorPixel, handlePixel, moveByPixels, placements, polygonPixel, polygonPoint,
  type EditablePolygon, type EditHandle, type Placement,
} from "../../editor-model/placement";
import type { EntityKind, SceneDoc } from "../../editor-model/sceneDoc";
import styles from "./editor.module.css";

const W = 1920, H = 1080;
export const MARKER_COLORS: Record<string, string> = {
  light: "#ffd27a", particles: "#c9a7ff", npc: "#b58cff", spawn: "#7fd49b", item: "#ffb36b", hotspot: "#6ea8ff",
  transition: "#4fe0ff", wall: "#ff7a8a", interaction: "#9ad0ff",
};
const path = (points: GameVec2[], close = true) => points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("") + (close ? "Z" : "");

export type Tool = "select" | "move";
export type Move = { ref: EntityRef; position: GameVec3 };

type Drag =
  | { type: "move"; start: GameVec2; items: Placement[] }
  | { type: "marquee"; start: GameVec2; current: GameVec2; additive: boolean }
  | { type: "vertex"; polygon: EditablePolygon; index: number }
  | { type: "handle"; handle: EditHandle };

/** Dónde aparece David al entrar desde otra escena (las salidas de las otras que llevan aquí): solo se ven. */
export type Arrival = { label: string; pixel: GameVec2 };

/**
 * Marcadores y herramientas de la vista de juego (21.08–21.11), en píxeles del fondo (la cámara está quieta en el
 * encuadre de autor):
 * - Seleccionar (Q): clic en un tirador; Mayús o Ctrl añaden; arrastrar en vacío, selección por recuadro.
 *   Arrastrar un tirador seleccionado mueve toda la selección (un paso de deshacer).
 * - Mover (W): arrastrar en cualquier punto mueve la selección. Mayús restringe al eje dominante; Ctrl, imán de 10 px.
 * - Polígonos de lo seleccionado (zona transitable, máscaras, siluetas, paredes de sombra): arrastrar un vértice lo
 *   mueve, doble clic lo duplica (un vértice nuevo detrás), clic derecho lo quita.
 */
export function Markers({ doc, visible = true, tool, zoom = 1, arrivals = [], hiddenKinds, selected, active, locked, onSelect, onSelectMany, onMoveMany, onPolygon, onSet, onEndMove }: {
  doc: SceneDoc;
  /** El zoom de la vista: los tiradores mantienen su tamaño en pantalla. */
  zoom?: number;
  arrivals?: Arrival[];
  /** Un valor nuevo en `path` (tiradores de tamaño, radio, dirección, esquinas, acercamiento). */
  onSet: (path: DocPath, value: unknown, label: string, coalesce: string) => void;
  visible?: boolean;
  tool: Tool;
  /** Tipos de marcador ocultos (el filtro «Marcadores»). */
  hiddenKinds: ReadonlySet<EntityKind>;
  selected: ReadonlySet<string>;
  active: string | null;
  locked: ReadonlySet<string>;
  onSelect: (ref: EntityRef | null, additive: boolean) => void;
  onSelectMany: (refs: EntityRef[], additive: boolean) => void;
  onMoveMany: (moves: Move[]) => void;
  /** Un valor nuevo para un polígono (vértice movido, insertado o quitado): sus puntos o su ruta entera. */
  onPolygon: (path: DocPath, value: unknown, label: string, coalesce?: string) => void;
  onEndMove: () => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const [marquee, setMarquee] = useState<{ start: GameVec2; current: GameVec2 } | null>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const node = svg.current!;
    const observer = new ResizeObserver(() => setScale(node.clientWidth / W || 1));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const px = (n: number) => n / (scale * zoom);
  const toPixel = (event: PointerEvent<SVGSVGElement | SVGElement>): GameVec2 => {
    const box = (svg.current ?? (event.currentTarget as SVGElement)).getBoundingClientRect();
    return [Math.max(0, Math.min(W, ((event.clientX - box.left) / box.width) * W)), Math.max(0, Math.min(H, ((event.clientY - box.top) / box.height) * H))];
  };

  const list = placements(doc).filter((p) => !hiddenKinds.has(p.ref.kind));
  const movable = (keys: ReadonlySet<string>) => placements(doc).filter((p) => keys.has(p.key) && !locked.has(p.key));
  const polygons = active && !locked.has(active) ? editablePolygons(doc, active) : [];
  const handles = active && !locked.has(active) && visible ? editHandles(doc, active) : [];

  const startMove = (event: PointerEvent<SVGElement>, items: Placement[]) => {
    if (!items.length) return;
    drag.current = { type: "move", start: toPixel(event), items };
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    // Se captura al moverse, no al pulsar: con la captura el doble clic y el clic derecho no llegan al vértice.
    if (!svg.current?.hasPointerCapture(event.pointerId)) svg.current?.setPointerCapture(event.pointerId);
    const at = toPixel(event);
    if (d.type === "move") {
      let delta: GameVec2 = [at[0] - d.start[0], at[1] - d.start[1]];
      // Mayús: solo en el eje dominante (horizontal o vertical). Ctrl: imán a una rejilla de 10 px del fondo.
      if (event.shiftKey) delta = Math.abs(delta[0]) >= Math.abs(delta[1]) ? [delta[0], 0] : [0, delta[1]];
      if (event.ctrlKey || event.metaKey) delta = [Math.round(delta[0] / 10) * 10, Math.round(delta[1] / 10) * 10];
      onMoveMany(moveByPixels(d.items, delta).map(({ placement, position }) => ({ ref: placement.ref, position })));
    } else if (d.type === "marquee") {
      d.current = at;
      setMarquee({ start: d.start, current: at });
    } else if (d.type === "handle") {
      const { path: target, value } = d.handle.apply(at);
      onSet(target, value, `Cambiar ${d.handle.label} de ${active?.slice(active.indexOf(":") + 1) ?? ""}`, `handle:${d.handle.id}:${active}`);
    } else {
      const points = d.polygon.points.slice();
      points[d.index] = polygonPoint(d.polygon, at);
      d.polygon = { ...d.polygon, points };
      const { path: target, value } = encodePolygon(d.polygon, points);
      onPolygon(target, value, `Mover vértice de ${d.polygon.label}`, `vertex:${d.polygon.path.join(".")}:${d.index}`);
    }
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.type === "marquee") {
      setMarquee(null);
      const [x0, x1] = [Math.min(d.start[0], d.current[0]), Math.max(d.start[0], d.current[0])];
      const [y0, y1] = [Math.min(d.start[1], d.current[1]), Math.max(d.start[1], d.current[1])];
      if (x1 - x0 < 4 && y1 - y0 < 4) { if (!d.additive) onSelect(null, false); return; }
      const inside = list.filter((p) => {
        const [x, y] = handlePixel(p);
        return x >= x0 && x <= x1 && y >= y0 && y <= y1 && !locked.has(p.key);
      });
      onSelectMany(inside.map((p) => p.ref), d.additive);
      return;
    }
    onEndMove();
  };

  const shapes = [...selected].map((key) => {
    const [kind, ...rest] = key.split(":");
    const id = rest.join(":");
    if (kind === "plane") {
      const plane = doc.planes?.find((p) => p.id === id) as ScenePlane | undefined;
      if (!plane || plane.mask) return null;
      const r = plane.rect ?? [0, 0, 1, 1];
      return <rect key={key} x={r[0] * W} y={r[1] * H} width={r[2] * W} height={r[3] * H} className={styles.shape} />;
    }
    if (kind === "overlay") {
      const rect = doc.overlays?.find((o) => o.id === id)?.rect ?? [0, 0, 1, 1];
      return <rect key={key} x={rect[0] * W} y={rect[1] * H} width={rect[2] * W} height={rect[3] * H} className={styles.shape} />;
    }
    if (kind === "ground" && doc.ground.walkable && key !== active) {
      return <path key={key} d={path(doc.ground.walkable.outline.map(floorPixel))} className={styles.shape} />;
    }
    return null;
  });

  return (
    <svg
      ref={svg}
      className={styles.markers}
      data-tool={tool}
      viewBox={`0 0 ${W} ${H}`}
      data-testid="editor-markers"
      onPointerDown={(e) => {
        if (e.button !== 0 || e.target !== e.currentTarget) return;
        if (tool === "move") { startMove(e, movable(selected)); return; }
        const at = toPixel(e);
        drag.current = { type: "marquee", start: at, current: at, additive: e.shiftKey || e.ctrlKey || e.metaKey };
      }}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {visible && shapes}
      {visible && polygons.map((polygon) => {
        const pixels = polygon.points.map((p) => polygonPixel(polygon, p));
        return (
          <g key={polygon.key} data-testid={`polygon-${polygon.key}`}>
            <path d={path(pixels, polygon.closed)} className={polygon.key === "silhouette" || polygon.key === "base" || !polygon.closed ? styles.shapeAlt : styles.shape} />
            {pixels.map(([x, y], i) => (
              <rect key={i} x={x - px(5)} y={y - px(5)} width={px(10)} height={px(10)} className={styles.vertex}
                data-testid={`vertex-${polygon.key}-${i}`} aria-label={`Vértice ${i + 1} de ${polygon.label}`}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  drag.current = { type: "vertex", polygon, index: i };
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  const next = polygon.points.slice();
                  const a = polygon.points[i]!, b = polygon.points[(i + 1) % polygon.points.length]!;
                  next.splice(i + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
                  const added = encodePolygon(polygon, next, { insert: i + 1 });
                  onPolygon(added.path, added.value, `Añadir vértice a ${polygon.label}`);
                  onEndMove();
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (polygon.points.length <= (polygon.closed ? 3 : 2)) return;
                  const removed = encodePolygon(polygon, polygon.points.filter((_, k) => k !== i), { remove: i });
                  onPolygon(removed.path, removed.value, `Quitar vértice de ${polygon.label}`);
                  onEndMove();
                }}
              />
            ))}
          </g>
        );
      })}
      {visible && list.map((p) => {
        const [x, y] = handlePixel(p);
        const on = selected.has(p.key);
        const color = MARKER_COLORS[p.ref.kind] ?? "#d9dce3";
        const box = p.halfSize && (on || p.ref.kind === "hotspot" || p.ref.kind === "transition") ? boxPixels(p.position, p.halfSize) : undefined;
        return (
          <g key={p.key} style={{ color }} opacity={on ? 1 : 0.75}>
            {box && <path d={BOX_EDGES.map(([i, j]) => `M${box[i]![0]} ${box[i]![1]}L${box[j]![0]} ${box[j]![1]}`).join("")}
              stroke="currentColor" strokeWidth={on ? 2 : 1} strokeDasharray={on ? undefined : "6 6"} fill="none" vectorEffect="non-scaling-stroke" />}
            {p.ref.kind === "light" && on && <circle cx={x} cy={y} r={(doc.lighting?.lights?.find((l) => l.id === p.ref.id)?.radius ?? 0) * 1080 / 19.28}
              stroke="currentColor" strokeDasharray="8 8" fill="none" vectorEffect="non-scaling-stroke" />}
            <circle cx={x} cy={y} r={px(on ? 9 : 6)} fill={on ? "currentColor" : "#15171c"} fillOpacity={on ? 0.35 : 1} stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            {(on || p.ref.kind !== "wall") && <text x={x + px(12)} y={y - px(10)} fontSize={px(11)} fill="currentColor">{p.ref.id}</text>}
            <circle
              cx={x} cy={y} r={px(16)} fill="transparent"
              className={locked.has(p.key) ? undefined : styles.handle}
              data-testid={`marker-${p.key}`}
              aria-label={`${locked.has(p.key) ? "Seleccionar" : "Mover"} ${p.ref.id}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                const additive = e.shiftKey || e.ctrlKey || e.metaKey;
                if (additive) { onSelect(p.ref, true); return; }
                // Arrastrar algo seleccionado mueve toda la selección; si no lo estaba, solo eso.
                const group = on ? new Set(selected) : new Set([p.key]);
                if (!on) onSelect(p.ref, false);
                if (!locked.has(p.key)) startMove(e, movable(group));
              }}
            />
          </g>
        );
      })}
      {visible && arrivals.map((a) => (
        <g key={a.label} className={styles.arrival} data-testid={`arrival-${a.label}`}>
          <path d={`M${a.pixel[0] - px(7)} ${a.pixel[1]}L${a.pixel[0]} ${a.pixel[1] - px(7)}L${a.pixel[0] + px(7)} ${a.pixel[1]}L${a.pixel[0]} ${a.pixel[1] + px(7)}Z`} />
          <text x={a.pixel[0] + px(10)} y={a.pixel[1] + px(4)} fontSize={px(10)}>← {a.label}</text>
        </g>
      ))}
      {handles.map((h) => {
        const [x, y] = h.pixel, r = px(6);
        return (
          <g key={h.id} className={styles.editHandle}>
            {h.from && <path d={`M${h.from[0]} ${h.from[1]}L${x} ${y}`} className={styles.guide} />}
            {h.shape === "circle" ? <circle cx={x} cy={y} r={r} /> : h.shape === "diamond"
              ? <path d={`M${x - r} ${y}L${x} ${y - r}L${x + r} ${y}L${x} ${y + r}Z`} />
              : <rect x={x - r} y={y - r} width={2 * r} height={2 * r} />}
            <rect x={x - px(12)} y={y - px(12)} width={px(24)} height={px(24)} fill="transparent" stroke="none" className={styles.handle}
              data-testid={`handle-${h.id}`} aria-label={`Cambiar ${h.label}`}
              onPointerDown={(e) => { if (e.button !== 0) return; e.stopPropagation(); drag.current = { type: "handle", handle: h }; }} />
          </g>
        );
      })}
      {marquee && (
        <rect className={styles.marquee} x={Math.min(marquee.start[0], marquee.current[0])} y={Math.min(marquee.start[1], marquee.current[1])}
          width={Math.abs(marquee.current[0] - marquee.start[0])} height={Math.abs(marquee.current[1] - marquee.start[1])} />
      )}
    </svg>
  );
}
