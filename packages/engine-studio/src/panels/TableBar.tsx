"use client";
// Under the menus: the tables, one for each kind of work, and the rooms of the game with a picture of each.
import { useEffect, useRef, useState } from "react";
import { copyGameFrame } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { TABLES, type TableId } from "../editor/tables";
import type { Word } from "./words";

/** How tall it is. */
export const TABLE_BAR = 46;
/** What each room looked like the last time that it was seen. */
const seen = new Map<string, string>(), WIDE = 112, HIGH = 63;
function photograph(room: string): boolean {
  const whole = document.createElement("canvas"); if (!copyGameFrame(whole) || !whole.width) return false; const small = document.createElement("canvas"), pen = small.getContext("2d")!; small.width = WIDE; small.height = HIGH;
  const k = Math.max(WIDE / whole.width, HIGH / whole.height); pen.drawImage(whole, (WIDE - whole.width * k) / 2, (HIGH - whole.height * k) / 2, whole.width * k, whole.height * k); seen.set(room, small.toDataURL("image/webp", 0.7)); return true;
}

/** The pictures of a room that are always there, one over another, where each one is: in a small size, it is enough to know it. */
export function madeOf(scene: Record<string, unknown> | undefined, see: (url: string) => string): React.CSSProperties {
  type Part = { image?: string; rect?: [number, number, number, number]; when?: unknown; depth?: number; baseZ?: number; animation?: { frames?: string[] } }; if (!scene) return {};
  const parts = ((scene.planes ?? []) as Part[]).filter(({ image, animation, when }) => (image || animation?.frames?.length) && when === undefined).map((one) => ({ url: (one.image ?? one.animation!.frames![0])!, rect: one.rect ?? [0, 0, 1, 1], far: (one.depth ?? 0) < 0 ? -1000 + (one.depth ?? 0) : one.baseZ ?? 0 })).sort((a, b) => b.far - a.far).slice(0, 10);
  const all = [...parts, ...(scene.background ? [{ url: String(scene.background), rect: [0, 0, 1, 1] }] : [])], along = (from: number, size: number) => `${size >= 0.999 ? 0 : (from / (1 - size)) * 100}%`;
  return all.length ? { backgroundImage: all.map(({ url }) => `url("${see(url)}")`).join(), backgroundPosition: all.map(({ rect }) => `${along(rect[0]!, rect[2]!)} ${along(rect[1]!, rect[3]!)}`).join(), backgroundSize: all.map(({ rect }) => `${rect[2]! * 100}% ${rect[3]! * 100}%`).join() } : {};
}

export function TableBar({ table, rooms, room, backgroundOf, run, t }: { table: TableId; rooms: readonly { id: string; label: string }[]; room: string; /** Until a room is seen, what it is made of, as the background of an element. */ backgroundOf: (room: string) => React.CSSProperties; run: (id: string, args?: Record<string, unknown>) => void; t: (word: Word | (string & {})) => string }) {
  const [, redraw] = useState(0), row = useRef<HTMLDivElement>(null);
  // When it has settled, and now and then: what is in it changes.
  useEffect(() => { const take = () => { if (document.visibilityState === "visible" && photograph(room)) redraw((n) => n + 1); }, soon = setTimeout(take, 1600), often = setInterval(take, 15000); return () => { clearTimeout(soon); clearInterval(often); }; }, [room]);
  useEffect(() => { const one = row.current?.querySelector<HTMLElement>("[aria-pressed=true]"), line = row.current; if (one && line) line.scrollLeft = one.offsetLeft - line.clientWidth / 2 + one.clientWidth / 2; }, [room]);
  return <div className="pce-studio-tables">
    <nav aria-label={t("Mesas de trabajo")}>{TABLES.map(({ id, name, about }, i) => <button key={id} type="button" data-table={id} aria-pressed={id === table} title={`${t(about)} (Alt+${i + 1})`} onClick={() => run(`table.${id}`)}>{t(name)}</button>)}</nav>
    <div ref={row} className="pce-studio-rooms" role="group" aria-label={t("Salas")} data-testid="studio-rooms" onWheel={(e) => { if (row.current) row.current.scrollLeft += e.deltaY; }}>
      {rooms.map(({ id, label }) => { const url = seen.get(id); return <button key={id} type="button" data-room={id} aria-pressed={id === room} title={`${t("Ir a")}: ${label}`} onClick={() => run(`game.room.${id}`)}><i style={url ? { backgroundImage: `url("${url}")` } : backgroundOf(id)} /><span>{label}</span></button>; })}
      <button type="button" className="pce-studio-slight" title={t("Nueva sala")} aria-label={t("Nueva sala")} onClick={() => run("room.new")}>＋</button>
    </div>
  </div>;
}
