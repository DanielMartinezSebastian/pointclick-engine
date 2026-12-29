"use client";

// The scene on the screen: what is in it is picked and dragged pixel by pixel, compared with the set before being drawn, and played.
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { boxOf, compose, pieceAt, rowOf } from "./compose";
import { paletteColors } from "./settings";
import type { Playing, Stage } from "./useStage";
import styles from "./studio.module.css";

const PlayScene = dynamic(() => import("./PlayScene"), { ssr: false });
/** For a finger, a small thing is as easy to pick as a large one. */
const FINGER = 6;

export default function SceneStage({ stage, moving, playing, onPlay, onStop, busy }: { stage: Stage; /** Whether the drawings move. */ moving: boolean; playing: Playing | null; onPlay: () => void; onStop: () => void; busy: boolean }) {
  const { backdrop, look, pieces, space, chosen, smooth } = stage, { width, height } = look, room = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), clock = useRef(0), drag = useRef<{ id: number; dx: number; dy: number; piece: string } | null>(null);
  const [zoom, setZoom] = useState(2), [guides, setGuides] = useState(false), [split, setSplit] = useState(0), [held, setHeld] = useState(false);

  useEffect(() => {
    const node = room.current; if (!node) return;
    // Whole screen pixels for each one of the scene, also on dense screens.
    const measure = () => { const ratio = window.devicePixelRatio || 1; setZoom(Math.max(1, Math.floor(node.clientWidth * ratio / width)) / ratio); }; measure();
    const watch = new ResizeObserver(measure); watch.observe(node); return () => watch.disconnect();
  }, [width]);

  useEffect(() => {
    const target = canvas.current; if (!backdrop || !target || playing) return; target.width = backdrop.width; target.height = backdrop.height;
    const context = target.getContext("2d")!, palette = paletteColors(look.settings), paint = () => { const { data } = compose(backdrop, pieces, { seconds: clock.current, shadows: look.shadows, palette, space }); context.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, backdrop.width, backdrop.height), 0, 0); };
    paint(); const fps = Math.max(0, ...pieces.filter((p) => p.drawing.frames.length > 1).map((p) => p.drawing.fps)); if (!moving || !fps) return;
    let request = 0, last = performance.now(); const tick = (now: number) => { if (!document.hidden && now - last >= 1000 / fps - 2) { clock.current += (now - last) / 1000; last = now; paint(); } request = requestAnimationFrame(tick); };
    request = requestAnimationFrame(tick); return () => cancelAnimationFrame(request);
  }, [backdrop, pieces, space, look.shadows, look.settings, moving, playing]);

  const at = (e: { clientX: number; clientY: number }) => { const r = canvas.current!.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * width), Math.floor((e.clientY - r.top) / r.height * height)] as const; };
  const under = (e: { clientX: number; clientY: number }, finger: boolean) => backdrop && pieceAt(backdrop, pieces, ...at(e), { seconds: clock.current, space }, finger ? FINGER : 1);
  // A finger on a drawing moves it; anywhere else it goes on scrolling the page.
  const hold = useRef(under); useEffect(() => { hold.current = under; });
  useEffect(() => { const node = canvas.current; if (!node) return; const start = (e: TouchEvent) => { if (e.touches.length === 1 && hold.current(e.touches[0]!, true)) e.preventDefault(); }; node.addEventListener("touchstart", start, { passive: false }); return () => node.removeEventListener("touchstart", start); }, [playing, backdrop]);

  const down = (e: PointerEvent<HTMLElement>) => { if (!e.isPrimary || e.button) return; const piece = under(e, e.pointerType === "touch"); if (!piece) return; const [x, y] = at(e); drag.current = { id: e.pointerId, dx: piece.x - x, dy: piece.y - y, piece: piece.id }; setHeld(true); stage.select(piece.id); e.currentTarget.setPointerCapture(e.pointerId); room.current?.focus({ preventScroll: true }); };
  const move = (e: PointerEvent<HTMLElement>) => { const held = drag.current; if (!held || held.id !== e.pointerId) return; const [x, y] = at(e); stage.edit(held.piece, { x: x + held.dx, y: y + held.dy }); };
  const drop = () => { drag.current = null; setHeld(false); };
  const key = (e: KeyboardEvent) => {
    if (!chosen || playing || e.ctrlKey || e.metaKey || e.altKey || e.target !== e.currentTarget) return; const step = e.shiftKey ? 8 : 1, way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (way) stage.edit(chosen.id, { x: chosen.x + way[0]! * step, y: chosen.y + way[1]! * step }); else if (e.key === "Delete" || e.key === "Backspace") stage.remove(chosen.id); else return; e.preventDefault();
  };
  const box = chosen && boxOf(chosen), part = (n: number, of: number) => `${n / of * 100}%`;

  return <figure className={`${styles.preview} ${styles.scene}`}>
    <figcaption><span>ESCENARIO <small>{width} × {height}</small></span>
      <span className={styles.tabs} role="group" aria-label="Qué se hace con el escenario"><button aria-pressed={!playing} onClick={onStop}>Colocar</button><button aria-pressed={Boolean(playing)} disabled={busy || !backdrop} onClick={onPlay}>Jugar la escena</button></span></figcaption>
    <div ref={room} className={styles.sceneRoom} tabIndex={0} role="group" aria-label="Escenario: arrastra los dibujos, o muévelos con las flechas" onKeyDown={key}>
      {playing ? <PlayScene playing={playing} zoom={zoom} /> : <div className={styles.sceneFrame} style={{ width: width * zoom, height: height * zoom }} data-testid="stage" data-drawn={backdrop ? `${backdrop.width}x${backdrop.height}` : ""}>
        <canvas ref={canvas} width={width} height={height} aria-label="Escenario compuesto" onPointerDown={down} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onLostPointerCapture={drop} />
        {split > 0 && smooth && <div className={styles.sceneSmooth} style={{ backgroundImage: `url(${smooth})`, clipPath: `inset(0 ${100 - split}% 0 0)` }}><i style={{ left: `${split}%` }} /></div>}
        {box && !held && <i className={styles.sceneChosen} style={{ left: part(box.x, width), top: part(box.y, height), width: part(box.width, width), height: part(box.height, height) }} />}
        {guides && <><i className={styles.sceneFloor} style={{ top: part(look.floorRow, height) }}><span>suelo · fila {look.floorRow}</span></i>{pieces.map((p) => <i key={p.id} className={styles.sceneFoot} style={{ left: part(p.x, width), top: part(rowOf(p), height) }} />)}</>}
      </div>}
    </div>
    <div className={styles.engineControls}>
      {playing ? <span>Toca o haz clic en el suelo para andar. También valen las flechas.</span> : <>
        <label>Comparar con el original <input type="range" min={0} max={100} value={split} aria-label="Comparar con el original" onChange={(e) => setSplit(Number(e.target.value))} /></label>
        <label><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> Guías</label></>}
    </div>
  </figure>;
}
