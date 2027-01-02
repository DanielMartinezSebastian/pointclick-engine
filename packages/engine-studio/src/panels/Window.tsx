"use client";
// A window that floats over the game: it is dragged by its title, made bigger by its edges, and it is where and how it was left the next time.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

const KEY = "pce-studio:windows", LEAST = 200, LOW = 90;
let topmost = 1;
interface Place { x: number; y: number; open: boolean; /** Without them, as wide as usual and as tall as what is in it. */ width?: number; height?: number }
type Places = Record<string, Place>;
const read = (): Places => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Places; } catch { return {}; } };
const write = (id: string, place: Place) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), [id]: place })); } catch { /* A private window: it is not remembered. */ } };
/** The edges that are dragged: which way each one makes it grow. */
const EDGES = { e: [1, 0], w: [-1, 0], s: [0, 1], se: [1, 1], sw: [-1, 1] } as const;
type Edge = keyof typeof EDGES;

export function Window({ id, title, at: [left, top], open: starts = true, words, onClose, onDock, dockLabel, panel, text = 1, children }: { id: string; /** What it shows, if it is a panel let loose. */ panel?: string; /** How big its letters are. */ text?: number; /** Back to its side. */ onDock?: () => void; dockLabel?: string; words: { fold: string; unfold: string; close: string; size?: string }; /** In the editor they can be put away: its menu brings them back. */ onClose?: (id: string) => void; title: string; at: [number, number]; open?: boolean; children: ReactNode }) {
  const [place, setPlace] = useState<Place>(() => read()[id] ?? { /** From the right and from the bottom, if they are negative. */ x: left < 0 ? innerWidth + left : left, y: top < 0 ? innerHeight + top : top, open: starts }), held = useRef<{ pointer: number; dx: number; dy: number } | null>(null), box = useRef<HTMLElement>(null);
  const sized = useRef<{ pointer: number; edge: Edge; x: number; y: number; from: DOMRect } | null>(null);
  /** The last one that is touched goes in front. */
  const [front, setFront] = useState(0);
  useEffect(() => write(id, place), [id, place]);
  /** Always with its title in sight. */
  const inside = (x: number, y: number) => ({ x: Math.min(Math.max(0, x), Math.max(0, innerWidth - (box.current?.offsetWidth ?? 120))), y: Math.min(Math.max(0, y), innerHeight - 32) });
  /** Only while it is open: folded, it goes back to its place. */
  const [lift, setLift] = useState(0);
  // One that is opened near the bottom goes up until it is seen whole. It grows with what is in it: it is looked at again.
  useEffect(() => {
    const node = box.current; if (!place.open || !node) return;
    const fit = () => { if (held.current || sized.current) return; const { bottom, top } = node.getBoundingClientRect(), over = bottom - (innerHeight - 8); if (over > 0 && top > 40) setLift((now) => now + Math.min(over, top - 40)); };
    const watch = new ResizeObserver(fit); watch.observe(node); return () => { watch.disconnect(); setLift(0); };
  }, [place.open]);
  /** Under the bars, that are always in front. */
  const under = typeof document === "undefined" ? 0 : parseFloat(document.documentElement.style.getPropertyValue("--pce-editor-bar")) || 0;
  const { x, y } = typeof innerWidth === "undefined" ? place : { x: Math.min(place.x, Math.max(0, innerWidth - 120)), y: Math.max(under, Math.min(place.y, innerHeight - 32) - lift) };
  const size = (e: ReactPointerEvent) => {
    const from = sized.current; if (from?.pointer !== e.pointerId) return; const [across, down] = EDGES[from.edge], { from: was } = from, dx = e.clientX - from.x, dy = e.clientY - from.y;
    const room = across < 0 ? was.right : innerWidth - was.left, width = across ? Math.min(room - 4, Math.max(LEAST, was.width + dx * across)) : undefined, height = down ? Math.min(innerHeight - was.top - 4, Math.max(LOW, was.height + dy)) : undefined;
    setLift(0); setPlace((now) => ({ ...now, y: was.top, ...(width === undefined ? {} : { width, x: across < 0 ? was.right - width : was.left }), ...(height === undefined ? {} : { height }) }));
  };
  return (
    <section ref={box} className="pce-studio-window" aria-label={title} data-studio-window={id} data-studio-panel={panel} data-sized={(place.open && place.height !== undefined) || undefined} style={{ left: x, top: y, zIndex: front, ...(place.width ? { width: Math.min(place.width, typeof innerWidth === "undefined" ? place.width : innerWidth - 8) } : {}), ...(place.open && place.height ? { height: place.height } : {}) }} onPointerDownCapture={() => { if (front !== topmost) setFront(++topmost); }}>
      <header
        onPointerDown={(e) => { if (e.button || (e.target as Element).closest("button")) return; e.currentTarget.setPointerCapture(e.pointerId); held.current = { pointer: e.pointerId, dx: e.clientX - x, dy: e.clientY - y }; }}
        onPointerMove={(e) => { const from = held.current; if (from?.pointer !== e.pointerId) return; setLift(0); setPlace((now) => ({ ...now, ...inside(e.clientX - from.dx, e.clientY - from.dy) })); }}
        onPointerUp={() => { held.current = null; }} onPointerCancel={() => { held.current = null; }}
      >
        <h2 title={title}>{title}</h2>
        <button type="button" aria-expanded={place.open} aria-label={`${place.open ? words.fold : words.unfold} ${title}`} onClick={() => setPlace((now) => ({ ...now, open: !now.open }))}>{place.open ? "–" : "+"}</button>
        {onDock && <button type="button" aria-label={`${dockLabel} ${title}`} title={dockLabel} onClick={onDock}>⇤</button>}
        {onClose && <button type="button" aria-label={`${words.close} ${title}`} onClick={() => onClose(id)}>×</button>}
      </header>
      {place.open && <div style={text === 1 ? undefined : { zoom: text }}>{children}</div>}
      {/* Two clicks: as big as what is in it. */}
      {place.open && (Object.keys(EDGES) as Edge[]).map((edge) => <i key={edge} className="pce-studio-size" data-edge={edge} title={words.size} onPointerDown={(e) => { if (e.button) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); sized.current = { pointer: e.pointerId, edge, x: e.clientX, y: e.clientY, from: box.current!.getBoundingClientRect() }; }} onPointerMove={size} onPointerUp={() => { sized.current = null; }} onPointerCancel={() => { sized.current = null; }} onDoubleClick={() => setPlace(({ width: _, height: __, ...now }) => now)} />)}
    </section>
  );
}
