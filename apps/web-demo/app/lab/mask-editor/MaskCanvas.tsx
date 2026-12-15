"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { clamp, insertVertex, nearestEdge, normalize, snapPoint, type Point, type Shape } from "../../../lab-content/mask-editor/geometry";
import styles from "./mask-editor.module.css";
import { outlineShift, planeShift, rowToWorldZ } from "../../../lab-content/mask-editor/planes";

export type DraftShape = Shape & { finished: boolean };
type Props = {
  background: string; shapes: DraftShape[]; active: number; vertex: number; ready: boolean;
  preview: boolean; snap: boolean; panMode: boolean; camera: number;
  onSelect: (shape: number, vertex: number) => void; onChange: (shape: DraftShape) => void;
  onSize: (size: Point) => void; onError: (message: string) => void;
};
export default function MaskCanvas(props: Props) {
  const { background, shapes, active, vertex, ready, preview, snap, panMode, camera, onSelect, onChange, onSize, onError } = props;
  const backgroundUrl = background.startsWith("/") ? background : `/assets/adventure/background/${background}`;
  const shape = shapes[active];
  const stage = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState<Point>([1920, 1080]);
  const [imageReady, setImageReady] = useState(false);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const [space, setSpace] = useState(false);
  const [displayWidth, setDisplayWidth] = useState(1000);
  const drag = useRef<{ kind: "pan" | "vertex"; index: number; start: Point; pan: Point } | null>(null);
  const latest = useRef({ ...props, view, dimensions });
  useEffect(() => { latest.current = { ...props, view, dimensions }; });
  useEffect(() => {
    // Carga explícita: el evento load de <image> SVG puede perderse al recuperar una imagen cacheada.
    const image = new window.Image();
    image.onload = () => {
      const size: Point = [image.naturalWidth, image.naturalHeight];
      setDimensions(size); onSize(size); setImageReady(true);
    };
    image.onerror = () => onError("No se ha podido abrir el fondo");
    image.src = backgroundUrl;
    return () => { image.onload = null; image.onerror = null; };
  }, [backgroundUrl, onSize, onError]);
  useEffect(() => {
    const node = stage.current!;
    const observer = new ResizeObserver(() => setDisplayWidth(node.clientWidth)); observer.observe(node);
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const state = latest.current, selected = state.shapes[state.active];
      if (selected?.kind === "polyline" && state.vertex >= 0 && !event.ctrlKey && !event.metaKey) {
        const widths = [...(selected.widths ?? selected.points.map(() => .04))];
        widths[state.vertex] = clamp(widths[state.vertex] - Math.sign(event.deltaY) * .005);
        state.onChange({ ...selected, widths }); return;
      }
      const rect = node.getBoundingClientRect(), px = event.clientX - rect.left - rect.width / 2, py = event.clientY - rect.top - rect.height / 2;
      setView((v) => {
        const zoom = clamp(v.zoom * Math.exp(-event.deltaY * .0015), 1, 8), ratio = zoom / v.zoom;
        return { zoom, x: px - (px - v.x) * ratio, y: py - (py - v.y) * ratio };
      });
    };
    node.addEventListener("wheel", wheel, { passive: false });
    const release = () => { setSpace(false); drag.current = null; };
    window.addEventListener("blur", release);
    return () => { observer.disconnect(); node.removeEventListener("wheel", wheel); window.removeEventListener("blur", release); };
  }, []);
  const pointAt = (event: PointerEvent): Point => {
    const box = svg.current!.getBoundingClientRect();
    const shift = shape ? outlineShift(shape, camera, dimensions[0]) / dimensions[0] * box.width : 0;
    const point = normalize([event.clientX - box.left - shift, event.clientY - box.top], box.width, box.height);
    return snap ? snapPoint(point, ...dimensions) : point;
  };
  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!ready || !imageReady || event.button !== 0) return;
    stage.current!.focus({ preventScroll: true }); event.currentTarget.setPointerCapture(event.pointerId);
    if (space || panMode) {
      drag.current = { kind: "pan", index: -1, start: [event.clientX, event.clientY], pan: [view.x, view.y] }; return;
    }
    const hit = (event.target as Element).closest("[data-vertex]");
    if (hit) {
      const index = Number(hit.getAttribute("data-vertex")), selected = Number(hit.getAttribute("data-shape"));
      onSelect(selected, index);
      if (selected === active && index === 0 && !shape.finished && shape.kind === "polygon" && shape.points.length >= 3) {
        onChange({ ...shape, finished: true }); return;
      }
      drag.current = { kind: "vertex", index, start: [event.clientX, event.clientY], pan: [0, 0] }; return;
    }
    const selectedShape = (event.target as Element).getAttribute("data-shape");
    if (selectedShape !== null && Number(selectedShape) !== active) { onSelect(Number(selectedShape), -1); return; }
    if (!shape) return;
    const p = pointAt(event);
    const edge = nearestEdge(shape.points, p, shape.kind === "polygon" && shape.finished, ...dimensions);
    const pixelScale = svg.current!.getBoundingClientRect().width / dimensions[0];
    if (shape.points.length >= 2 && edge.distance * pixelScale < 10) {
      const inserted = insertVertex(shape, p, ...dimensions, shape.kind === "polygon" && shape.finished);
      onChange({ ...inserted.shape, finished: shape.finished }); onSelect(active, inserted.index); return;
    }
    if (!shape.finished) {
      onChange({ ...shape, points: [...shape.points, p], ...(shape.kind === "polyline" ? { widths: [...(shape.widths ?? []), .04] } : {}) });
      onSelect(active, shape.points.length);
    } else onSelect(active, -1);
  };
  const move = (event: PointerEvent) => {
    const current = drag.current;
    if (!current) return;
    if (current.kind === "pan") setView((v) => ({ ...v, x: current.pan[0] + event.clientX - current.start[0], y: current.pan[1] + event.clientY - current.start[1] }));
    else if (shape) {
      const points = [...shape.points]; points[current.index] = pointAt(event); onChange({ ...shape, points });
    }
  };
  const paths = shapes.filter((s) => s.kind === "polygon" && s.finished && s.points.length >= 3);
  const pointsText = (s: Shape) => s.points.map((p) => `${p[0] * dimensions[0]},${p[1] * dimensions[1]}`).join(" ");
  const planes = paths.filter((s) => s.plane).sort((a, b) => a.plane!.depth - b.plane!.depth);
  const planeImage = (s: DraftShape) => <g key={s.id} pointerEvents="none" clipPath={s.plane!.depth < 0 && !s.plane!.maskless ? `url(#plane-clip-${shapes.indexOf(s)})` : undefined}>
    <g transform={`translate(${planeShift(s.plane!.depth, camera, dimensions[0])},0)`}>
      <image href={s.plane!.image ?? backgroundUrl} width={dimensions[0]} height={dimensions[1]}
        clipPath={s.plane!.depth >= 0 && !s.plane!.maskless ? `url(#plane-clip-${shapes.indexOf(s)})` : undefined} onError={() => onError(`No se pudo abrir la imagen de ${s.id}`)} />
    </g>
  </g>;
  return <>
    <div ref={stage} className={styles.stage} tabIndex={0} role="region" aria-label="Lienzo de máscaras"
      data-testid="mask-stage" data-ready={ready && imageReady} data-zoom={view.zoom.toFixed(2)}
      data-pan-x={view.x.toFixed(2)} data-pan-y={view.y.toFixed(2)}
      onPointerDown={pointerDown} onPointerMove={move}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      onKeyDown={(e) => {
        if (e.code === "Space") { e.preventDefault(); setSpace(true); }
        if (e.key === "Enter" && shape && shape.points.length >= (shape.kind === "polygon" ? 3 : 2)) { e.preventDefault(); onChange({ ...shape, finished: true }); }
        if ((e.key === "Delete" || e.key === "Backspace") && shape && vertex >= 0) {
          e.preventDefault(); const points = shape.points.filter((_, i) => i !== vertex);
          onChange({ ...shape, points, finished: shape.finished && points.length >= (shape.kind === "polygon" ? 3 : 2), widths: shape.widths?.filter((_, i) => i !== vertex) }); onSelect(active, -1);
        }
        if (e.key === "Escape") { drag.current = null; onSelect(active, -1); }
      }} onKeyUp={(e) => { if (e.code === "Space") { e.preventDefault(); setSpace(false); } }} onBlur={() => setSpace(false)}>
      <svg ref={svg} className={styles.drawing} viewBox={`0 0 ${dimensions[0]} ${dimensions[1]}`}
        style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})` }} aria-label="Fondo y formas editables">
        <defs>
          <pattern id="cut-checks" width="32" height="32" patternUnits="userSpaceOnUse"><rect width="32" height="32" fill="#dfe9e5" /><path d="M0 0h16v16H0zM16 16h16v16H16z" fill="#8fa6ad" /></pattern>
          <mask id="cut-preview"><rect width="100%" height="100%" fill="white" />{paths.filter((s) => !s.plane || (s.plane.depth < 0 && !s.plane.maskless)).map((s) => <polygon key={s.id} points={pointsText(s)} fill="black" />)}</mask>
          {planes.map((s) => <clipPath id={`plane-clip-${shapes.indexOf(s)}`} key={s.id}><polygon points={pointsText(s)} /></clipPath>)}
        </defs>
        <rect width="100%" height="100%" fill="url(#cut-checks)" />
        {preview && planes.filter((s) => s.plane!.depth < 0).map(planeImage)}
        <image href={backgroundUrl} width={dimensions[0]} height={dimensions[1]} mask={preview ? "url(#cut-preview)" : undefined}
          onError={() => onError("No se ha podido abrir el fondo")} />
        {preview && planes.filter((s) => s.plane!.depth >= 0).map(planeImage)}
        {shapes.map((s, index) => <g key={index} data-shape={index} data-plane-shift={outlineShift(s, camera, dimensions[0]).toFixed(3)} transform={`translate(${outlineShift(s, camera, dimensions[0])},0)`}>
          {s.plane?.baseRow !== undefined && <g pointerEvents="none" data-testid={`base-line-${index}`}><line x1="0" x2={dimensions[0]} y1={s.plane.baseRow / 1080 * dimensions[1]} y2={s.plane.baseRow / 1080 * dimensions[1]} stroke="#f2cb8c" strokeDasharray="12 8" strokeWidth="2" /><text x="20" y={s.plane.baseRow / 1080 * dimensions[1] - 12} fill="#f2cb8c" fontSize="24">{s.id} · baseZ {rowToWorldZ(s.plane.baseRow)}</text></g>}
          {s.kind === "polyline" && s.points.slice(1).map((p, i) => <line key={`width-${i}`} x1={s.points[i][0] * dimensions[0]} y1={s.points[i][1] * dimensions[1]} x2={p[0] * dimensions[0]} y2={p[1] * dimensions[1]}
            stroke="#f2cb8c" opacity=".17" strokeWidth={((s.widths?.[i] ?? .04) + (s.widths?.[i + 1] ?? .04)) / 2 * dimensions[1]} strokeLinecap="round" pointerEvents="none" />)}
          <path data-shape={index} d={s.points.map((p, i) => `${i ? "L" : "M"}${p[0] * dimensions[0]},${p[1] * dimensions[1]}`).join(" ") + (s.kind === "polygon" && s.finished ? " Z" : "")}
            stroke={index === active ? "#f2cb8c" : "#8ee1d2"} strokeWidth="2" vectorEffect="non-scaling-stroke" fill={s.kind === "polygon" ? "#8ee1d218" : "none"} />
          {s.points.map((p, i) => <circle key={i} data-testid={`vertex-${index}-${i}`} data-vertex={i} data-shape={index}
            cx={p[0] * dimensions[0]} cy={p[1] * dimensions[1]} r={8 / view.zoom * dimensions[0] / displayWidth}
            fill={index === active && i === vertex ? "#f2cb8c" : "#243b4c"} stroke={index === active ? "#f2cb8c" : "#8ee1d2"} strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
        </g>)}
      </svg>
    </div>
    <div className={styles.zoom}><span>Rueda: zoom · Ctrl + rueda: zoom con un vértice seleccionado</span><button onClick={() => setView({ zoom: 1, x: 0, y: 0 })}>Ajustar vista</button></div>
  </>;
}
