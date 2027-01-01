"use client";
// The pieces of the room, with their groups, and what has been done to one of them.
import { useState, type MouseEvent } from "react";
import { SECTIONS } from "../editor/fields";
import type { Result } from "../result";
import type { Step } from "../stage/history";
import type { Piece, Stage, StageState } from "../stage/stage";
import { useWords, type Word } from "./words";

type Tell = (answer: Result<unknown> | Promise<Result<unknown>>) => void;
/** Those that go with a piece when it is touched: its whole group. */
export const withGroup = (here: readonly Piece[], piece: Piece): string[] => (piece.group ? here.filter(({ group }) => group === piece.group).map(({ id }) => id) : [piece.id]);

export function Tree({ stage, here, state: { selected, picked, busy }, onMenu, tell }: { /** With the right button, on one of them. */ onMenu: (e: MouseEvent, piece: Piece) => void; stage: Stage; here: readonly Piece[]; state: StageState; tell: Tell }) {
  const t = useWords(), [naming, setNaming] = useState<string | null>(null), chosen = new Set(picked);
  /** With Ctrl or Shift, besides those that already are. */
  const choose = (ids: readonly string[], add: boolean) => { const all = ids.every((id) => chosen.has(id)); stage.pick(!add ? ids : all ? picked.filter((id) => !ids.includes(id)) : [...picked.filter((id) => !ids.includes(id)), ...ids]); };
  const eye = (list: readonly Piece[], name: string) => { const hidden = list.every((piece) => piece.hidden); return <button type="button" aria-label={`${t(hidden ? "Mostrar" : "Ocultar")} ${name}`} aria-pressed={hidden} onClick={() => tell(stage.changeAll(list.map(({ id }) => id), { hidden: !hidden }))}>{hidden ? "○" : "●"}</button>; };
  const row = (piece: Piece) => <li key={piece.id} data-selected={piece.id === selected || undefined} data-inside={piece.group ? "" : undefined} onContextMenu={(e) => onMenu(e, piece)}>
    <button type="button" aria-pressed={chosen.has(piece.id)} onClick={(e) => choose([piece.id], e.ctrlKey || e.metaKey || e.shiftKey)}>{piece.name}{piece.locked ? " ⚿" : ""}{busy.includes(piece.id) ? " …" : ""}</button>
    {eye([piece], piece.name)}
    <button type="button" aria-label={`${t("Quitar")} ${piece.name}`} onClick={() => tell(stage.remove(piece.id))}>×</button>
  </li>;
  const groups = [...new Set(here.flatMap(({ group }) => group ?? []))];
  return <ul className="pce-studio-pieces">{groups.map((group) => {
    const inside = here.filter((piece) => piece.group === group), ids = inside.map(({ id }) => id), rename = (name: string) => { setNaming(null); if (name.trim() && name !== group) tell(stage.renameGroup(inside[0]!.scene, group, name)); };
    return [<li key={`group ${group}`} data-group="">
      {naming === group ? <input type="text" autoFocus aria-label={t("Nombre del grupo")} defaultValue={group} onBlur={(e) => rename(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") rename(e.currentTarget.value); if (e.key === "Escape") setNaming(null); }} />
        : <button type="button" aria-pressed={ids.every((id) => chosen.has(id))} title={t("Doble clic para cambiarle el nombre")} onDoubleClick={() => setNaming(group)} onClick={(e) => choose(ids, e.ctrlKey || e.metaKey || e.shiftKey)}>▾ {group}</button>}
      {eye(inside, group)}
      <button type="button" title={t("Desagrupar")} aria-label={`${t("Desagrupar")} ${group}`} onClick={() => tell(stage.ungroup(ids))}>⊟</button>
    </li>, ...inside.map(row)];
  })}{here.filter(({ group }) => !group).map(row)}</ul>;
}

const PLAIN: Record<string, Word> = { x: "Sitio", y: "Sitio", depthRow: "Profundidad", height: "Altura", angle: "Giro", lit: "Reacciona a la luz de la sala", paint: "Pintado", roomColours: "Colores de la sala", timeline: "Orden de los fotogramas", "settings.elevation": "Vista desde arriba", "settings.clip": "Movimiento", "settings.frames": "Fotogramas", "settings.fps": "Por segundo", "settings.tint": "Teñido", "settings.customPalette": "Paleta", "settings.customPattern": "Trama", "settings.patternSpace": "Trama", "settings.angle": "Giro", "settings.size": "Lienzo", "settings.height": "Lienzo", "settings.span": "Encuadre", "settings.targetX": "Encuadre", "settings.targetY": "Encuadre", "settings.targetZ": "Encuadre", "settings.sizing": "Tamaño", "settings.tallUnits": "Tamaño", "settings.originX": "Origen", "settings.originY": "Origen", "settings.originZ": "Origen" };
const FIELD = new Map(SECTIONS.flatMap(({ fields }) => fields.map(({ key, label }) => [`settings.${key}`, label])));
/** What a step did, in a few words. */
export function stepName(keys: readonly string[], t: (word: Word) => string): string {
  const names = [...new Set(keys.map((key) => t(PLAIN[key] ?? FIELD.get(key) ?? key.replace(/^settings\./, "") as Word)))]; return !names.length ? t("Como llegó") : names.length > 3 ? `${names.slice(0, 2).join(", ")} ${t("y")} ${names.length - 2} ${t("más")}` : names.join(", ");
}

/** What has been done, step by step: pressing one goes back to it, and the one where it is can be given a name. */
export function StepList({ steps, at, onGo, onName, t }: { t: (word: Word) => string; steps: readonly Pick<Step, "keys" | "at" | "name">[]; at: number; onGo: (step: number) => void; onName: (step: number, name: string) => void }) {
  return <>
    <ol className="pce-studio-steps" aria-label={t("Historial")}>{steps.map((step, i) => <li key={`${i} ${step.at}`} data-later={i > at || undefined}>
      <button type="button" aria-current={i === at ? "step" : undefined} onClick={() => onGo(i)}><span>{step.name ?? stepName(step.keys, t)}</span><small>{new Date(step.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small></button>
    </li>)}</ol>
    <label className="pce-studio-pick"><span>{t("Nombre")}</span><input key={`${at} ${steps[at]?.at} ${steps[at]?.name ?? ""}`} type="text" aria-label={t("Nombre de este paso")} placeholder={t("Para encontrarlo luego")} defaultValue={steps[at]?.name ?? ""} onBlur={(e) => { if (e.target.value !== (steps[at]?.name ?? "")) onName(at, e.target.value); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /></label>
  </>;
}

export function HistoryPanel({ stage, piece, state, tell }: { stage: Stage; piece: Piece; state: StageState; tell: Tell }) {
  const t = useWords(), history = state.histories[piece.id]; if (!history) return null; const { steps, at } = history;
  return <>
    <p>{t("Solo de")} «{piece.name}». {t("Pulsa un paso para volver a él: lo demás no cambia.")}</p>
    <StepList key={piece.id} t={t} steps={steps} at={at} onGo={(step) => tell(stage.go(piece.id, step))} onName={(step, name) => tell(stage.nameStep(piece.id, step, name))} />
    <button type="button" onClick={() => tell(stage.variant(piece.id, at))}>{t("Sacar una variante")}</button>
  </>;
}
