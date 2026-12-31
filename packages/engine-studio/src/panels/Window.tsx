"use client";
// A window that floats over the game: it is dragged by its title, and it is where it was left the next time.
import { useEffect, useRef, useState, type ReactNode } from "react";

const KEY = "pce-studio:windows";
let topmost = 1;
type Places = Record<string, { x: number; y: number; open: boolean }>;
const read = (): Places => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Places; } catch { return {}; } };
const write = (id: string, place: Places[string]) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), [id]: place })); } catch { /* A private window: it is not remembered. */ } };

export function Window({ id, title, at: [left, top], open: starts = true, words, onClose, onDock, dockLabel, panel, children }: { id: string; /** What it shows, if it is a panel let loose. */ panel?: string; /** Back to its side. */ onDock?: () => void; dockLabel?: string; words: { fold: string; unfold: string; close: string }; /** In the editor they can be put away: its menu brings them back. */ onClose?: (id: string) => void; title: string; at: [number, number]; open?: boolean; children: ReactNode }) {
  const [place, setPlace] = useState(() => read()[id] ?? { /** From the right and from the bottom, if they are negative. */ x: left < 0 ? innerWidth + left : left, y: top < 0 ? innerHeight + top : top, open: starts }), held = useRef<{ pointer: number; dx: number; dy: number } | null>(null), box = useRef<HTMLElement>(null);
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
    const fit = () => { if (held.current) return; const { bottom, top } = node.getBoundingClientRect(), over = bottom - (innerHeight - 8); if (over > 0 && top > 40) setLift((now) => now + Math.min(over, top - 40)); };
    const watch = new ResizeObserver(fit); watch.observe(node); return () => { watch.disconnect(); setLift(0); };
  }, [place.open]);
  const { x, y } = typeof innerWidth === "undefined" ? place : { x: Math.min(place.x, Math.max(0, innerWidth - 120)), y: Math.min(place.y, innerHeight - 32) - lift };
  return (
    <section ref={box} className="pce-studio-window" aria-label={title} data-studio-window={id} data-studio-panel={panel} style={{ left: x, top: y, zIndex: front }} onPointerDownCapture={() => { if (front !== topmost) setFront(++topmost); }}>
      <header
        onPointerDown={(e) => { if (e.button || (e.target as Element).closest("button")) return; e.currentTarget.setPointerCapture(e.pointerId); held.current = { pointer: e.pointerId, dx: e.clientX - x, dy: e.clientY - y }; }}
        onPointerMove={(e) => { const from = held.current; if (from?.pointer !== e.pointerId) return; setLift(0); setPlace((now) => ({ ...now, ...inside(e.clientX - from.dx, e.clientY - from.dy) })); }}
        onPointerUp={() => { held.current = null; }} onPointerCancel={() => { held.current = null; }}
      >
        <h2>{title}</h2>
        <button type="button" aria-expanded={place.open} aria-label={`${place.open ? words.fold : words.unfold} ${title}`} onClick={() => setPlace((now) => ({ ...now, open: !now.open }))}>{place.open ? "–" : "+"}</button>
        {onDock && <button type="button" aria-label={`${dockLabel} ${title}`} title={dockLabel} onClick={onDock}>⇤</button>}
        {onClose && <button type="button" aria-label={`${words.close} ${title}`} onClick={() => onClose(id)}>×</button>}
      </header>
      {place.open && <div>{children}</div>}
    </section>
  );
}
