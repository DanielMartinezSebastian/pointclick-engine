"use client";
// Hidden menu of the ported games: with `?debug` in the address one can see the room and its floor, jump to another, get objects and copy a report to tell about a bug.
// `?debug=18` opens that room directly, and `?debug=18,150,136`, with the main character at that point. With `studio`, and `?studio` in the address, it is one more window of the studio.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { setStudioGame, studioAsked } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { debugLink, parseDebug, reportText, type DebugSpot } from "./debugReport";
import { useDebugFloorStore } from "../../store/debugFloorStore";
import own from "./DebugMenu.module.css";

export interface DebugMenuProps {
  game: string;
  rooms: readonly { id: string; label: string }[];
  /** Where the game is now; `null` on the title screen. */
  where: () => DebugSpot | null;
  /** Opens that room, whether there is a game or not. */
  go: (room: string, at?: [number, number]) => void;
  /** Every object of the game. */
  items: readonly { id: string; label: string }[];
  /** Those carried now. */
  held: () => readonly string[];
  give: (id: string) => void;
  /** Points of the story to begin from, with everything ready; `?debug=<id>` opens one directly. */
  moments?: readonly { id: string; label: string }[];
  begin?: (moment: string) => void;
  /** What helps to repeat the bug: `brief`, in one line; `save`, the whole saved game. */
  state: () => { brief: Record<string, unknown>; save: unknown };
  /** More of the game's own, in the same panel; `copy` leaves a text in the clipboard. */
  more?: (copy: (text: string) => void) => ReactNode;
  /** Where the editor saves what is done to this game, while developing. */
  project?: string;
  /** The game can open the studio: then this goes in a window of it. */
  studio?: boolean;
}

const never = () => () => undefined;
const studying = () => studioAsked(window.location.search), asked = () => { const query = new URLSearchParams(window.location.search); return query.get("debug") ?? query.get("editor"); };

export function DebugMenu(props: DebugMenuProps) {
  const value = useSyncExternalStore(never, asked, () => null), studio = useSyncExternalStore(never, studying, () => false) && props.studio;
  return studio ? <InStudio {...props} asked={value} /> : value === null ? null : <Panel {...props} asked={value} />;
}

/** The room in the address opens only once. A point of the story is the business of the game, that starts there. */
function useOpening(value: string | null, { rooms, moments, go }: DebugMenuProps) {
  const started = useRef(false), latest = useRef(go);
  useEffect(() => { latest.current = go; });
  useEffect(() => {
    if (started.current || value === null) return;
    started.current = true;
    if (moments?.some(({ id }) => id === value)) return;
    const spot = parseDebug(value);
    if (spot && rooms.some(({ id }) => id === spot.room)) queueMicrotask(() => latest.current(spot.room, spot.at));
  }, [value, rooms, moments]);
}

function reportOf({ game, rooms, where, state }: DebugMenuProps, whole: boolean): string {
  const { brief, save } = state(), spot = where();
  return reportText({ game, label: rooms.find(({ id }) => id === spot?.room)?.label, spot, link: spot ? debugLink(window.location.href, spot) : window.location.href, brief: { ...brief, pantalla: `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`, navegador: navigator.userAgent }, ...(whole ? { save } : {}) });
}

/** Nothing of its own: it tells the studio what this game has. */
function InStudio(props: DebugMenuProps & { asked: string | null }) {
  const floor = useDebugFloorStore(), latest = useRef(props), { game, rooms, items, moments, begin, held, more, project } = props, carried = held().join();
  useOpening(props.asked, props);
  useEffect(() => { latest.current = props; });
  const extra = more?.((text) => void navigator.clipboard?.writeText(text).catch(() => window.prompt("Cópialo de aquí", text)));
  useEffect(() => {
    setStudioGame({
      name: game, ...(project ? { project } : {}), rooms, items, ...(moments ? { moments } : {}), floor, more: extra, ...(begin ? { begin } : {}),
      held: () => latest.current.held(), where: () => latest.current.where(), go: (room, at) => latest.current.go(room, at), give: (id) => latest.current.give(id), report: (save) => reportOf(latest.current, save),
    });
    // `extra` is another one each time that the game is drawn: it goes with whatever else changes in it.
  }, [game, rooms, items, moments, begin, floor, carried, extra, project]);
  useEffect(() => () => setStudioGame(null), []);
  return null;
}

function Panel({ game, rooms, where, go, items, held, give, moments, begin, state, more, asked: value }: DebugMenuProps & { asked: string }) {
  const [open, setOpen] = useState(false), [here, setHere] = useState<DebugSpot | null>(null), [note, setNote] = useState(""), [text, setText] = useState("");
  const [carried, setCarried] = useState<readonly string[]>([]), [item, setItem] = useState(""), floor = useDebugFloorStore();
  const latest = useRef({ where, go, held });
  useEffect(() => { latest.current = { where, go, held }; });
  useEffect(() => { const timer = setInterval(() => { setHere(latest.current.where()); setCarried(latest.current.held()); }, 300); return () => clearInterval(timer); }, []);
  // The room in the address opens only once.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // A point of the story is the business of the game, that starts there.
    if (moments?.some(({ id }) => id === value)) return;
    const spot = parseDebug(value);
    if (spot && rooms.some(({ id }) => id === spot.room)) queueMicrotask(() => latest.current.go(spot.room, spot.at));
  }, [value, rooms, moments]);

  const index = rooms.findIndex(({ id }) => id === here?.room), label = rooms[index]?.label;
  const jump = (id: string | undefined) => { if (id) { setNote(""); setText(""); go(id); } };
  const chosen = items.find(({ id }) => id === item), has = carried.includes(item);
  const copyText = async (made: string) => { try { await navigator.clipboard.writeText(made); setNote("Copiado: pégalo en el chat"); setText(""); } catch { setNote("No se ha podido copiar solo: cópialo de aquí"); setText(made); } };
  const copy = async (whole: boolean) => {
    const { brief, save } = state(), spot = where();
    const report = reportText({ game, label, spot, link: spot ? debugLink(window.location.href, spot) : window.location.href, brief: { ...brief, pantalla: `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`, navegador: navigator.userAgent }, save: whole ? save : undefined });
    await copyText(report);
  };
  return (
    <aside className={own.debug} data-page-cursor data-testid="debug-menu" onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button type="button" className={own.tab} aria-expanded={open} onClick={() => setOpen(!open)}>DEBUG {here ? `· ${here.room} · ${here.x}, ${here.y}` : ""}</button>
      {open && (
        <div className={own.panel}>
          {moments && begin && <label>Momento
            <select value="" onChange={(e) => { if (e.target.value) { setNote(`Partida nueva: ${moments.find(({ id }) => id === e.target.value)!.label}`); setText(""); begin(e.target.value); } }}>
              <option value="">Empezar desde…</option>
              {moments.map(({ id, label: name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>}
          <label>Sala
            <select value={here?.room ?? ""} onChange={(e) => jump(e.target.value)}>
              {index < 0 && <option value={here?.room ?? ""}>{here ? here.room : "Elige una"}</option>}
              {rooms.map(({ id, label: name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <div className={own.row}>
            <button type="button" disabled={index <= 0} onClick={() => jump(rooms[index - 1]?.id)}>← Anterior</button>
            <button type="button" disabled={!rooms[index + 1]} onClick={() => jump(rooms[index + 1]?.id)}>Siguiente →</button>
          </div>
          <label>Objeto
            <select value={item} onChange={(e) => setItem(e.target.value)}>
              <option value="">Elige uno</option>
              {items.map(({ id, label: name }) => <option key={id} value={id}>{carried.includes(id) ? `✓ ${name}` : name}</option>)}
            </select>
          </label>
          <div className={own.row}>
            <button type="button" disabled={!here || !chosen || has} onClick={() => { give(item); setNote(`Añadido: ${chosen!.label}`); }}>{chosen && has ? "Ya lo llevas" : "Dar objeto"}</button>
            <button type="button" aria-pressed={floor.on} onClick={floor.toggle}>Ver suelo</button>
          </div>
          {floor.on && <p>Verde, por donde se anda; rojo, lo que está cerrado ahora.</p>}
          {more?.((made) => void copyText(made))}
          <div className={own.row}>
            <button type="button" onClick={() => void copy(false)}>Copiar informe</button>
            <button type="button" disabled={!here} onClick={() => void copy(true)}>Copiar con la partida</button>
          </div>
          <p role="status">{note || "Al saltar se conserva lo que llevas hecho en la partida."}</p>
          {text && <textarea readOnly value={text} rows={5} onFocus={(e) => e.currentTarget.select()} />}
        </div>
      )}
    </aside>
  );
}
