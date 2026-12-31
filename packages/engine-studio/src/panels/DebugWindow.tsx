"use client";
// What the debug menu of a game does, in a window like the rest: going to a moment or a room, taking an object, seeing where one walks, and telling about a bug.
import { useEffect, useState } from "react";
import { getStudioGame, type StudioGame } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { useWords } from "./words";

const Pick = ({ label, value, onChange, first, options }: { label: string; value: string; onChange: (value: string) => void; first?: string; options: readonly { id: string; label: string }[] }) => (
  <label className="pce-studio-pick"><span>{label}</span><select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{first !== undefined && <option value="">{first}</option>}{options.map(({ id, label: name }) => <option key={id} value={id}>{name}</option>)}</select></label>
);

export function DebugPanel({ game }: { game: StudioGame }) {
  const t = useWords(), [here, setHere] = useState(() => game.where()), [item, setItem] = useState(""), [note, setNote] = useState(""), [text, setText] = useState("");
  // Whoever plays moves without telling anybody. `game` is another one at every change of the game: the clock does not begin again with it.
  useEffect(() => { const timer = setInterval(() => setHere((before) => { const now = getStudioGame()?.where() ?? null; return now && before && now.room === before.room && now.x === before.x && now.y === before.y ? before : now; }), 300); return () => clearInterval(timer); }, []);
  const at = game.rooms.findIndex(({ id }) => id === here?.room), carried = game.held(), has = carried.includes(item);
  const go = (room: string | undefined) => { if (!room) return; setNote(t("Se conserva lo que llevas hecho en la partida.")); setText(""); game.go(room); };
  const copy = async (save: boolean) => { const made = game.report!(save); try { await navigator.clipboard.writeText(made); setNote(t("Copiado: pégalo en el chat.")); setText(""); } catch { setNote(t("No se ha podido copiar solo: cópialo de aquí.")); setText(made); } };
  return <>
    {here && <p data-testid="debug-where"><b>{here.room}</b> · {here.x}, {here.y}</p>}
    {game.begin && (game.moments?.length ?? 0) > 0 && <Pick label={t("Momento")} value="" first={t("Empezar desde…")} options={game.moments!} onChange={(id) => { if (id) { setText(""); setNote(`${t("Partida nueva:")} ${game.moments!.find((one) => one.id === id)!.label}`); game.begin!(id); } }} />}
    <Pick label={t("Sala")} value={here?.room ?? ""} {...(at < 0 ? { first: here?.room ?? t("Elige una…") } : {})} options={game.rooms} onChange={go} />
    <div className="pce-studio-two"><button type="button" disabled={at <= 0} onClick={() => go(game.rooms[at - 1]?.id)}>← {t("Anterior")}</button><button type="button" disabled={!game.rooms[at + 1]} onClick={() => go(game.rooms[at + 1]?.id)}>{t("Siguiente")} →</button></div>
    {game.items.length > 0 && <>
      <Pick label={t("Objeto")} value={item} first={t("Elige uno…")} options={game.items.map(({ id, label }) => ({ id, label: carried.includes(id) ? `✓ ${label}` : label }))} onChange={setItem} />
      <button type="button" disabled={!here || !item || has} onClick={() => { game.give(item); setNote(`${t("Añadido:")} ${game.items.find(({ id }) => id === item)!.label}`); }}>{has ? t("Ya lo llevas") : t("Dar objeto")}</button>
    </>}
    {game.floor && <label className="pce-studio-check"><input type="checkbox" checked={game.floor.on} onChange={game.floor.toggle} />{t("Suelo por donde se anda")}</label>}
    {game.floor?.on && <p>{t("Verde, por donde se anda; rojo, lo que está cerrado ahora.")}</p>}
    {game.more}
    {game.report && <div className="pce-studio-two"><button type="button" onClick={() => void copy(false)}>{t("Copiar informe")}</button><button type="button" disabled={!here} onClick={() => void copy(true)}>{t("Con la partida")}</button></div>}
    {note && <p role="status">{note}</p>}
    {text && <textarea readOnly value={text} rows={5} aria-label={t("Copiar informe")} onFocus={(e) => e.currentTarget.select()} />}
  </>;
}
