"use client";
// Menú oculto de los juegos portados: con `?debug` en la dirección se ve la sala, se salta a otra y se copia un informe para contar un fallo.
// `?debug=18` abre directamente esa sala, y `?debug=18,150,136`, con el protagonista en ese punto.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { debugLink, parseDebug, reportText, type DebugSpot } from "./debugReport";
import own from "./DebugMenu.module.css";

export interface DebugMenuProps {
  game: string;
  rooms: readonly { id: string; label: string }[];
  /** Dónde está el juego ahora; `null` en la portada. */
  where: () => DebugSpot | null;
  /** Abre esa sala, haya o no partida. */
  go: (room: string, at?: [number, number]) => void;
  /** Lo que ayuda a repetir el fallo: `brief`, en una línea; `save`, la partida entera. */
  state: () => { brief: Record<string, unknown>; save: unknown };
}

const never = () => () => undefined;
const asked = () => new URLSearchParams(window.location.search).get("debug");

export function DebugMenu(props: DebugMenuProps) {
  const value = useSyncExternalStore(never, asked, () => null);
  return value === null ? null : <Panel {...props} asked={value} />;
}

function Panel({ game, rooms, where, go, state, asked: value }: DebugMenuProps & { asked: string }) {
  const [open, setOpen] = useState(false), [here, setHere] = useState<DebugSpot | null>(null), [note, setNote] = useState(""), [text, setText] = useState("");
  const latest = useRef({ where, go });
  useEffect(() => { latest.current = { where, go }; });
  useEffect(() => { const timer = setInterval(() => setHere(latest.current.where()), 300); return () => clearInterval(timer); }, []);
  // La sala de la dirección se abre una vez.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const spot = parseDebug(value);
    if (spot && rooms.some(({ id }) => id === spot.room)) queueMicrotask(() => latest.current.go(spot.room, spot.at));
  }, [value, rooms]);

  const index = rooms.findIndex(({ id }) => id === here?.room), label = rooms[index]?.label;
  const jump = (id: string | undefined) => { if (id) { setNote(""); setText(""); go(id); } };
  const copy = async (whole: boolean) => {
    const { brief, save } = state(), spot = where();
    const report = reportText({ game, label, spot, link: spot ? debugLink(window.location.href, spot) : window.location.href, brief: { ...brief, pantalla: `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`, navegador: navigator.userAgent }, save: whole ? save : undefined });
    try { await navigator.clipboard.writeText(report); setNote("Copiado: pégalo en el chat"); setText(""); } catch { setNote("No se ha podido copiar solo: cópialo de aquí"); setText(report); }
  };
  return (
    <aside className={own.debug} data-page-cursor data-testid="debug-menu" onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button type="button" className={own.tab} aria-expanded={open} onClick={() => setOpen(!open)}>DEBUG {here ? `· ${here.room} · ${here.x}, ${here.y}` : ""}</button>
      {open && (
        <div className={own.panel}>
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
