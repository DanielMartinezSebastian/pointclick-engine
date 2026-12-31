"use client";
// The game itself: its layers, everything that is written in it, its conversations, and playing any part of it. Whatever is changed is seen at once, and can be undone.
import { useMemo, useState, type ReactNode } from "react";
import { useDialogueStore, usePauseStore, useSpeechStore, useWorldStateStore } from "@pointclick-engine/engine-core";
import { childrenOf, found, HIDDEN, namesOf, pathOf, playable, readAt, type Child, type ContentTree, type Edits } from "../editor/content";
import { layerChange, LAYER_FIELDS, layersOf, type LayerKind, type LayerView } from "../editor/layers";
import { flagsOf } from "../editor/live";
import { Check, Colour, Range, single, Value, Written } from "./controls";
import { useLocale, useWords, type Word } from "./words";

/** What these windows work on. `run` gives an order of the editor by its name. */
export interface GameDesk { written: ContentTree; now: ContentTree; edits: Edits; sceneId: string; run: (id: string, args?: Record<string, unknown>) => void }
const KIND_NAMES: Record<LayerKind, Word> = { planes: "Planos", sprites: "Sprites", overlays: "Capas de imagen", lights: "Luces" };

export function LayersPanel({ written, edits, sceneId, run }: GameDesk) {
  const t = useWords(), [chosen, setChosen] = useState<string | null>(null), layers = useMemo(() => layersOf(written, edits, sceneId), [written, edits, sceneId]), layer = layers.find(({ path }) => path === chosen), ambient = readAt(written, pathOf("scenes", sceneId, "lighting", "ambient")) !== undefined;
  const set = (key: string, value: unknown) => { if (layer) run("content.set", layerChange(layer, key, value)); };
  if (!layers.length) return <p>{t("Esta sala no tiene capas propias.")}</p>;
  const row = (one: LayerView) => <li key={one.path} data-selected={one.path === chosen || undefined}>
    <button type="button" aria-pressed={one.path === chosen} onClick={() => setChosen(one.path === chosen ? null : one.path)}>{one.id}{one.changed ? " •" : ""}</button>
    <button type="button" aria-label={`${one.hidden ? t("Mostrar") : t("Ocultar")} ${one.id}`} aria-pressed={one.hidden} onClick={() => run("content.set", { path: `${one.path}/${HIDDEN}`, value: !one.hidden })}>{one.hidden ? "○" : "●"}</button>
    <button type="button" aria-label={`${t("Abrir como pieza")} ${one.id}`} title={t("Abrir como pieza")} disabled={!one.images.length || one.hidden} onClick={() => run("layers.open", { path: one.path })}>✎</button>
  </li>;
  const fields = layer && <div className="pce-studio-inner">{LAYER_FIELDS[layer.kind].filter(({ key }) => layer.values[key] !== null).map(({ key, label, kind, min = 0, max = 1, step = 1 }) => {
    const value = layer.values[key]; return kind === "check" ? <Check key={key} label={t(label)} value={Boolean(value)} onChange={(on) => set(key, on)} /> : kind === "colour" ? <Colour key={key} label={t(label)} value={String(value)} onChange={(hex) => set(key, hex)} /> : <Range key={key} label={t(label)} min={Math.min(min, Number(value))} max={Math.max(max, Number(value))} step={step} value={Number(value)} onChange={(n) => set(key, n)} />;
  })}{layer.conditional && <p>{t("Solo se ve cuando pasa algo en la partida.")}</p>}<div className="pce-studio-two"><button type="button" onClick={() => run("content.open", { path: layer.path })}>{t("Verlo todo")}</button><button type="button" disabled={!layer.changed} onClick={() => run("content.reset", { path: layer.path })}>{t("Como estaba")}</button></div></div>;
  return <>{(Object.keys(KIND_NAMES) as LayerKind[]).map((kind) => { const list = layers.filter((one) => one.kind === kind); return list.length > 0 && <details key={kind} className="pce-studio-section" open={kind === "planes"}><summary>{t(KIND_NAMES[kind])} ({list.length})</summary><ul>{list.map(row)}</ul>{layer?.kind === kind && fields}</details>; })}
    {ambient && <details className="pce-studio-section"><summary>{t("Luz de la sala")}</summary>{(["color", "intensity"] as const).map((key) => { const path = pathOf("scenes", sceneId, "lighting", "ambient", key), value = edits[path] ?? readAt(written, path); return key === "color" ? <Colour key={key} label={t("Color")} value={String(value)} onChange={(hex) => run("content.set", { path, value: hex })} /> : <Range key={key} label={t("Intensidad")} min={0} max={1} step={0.01} value={Number(value)} onChange={(n) => run("content.set", { path, value: n })} />; })}</details>}
  </>;
}

const ROOTS = { scenes: "Salas", items: "Objetos", dialogues: "Diálogos", texts: "Textos" } as const satisfies Record<keyof ContentTree, Word>;
/** Everything that is written in the game, one step at a time. */
export function ContentPanel({ written, now, edits, sceneId, run, path, onPath }: GameDesk & { path: string; onPath: (path: string) => void }) {
  const t = useWords(), [words, setWords] = useState(""), value = path === "" ? now : readAt(now, path), names = namesOf(path), results = useMemo(() => (words.trim() ? found(now, words) : []), [now, words]), changes = Object.entries(edits);
  const row = (child: Child, whole = false): ReactNode => {
    const one = whole ? readAt(now, child.path) : (child.value ?? readAt(now, child.path)), changed = changes.some(([at]) => at === child.path || at.startsWith(`${child.path}/`)), name = whole ? child.path : path === "" ? t(ROOTS[child.name as keyof ContentTree]) : child.name;
    return <li key={child.path} data-changed={changed || undefined}>
      {single(one) ? <><span title={child.path}>{name}</span>{one === null ? <i>null</i> : <Value label={child.path} value={one} onChange={(next) => run("content.set", { path: child.path, value: next })} />}</> : <button type="button" title={child.path} onClick={() => { setWords(""); onPath(child.path); }}><span>{name}</span><small>{child.size ?? ""} ›</small></button>}
    </li>;
  };
  return <>
    <input type="search" aria-label={t("Buscar en todo el juego")} placeholder={t("Buscar en todo el juego")} value={words} onChange={(e) => setWords(e.target.value)} />
    {words.trim() ? <ul className="pce-studio-tree" aria-label={t("Lo encontrado")}>{results.map((child) => row(child, true))}{!results.length && <li><i>{t("No hay nada con eso.")}</i></li>}</ul> : <>
      <nav className="pce-studio-path" aria-label={t("Dónde estás")}><button type="button" onClick={() => onPath("")}>{t("Todo")}</button>{names.map((name, i) => <button key={i} type="button" aria-current={i === names.length - 1 || undefined} onClick={() => onPath(pathOf(...names.slice(0, i + 1)))}>{i === 0 ? t(ROOTS[name as keyof ContentTree] ?? name) : name}</button>)}</nav>
      {path === "" && <button type="button" onClick={() => onPath(pathOf("scenes", sceneId))}>{t("Ir a la sala que se ve")}</button>}
      {playable(value) && <button type="button" onClick={() => run("play.at", { path })}>▶ {t("Reproducir esto")}</button>}
      <ul className="pce-studio-tree" aria-label={t("Contenido")}>{childrenOf(value, path).map((child) => row(child))}{value === undefined && <li><i>{t("Ya no está.")}</i></li>}</ul>
      {names.length > 2 && !path.startsWith("texts/") && typeof readAt(written, `${path}/id`) === "string" && <button type="button" onClick={() => { run("content.set", { path: `${path}/${HIDDEN}`, value: true }); onPath(pathOf(...names.slice(0, -1))); }}>{t("Quitarlo del juego")}</button>}
    </>}
    {changes.length > 0 && <details className="pce-studio-section"><summary>{t("Cambios")} ({changes.length})</summary><ul className="pce-studio-tree">{changes.map(([at, next]) => <li key={at}><button type="button" title={at} onClick={() => { setWords(""); onPath(pathOf(...namesOf(at).slice(0, -1))); }}><span>{at}</span><small>{JSON.stringify(next)?.slice(0, 24)}</small></button><button type="button" aria-label={`${t("Como estaba")}: ${at}`} onClick={() => run("content.reset", { path: at })}>×</button></li>)}</ul><button type="button" onClick={() => run("content.reset", {})}>{t("Quitar todos los cambios")}</button></details>}
  </>;
}

interface Node { id: string; speaker?: string; line?: string; next?: string; choices?: { text: string; next?: string }[] }
/** The conversations, with their words, to be read, changed and heard. */
export function DialoguesPanel({ now, run }: GameDesk) {
  const t = useWords(), ids = Object.keys(now.dialogues), [id, setId] = useState(ids[0] ?? ""), locale = useLocale(), playing = useDialogueStore((s) => (s.activeDialogueId === id ? s.nodeId : null)), dialogue = now.dialogues[id] as { start: string; nodes: Node[] } | undefined, texts = now.texts[locale] ?? {};
  if (!ids.length) return <p>{t("Este juego no tiene conversaciones.")}</p>;
  const text = (key: string | undefined) => key !== undefined && <Written label={key} value={texts[key] ?? key} long onChange={(value) => run("content.set", { path: pathOf("texts", locale, key), value })} />;
  return <>
    <label className="pce-studio-pick"><span>{t("Diálogo")}</span><select aria-label={t("Diálogo")} value={id} onChange={(e) => setId(e.target.value)}>{ids.map((one) => <option key={one}>{one}</option>)}</select></label>
    <button type="button" onClick={() => run("play.dialogue", { id })}>▶ {t("Reproducirlo entero")}</button>
    <ol className="pce-studio-nodes">{dialogue?.nodes.map((node) => <li key={node.id} data-selected={playing === node.id || undefined}>
      <header><b>{node.speaker ?? "—"}</b><small>{node.id}{node.next ? ` → ${node.next}` : ""}</small><button type="button" aria-label={`${t("Reproducir desde aquí")}: ${node.id}`} onClick={() => run("play.dialogue", { id, node: node.id })}>▶</button></header>
      {text(node.line)}{node.choices?.map((choice, i) => <div key={i} className="pce-studio-choice"><small>{i + 1}{choice.next ? ` → ${choice.next}` : ""}</small>{text(choice.text)}</div>)}
    </li>)}</ol>
  </>;
}

/** Any scene of the game: what happens on entering, what each thing does, and the flags that decide it. */
export function PlayPanel({ now, sceneId, run }: GameDesk) {
  const t = useWords(), paused = usePauseStore((s) => s.paused), flags = useWorldStateStore((s) => s.flags), line = useSpeechStore((s) => (s.visible ? s.text : "")), [words, setWords] = useState(""), known = useMemo(() => [...new Set([...flagsOf(now), ...Object.keys(flags)])].sort(), [now, flags]), room = pathOf("scenes", sceneId);
  const scripts = (path: string, name: string) => { const list = readAt(now, path); return Array.isArray(list) ? list.map((branch: { when?: unknown }, i) => <li key={`${path} ${i}`}><button type="button" title={branch.when ? JSON.stringify(branch.when) : undefined} onClick={() => run("play.at", { path, branch: i })}>▶ {name}{list.length > 1 ? ` ${i + 1}` : ""}{branch.when ? " ?" : ""}</button></li>) : []; };
  const things = childrenOf(readAt(now, `${room}/hotspots`), `${room}/hotspots`), people = childrenOf(readAt(now, `${room}/npcs`), `${room}/npcs`), enter = scripts(`${room}/onEnter`, t("Al entrar")), shown = known.filter((name) => name.toLowerCase().includes(words.trim().toLowerCase()));
  return <>
    <div className="pce-studio-two"><button type="button" onClick={() => run("play.pause")}>{paused ? `▶ ${t("Seguir")}` : `Ⅱ ${t("Pausa")}`}</button><button type="button" onClick={() => run("play.stop")}>■ {t("Parar lo que suena")}</button></div>
    {line && <p>«{line}»</p>}
    {enter.length > 0 && <details className="pce-studio-section" open><summary>{t("Al entrar en la sala")}</summary><ul className="pce-studio-plays">{enter}</ul></details>}
    <details className="pce-studio-section"><summary>{t("Lo que hace cada cosa")}</summary>{[...things, ...people].map((thing) => { const verbs = childrenOf(readAt(now, `${thing.path}/verbs`), `${thing.path}/verbs`); return verbs.length > 0 && <div key={thing.path}><h3>{thing.name}</h3><ul className="pce-studio-plays">{verbs.flatMap((verb) => scripts(verb.path, verb.name))}</ul></div>; })}</details>
    <p>{t("Con «?», solo pasa en la partida si se cumple algo: pon el ratón encima para verlo.")}</p>
    <details className="pce-studio-section"><summary>{t("Banderas de la partida")} ({known.length})</summary><input type="search" aria-label={t("Buscar una bandera")} placeholder={t("Buscar una bandera")} value={words} onChange={(e) => setWords(e.target.value)} />
      <ul className="pce-studio-tree">{shown.slice(0, 80).map((name) => { const value = flags[name]; return <li key={name}><span title={name}>{name}</span>{typeof value === "number" || typeof value === "string" ? <Value label={name} value={value} onChange={(next) => run("play.flag", { name, value: next })} /> : <input type="checkbox" aria-label={name} checked={value === true} onChange={(e) => run("play.flag", { name, value: e.target.checked })} />}</li>; })}</ul></details>
  </>;
}
