"use client";
// Whether the adventure can be finished: it is played by itself, and each step that it found can be gone to.
import { useMemo } from "react";
import type { Edits } from "../editor/content";
import { callsOf, endFor, endsOf } from "../editor/exploreCommands";
import { wordsOf } from "../editor/adventureCommands";
import { getExplorer, useSearch } from "../explore/explorer";
import type { Step } from "../explore/look";
import { Pick } from "./controls";
import { namesIn, VERBS, type MakingDesk } from "./StoryWindow";
import { useLocale, useWords } from "./words";

/** It has none: everything is looked at all the same. */
const NONE = "-";

export function EndingSection({ desk, edits }: { desk: MakingDesk; edits: Edits }) {
  const t = useWords(), locale = useLocale(), { now, run } = desk, { status, states, found, wrong, edits: then, end: chosen, from } = useSearch(), explorer = getExplorer(), rooms = namesIn(now, "scenes", locale), items = namesIn(now, "items", locale);
  const ends = useMemo(() => endsOf(now, from), [now, from]), calls = useMemo(() => callsOf(now), [now]), end = endFor(now, chosen, from), searching = status === "searching", old = found !== null && then !== edits, nameOf = (list: readonly { id: string; label: string }[], id: string) => list.find((one) => one.id === id)?.label ?? id;
  const options = [{ id: NONE, label: t("No lo sé: mirarlo todo") }, ...ends.scene.map((id) => ({ id: `scene:${id}`, label: `${t("Se llega a")}: ${nameOf(rooms, id)}` })), ...ends.item.map((id) => ({ id: `item:${id}`, label: `${t("Se consigue")}: ${nameOf(items, id)}` })), ...ends.emit.map((id) => ({ id: `emit:${id}`, label: `${t("Aviso")}: ${id}` })), ...ends.flag.map((id) => ({ id: `flag:${id}`, label: `${t("Ha pasado")}: ${id}` }))];
  const verbOf = (id: string) => { const own = now.verbs?.find((one) => one.id === id)?.label; return VERBS[id] ? t(VERBS[id]) : wordsOf(now, own, locale) || id; };
  const said = ({ action, on, item, with: other, to, answer, area }: Step): string => {
    switch (action.do) {
      case "interact": return item === undefined ? `${verbOf(action.verb)}: ${on}` : `${verbOf(action.verb)}: ${item} → ${on}`;
      case "item": return `${verbOf(action.verb)}: ${item}`; case "combine": return `${t("Juntar")}: ${item} + ${other}`; case "pickUp": return `${t("Coger")}: ${item}`; case "choose": return `${t("Responder")}: «${answer}»`; case "go": return `${t("Ir a")}: ${to}`; case "tread": return `${t("Pisar")}: ${area}`;
    }
  };
  /** Each room is told when it is come to. */
  const way = (steps: readonly Step[], which: Record<string, number> = {}) => <ol className="pce-studio-way">{steps.map((step, i) => <li key={i}>{step.room !== steps[i - 1]?.room && <h3>{step.room}</h3>}<button type="button" disabled={!step.after} title={t(step.after ? "Llevar la partida hasta aquí" : "En mitad de una conversación no se puede.")} onClick={() => run("game.step", { ...which, step: i })}><b>{i + 1}</b><span>{said(step)}</span></button></li>)}</ol>;
  const last = (steps: readonly Step[]) => { const step = steps.at(-1); return step ? `${said(step)} (${step.room})` : t("Desde el principio"); };

  return <details className="pce-studio-section" open data-testid="ending"><summary>{t("¿Se puede terminar?")}</summary>
    <p>{t("El editor la juega solo, probándolo todo, y te dice cómo se llega al final y dónde se queda uno atascado. Tu partida no cambia.")}</p>
    <Pick label={t("Se acaba cuando")} value={end ?? NONE} options={options} onChange={(id) => explorer.choose({ end: id === NONE ? null : id })} />
    {rooms.length > 1 && <Pick label={t("Empieza en")} value={from && now.scenes[from] ? from : rooms[0]!.id} options={rooms} onChange={(id) => explorer.choose({ from: id === rooms[0]!.id ? null : id })} />}
    {searching ? <><p role="status">{t("Jugando…")} {states} {t("momentos distintos")}</p><button type="button" onClick={() => run("game.explore.stop")}>{t("Dejar de buscar")}</button></> : <button type="button" className="pce-studio-main" onClick={() => run("game.explore")}>{t(found ? "Volver a jugarla" : "Jugarla hasta el final")}</button>}
    {status === "failed" && <p role="alert">{t("No se ha podido jugar. Mira antes lo que rompe el juego.")} <small>{wrong}</small></p>}
    {found && !searching && <>
      {old && <p>{t("Has cambiado cosas desde entonces: puede que ya no sea así.")}</p>}
      <p role="status" data-finishable={String(found.finishable)}><b>{found.finishable === true ? `${t("Sí, se puede terminar.")} ${t("Pasos")}: ${found.path!.length}` : found.finishable === false ? t("No hay manera de llegar al final.") : found.finishable === "unknown" ? t("No ha encontrado el final en el tiempo que tenía.") : t("Lo ha probado todo. Sin saber cuál es el final, no puede decir si se llega.")}</b></p>
      {!found.complete && <><p>{t("No le ha dado tiempo a verlo todo: lo demás puede estar incompleto.")}</p><button type="button" onClick={() => run("game.explore", { longer: true })}>{t("Buscar durante más tiempo")}</button></>}
      {calls.length > 0 && <p>{t("Este juego usa código propio, que aquí no se ejecuta. Si algo depende de él, el resultado puede no ser exacto:")} {calls.join(", ")}</p>}
      {found.path && <details className="pce-studio-section"><summary>{t("El camino más corto")} ({found.path.length})</summary><p>{t("Pulsa un paso y la partida irá a ese momento.")}</p>{way(found.path)}</details>}
      {found.deadEnds.length > 0 && <details className="pce-studio-section" open><summary>{t("Sin salida")} ({found.deadEnds.length})</summary><p>{t("Después de esto ya no se puede terminar:")}</p>{found.deadEnds.map((steps, i) => <details key={i} className="pce-studio-section"><summary>{last(steps)}</summary>{way(steps, { deadEnd: i })}</details>)}</details>}
      {found.broken.length > 0 && <details className="pce-studio-section" open><summary>{t("Se queda colgado")} ({found.broken.length})</summary>{found.broken.map(({ path, message }, i) => <details key={i} className="pce-studio-section"><summary title={message}>{last(path)}</summary>{way(path, { broken: i })}</details>)}</details>}
      {(found.unseen.scenes.length > 0 || found.unseen.items.length > 0) && <p>{t(found.complete ? "Nadie llega a ver:" : "Todavía no ha visto:")} {[...found.unseen.scenes.map((id) => nameOf(rooms, id)), ...found.unseen.items.map((id) => nameOf(items, id))].join(", ")}</p>}
      {found.complete && found.finishable === true && !found.deadEnds.length && !found.broken.length && <p>{t("Haga lo que haga quien juegue, siempre puede llegar al final.")}</p>}
    </>}
  </details>;
}
