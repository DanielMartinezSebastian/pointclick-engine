"use client";
// What whoever plays will see, always at hand: from close, whole or filling the screen, and seen in other ways to judge how things fit. It is a panel like the rest: loose over anything, or at a side.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Vector3 } from "three";
import { copyGameFrame } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { extentOf, type Body } from "../editor/space";
import { sceneSeen } from "./eye";
import { useWords, type Word } from "./words";

/** How it is looked at. They are only for this window: the game does not change. */
export const WAYS = [["game", "Como en el juego", ""], ["sharp", "Píxeles nítidos", ""], ["grey", "En grises", "grayscale(1)"], ["squint", "Entornando los ojos", "blur(6px)"], ["mirror", "En un espejo", ""], ["bright", "Con más luz", "brightness(2.2) contrast(.9)"]] as const satisfies readonly (readonly [string, Word, string])[];
type Way = (typeof WAYS)[number][0];
interface Look { way: Way; /** 1, whole. */ zoom: number; /** What is in the middle, from 0 to 1. */ x: number; y: number; thirds: boolean }
const MOST = 12, WHOLE = { zoom: 1, x: 0.5, y: 0.5 }, clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
/** It is the same when it is closed and opened. */
let last: Look = { way: "game", ...WHOLE, thirds: false };
/** Never outside the picture. */
const held = (look: Look): Look => { const zoom = clamp(look.zoom, 1, MOST), edge = 0.5 / zoom; return { ...look, zoom, x: clamp(look.x, edge, 1 - edge), y: clamp(look.y, edge, 1 - edge) }; };

/** Where a body is in the picture of the game, and how much of it it takes. */
function placeOf(body: Body): { x: number; y: number; part: number } | null {
  const seen = sceneSeen(); if (!seen) return null; const { camera } = seen, { middle, reach } = extentOf(body), at = new Vector3(...middle).project(camera), edge = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion).multiplyScalar(reach).add(new Vector3(...middle)).project(camera);
  return { x: (at.x + 1) / 2, y: (1 - at.y) / 2, part: Math.max(0.02, Math.abs(edge.y - at.y)) };
}

export function PreviewPanel({ chosen }: { chosen: Body | undefined }) {
  const t = useWords(), [look, setLook] = useState(last), [full, setFull] = useState(false), frame = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), pulled = useRef<{ pointer: number; x: number; y: number; look: Look } | null>(null), { way, zoom, x, y, thirds } = look, [shape, setShape] = useState(16 / 9);
  const see = (patch: Partial<Look> | ((now: Look) => Look)) => setLook((now) => (last = held(typeof patch === "function" ? patch(now) : { ...now, ...patch })));
  // Ten times a second; filling the screen, as often as it is worth.
  useEffect(() => {
    const copy = () => { const to = canvas.current; if (!to || document.visibilityState !== "visible" || !copyGameFrame(to)) return; const wide = to.width / to.height; setShape((had) => (Math.abs(had - wide) < 0.005 ? had : wide)); }, timer = setInterval(copy, full ? 40 : 100); copy(); return () => clearInterval(timer);
  }, [full]);
  useEffect(() => { const told = () => setFull(document.fullscreenElement === box.current); document.addEventListener("fullscreenchange", told); return () => document.removeEventListener("fullscreenchange", told); }, []);
  // The wheel would also move the panel: it is listened to without asking React.
  useEffect(() => {
    const node = frame.current!, wheel = (e: WheelEvent) => { e.preventDefault(); const at = node.getBoundingClientRect(), px = (e.clientX - at.left) / at.width - 0.5, py = (e.clientY - at.top) / at.height - 0.5; see((now) => { const next = clamp(now.zoom * (e.deltaY < 0 ? 1.25 : 0.8), 1, MOST), side = now.way === "mirror" ? -1 : 1; return { ...now, zoom: next, x: now.x + side * px * (1 / now.zoom - 1 / next), y: now.y + py * (1 / now.zoom - 1 / next) }; }); };
    node.addEventListener("wheel", wheel, { passive: false }); return () => node.removeEventListener("wheel", wheel);
  }, []);
  const down = (e: ReactPointerEvent) => { if (e.button > 1) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); pulled.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, look }; }, move = (e: ReactPointerEvent) => { const from = pulled.current; if (from?.pointer !== e.pointerId) return; const at = e.currentTarget.getBoundingClientRect(), side = way === "mirror" ? -1 : 1; see({ x: from.look.x - (side * (e.clientX - from.x)) / at.width / zoom, y: from.look.y - (e.clientY - from.y) / at.height / zoom }); }, up = () => { pulled.current = null; };
  const toChosen = () => { const at = chosen && placeOf(chosen); if (at) see({ zoom: 0.8 / at.part, x: at.x, y: at.y }); }, fill = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void box.current?.requestFullscreen().catch(() => undefined); };
  const button = (label: Word, sign: string, go: () => void, more: { on?: boolean; off?: boolean } = {}) => <button type="button" title={t(label)} aria-label={t(label)} aria-pressed={more.on} disabled={more.off} onClick={go}>{sign}</button>;
  return <div ref={box} className="pce-studio-preview" data-full={full || undefined} onKeyDown={(e) => { if (e.key === "+" || e.key === "-") { e.stopPropagation(); see({ zoom: zoom * (e.key === "+" ? 1.25 : 0.8) }); } }}>
    <div className="pce-studio-preview-bar">
      <select aria-label={t("Cómo se mira")} value={way} onChange={(e) => see({ way: e.target.value as Way })}>{WAYS.map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}</select>
      <span role="group">{button("Alejar", "−", () => see({ zoom: zoom * 0.8 }), { off: zoom === 1 })}{button("Verlo entero", "⤢", () => see(WHOLE), { off: zoom === 1 })}{button("Acercar", "+", () => see({ zoom: zoom * 1.25 }), { off: zoom >= MOST })}</span>
      <span role="group">{button("Encuadrar lo elegido", "⌖", toChosen, { off: !chosen })}{button("Guías de tercios", "▦", () => see({ thirds: !thirds }), { on: thirds })}{button("Pantalla completa", "⛶", fill, { on: full })}</span>
    </div>
    <div ref={frame} className="pce-studio-preview-frame" data-testid="preview" data-zoom={zoom.toFixed(2)} tabIndex={0} role="img" aria-label={t("Vista previa del juego")} style={{ aspectRatio: shape, ...(full ? { maxWidth: `calc((100vh - 48px) * ${shape})` } : {}) }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={() => see(zoom === 1 ? { zoom: 3 } : WHOLE)}>
      <canvas ref={canvas} style={{ transform: `${way === "mirror" ? "scaleX(-1) " : ""}scale(${zoom}) translate(${(0.5 - x) * 100}%, ${(0.5 - y) * 100}%)`, filter: WAYS.find(([id]) => id === way)![2] || undefined, imageRendering: way === "sharp" || zoom > 2 ? "pixelated" : "auto" }} />
      {thirds && <i aria-hidden />}
    </div>
  </div>;
}
