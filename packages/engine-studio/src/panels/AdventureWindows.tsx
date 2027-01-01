"use client";
// Making an adventure: the room and what there is in it, the conversations, what is carried, and what is still wrong.
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { useDialogueStore, type Action, type Condition, type DialogueNode, type SceneModel } from "@pointclick-engine/engine-core";
import { kitOf, missingTexts, nameOf, SHAPES, THING_NAMES, wordsOf } from "../editor/adventureCommands";
import { issuesOf, namesOf, pathOf, readAt, type ContentTree, type Edits } from "../editor/content";
import { charactersOf, MAKEABLE, phrased } from "../editor/making";
import { SINGLE, thingsOf, THING_KINDS, type Thing } from "../editor/room";
import { hasVolume } from "../editor/space";
import { reachIssues } from "../editor/reach";
import { measured } from "../stage/glb";
import type { WorkView } from "../editor/view";
import { Check, Colour, Pick, Range, Value, Written } from "./controls";
import { COLOURS, thingEntries } from "./RoomLayer";
import { namesIn, Script, When, type MakingDesk } from "./StoryWindow";
import { useLocale, useWords, type Word } from "./words";

type Entry = Record<string, unknown>;
const FACING: readonly (readonly [string, Word])[] = [["south", "Hacia ti"], ["north", "Hacia el fondo"], ["west", "A la izquierda"], ["east", "A la derecha"]];
/** Never: somebody that is drawn by a piece of the room, and not by a character. */
const NEVER = JSON.stringify({ any: [] });

export function RoomPanel({ desk, view, setView, people }: { desk: MakingDesk; view: WorkView; setView: (patch: Partial<WorkView>) => void; /** Characters that the game has. */ people: readonly { id: string; label: string }[] }) {
  const t = useWords(), locale = useLocale(), { now, sceneId, run, write } = desk, scene = now.scenes[sceneId], things = useMemo(() => (scene ? thingsOf(now, sceneId, kitOf(now, sceneId)) : []), [now, scene, sceneId]), chosen = things.find(({ path, kind }) => path === view.thing || (kind === "camera" && view.thing === `${path}/target`)), volume = hasVolume(scene); if (!scene) return null;
  const title = (thing: Thing) => (SINGLE.includes(thing.kind) ? t(THING_NAMES[thing.kind]) : nameOf(now, thing, locale));
  return <>
    <Check label={t("Editar la sala con el ratón")} value={view.room} onChange={(on) => run("room.edit", { on })} />
    <Check label={t("Ver en 3D")} value={view.space !== null} onChange={(on) => run("space.open", { on })} />
    {view.room && !view.space && !volume && <p>{t("Arrastra lo que quieras mover. Doble clic: qué pasa con ello. Con Alt, lo que hay debajo.")}</p>}
    <label className="pce-studio-pick"><span>{t("Se llama")}</span><Written label={t("Nombre de la sala")} value={wordsOf(now, scene.label, locale)} onChange={(text) => write(phrased(now, String(scene.label), text, locale))} /></label>
    <div className="pce-studio-two"><button type="button" onClick={() => run("room.new")}>＋ {t("Nueva sala")}</button><button type="button" onClick={() => run("room.new3d")}>＋ {t("Nueva sala 3D")}</button></div>
    {!volume && <button type="button" onClick={() => run("room.background")}>{t("Cambiar el fondo")}</button>}
    <Pick label={t("Añadir")} value="" first={t("Elige qué…")} options={[...SHAPES.map(([shape, label]) => ({ id: `shape.${shape}`, label: t(label) })), ...MAKEABLE.filter((kind) => !volume || (kind !== "overlays" && kind !== "planes")).filter((kind) => kind !== "initialItems" || Object.keys(now.items).length > 0).filter((kind) => kind !== "transitions" || Object.keys(now.scenes).length > 1).map((kind) => ({ id: kind, label: t(THING_NAMES[kind]) }))].sort((a, b) => Number(b.id === "hotspots") - Number(a.id === "hotspots") || Number(a.id.startsWith("shape.")) - Number(b.id.startsWith("shape.")))} onChange={(kind) => { if (kind) run(kind.startsWith("shape.") ? `things.${kind}` : `things.add.${kind}`); }} />
    {!things.some(({ kind }) => kind === "floor") && <button type="button" onClick={() => run("room.floor")}>{t("Dibujar el suelo")}</button>}
    {chosen && <div className="pce-studio-inner" data-testid="room-thing"><b style={{ color: COLOURS[chosen.kind] }}>{title(chosen)}</b><small>{t(THING_NAMES[chosen.kind])}</small><ThingFields key={chosen.path} desk={desk} thing={chosen} people={people} /></div>}
    <ul className="pce-studio-things" aria-label={t("Lo que hay en la sala")}>{THING_KINDS.flatMap((kind) => things.filter((one) => one.kind === kind)).map((thing) => <li key={thing.path} data-selected={thing.path === view.thing || undefined} onContextMenu={(e) => { setView({ thing: thing.path, room: true }); desk.menu(e, title(thing), thingEntries(now, thing, [], locale, t)); }}>
      <button type="button" aria-pressed={thing.path === view.thing} onClick={() => setView({ thing: thing.path === view.thing ? null : thing.path, room: true })}><i style={{ background: COLOURS[thing.kind] }} aria-hidden /><span>{title(thing)}</span><small>{SINGLE.includes(thing.kind) ? "" : t(THING_NAMES[thing.kind])}</small></button>
      {!SINGLE.includes(thing.kind) && <button type="button" aria-label={`${t("Quitar")} ${title(thing)}`} onClick={() => run("things.remove", { id: thing.path })}>×</button>}
    </li>)}</ul>
  </>;
}

const without = <T extends object, K extends keyof T>(value: T, key: K): Omit<T, K> => { const { [key]: _, ...rest } = value; return rest; };
/** What can be said of one thing of the room. What has no control here is in «Contenido». */
function ThingFields({ desk, thing, people }: { desk: MakingDesk; thing: Thing; people: readonly { id: string; label: string }[] }): ReactNode {
  const t = useWords(), locale = useLocale(), { now, run, write, bring } = desk, { path, kind } = thing, one = readAt(now, path) as Entry, room = namesOf(path)[1]!, set = (key: string, value: unknown) => write([[`${path}/${key}`, value]]), take = (key: string) => { const { [key]: _, ...rest } = one; write([[path, rest]]); }, optional = (key: string, value: unknown) => (value === undefined || value === "" ? take(key) : set(key, value));
  const say = (key: string) => <label className="pce-studio-pick"><span>{t("Se llama")}</span><Written label={t("Nombre")} value={wordsOf(now, one[key], locale)} onChange={(text) => write(phrased(now, String(one[key]), text, locale))} /></label>;
  const when = (key: string) => <><p>{t("Cuándo está")}</p><When now={now} when={one[key] as Condition | undefined} onWhen={(next) => optional(key, next)} /></>, number = (key: string, label: Word, min: number, max: number, step: number, unsaid = 0) => <Range label={t(label)} min={min} max={max} step={step} value={Number(readAt(one, key) ?? unsaid)} onChange={(n) => set(key, n)} />;
  const story = <button type="button" onClick={() => run("things.story", { id: path })}>{t("Qué pasa con ello")} →</button>, facing = (key: string, label: Word) => <Pick label={t(label)} value={String(one[key] ?? "")} first="—" options={FACING.map(([id, word]) => ({ id, label: t(word) }))} onChange={(id) => optional(key, id)} />, more = <button type="button" className="pce-studio-slight" onClick={() => run("content.open", { path })}>{t("Verlo todo")}</button>;
  const going = <button type="button" onClick={() => (thing.approach ? run("things.approach", { id: path, at: null }) : run("things.approach", { id: path, at: [Math.round(thing.spot[0]), Math.round(thing.box.y + thing.box.height + 4)] }))}>{t(thing.approach ? "Usarlo desde donde se esté" : "Acercarse antes de usarlo")}</button>;
  /** Three numbers in a row. */
  const three = (key: string, label: Word, unsaid: readonly number[] = [0, 0, 0]) => <div className="pce-studio-triple"><span>{t(label)}</span><Value label={t(label)} value={(readAt(one, key) as number[] | undefined) ?? unsaid} onChange={(next) => set(key, next)} /></div>;
  switch (kind) {
    case "models": { const model = one as unknown as SceneModel; return <>{!model.src && <><Pick label={t("Forma")} value={model.shape ?? "box"} options={SHAPES.map(([id, label]) => ({ id, label: t(label) }))} onChange={(id) => set("shape", id)} /><Colour label={t("Color")} value={model.color ?? "#8b93a8"} onChange={(hex) => set("color", hex)} /></>}
      {three("position", "Sitio (x, y, z)")}{three("rotation", "Giro (x, y, z)")}{model.src ? typeof (model.scale ?? 1) === "number" ? number("scale", "Escala", 0.01, Math.max(4, Math.ceil(Number(model.scale ?? 1) * 2)), 0.01, 1) : three("scale", "Escala", [1, 1, 1]) : three("size", "Medida (x, y, z)", [1, 1, 1])}
      {model.src && <label className="pce-studio-pick"><span>{t("Animación")}</span><Written label={t("Animación")} value={model.animation ?? ""} onChange={(name) => optional("animation", name)} /></label>}
      <Check label={t("Cierra el paso")} value={Boolean(model.solid) && !model.climb} onChange={(on) => write([[path, { ...without(model, "climb"), solid: on }]])} />{model.src && Array.isArray(model.solid) && <button type="button" onClick={() => void measured(desk.see(model.src), 1.8 / (typeof model.scale === "number" ? model.scale : 1)).then(({ solid }) => set("solid", solid), () => undefined)}>{t("Calcular otra vez por dónde cierra el paso")}</button>}
      <Check label={t("Se puede subir encima")} value={Boolean(model.climb)} onChange={(on) => optional("climb", on || undefined)} /><Check label={t("Da sombra")} value={model.castShadow !== false} onChange={(on) => optional("castShadow", on ? undefined : false)} /><button type="button" onClick={() => run("models.touch", { id: path })}>{t("Que se pueda tocar")}</button>{model.src && <button type="button" onClick={() => run("models.person", { id: path })}>{t("Que sea un personaje")}</button>}{when("when")}{more}</>; }
    case "camera": return <><p>{t("Arrastra el fondo para girar; con el botón central, para moverte; la rueda acerca. Arrastra las flechas de lo elegido para moverlo.")}</p><button type="button" onClick={() => run("room.camera.here")}>{t("Poner aquí la cámara del juego")}</button><button type="button" onClick={() => run("space.view.game")}>{t("La cámara del juego")}</button>{three("position", "Sitio (x, y, z)")}{three("target", "Mira a (x, y, z)")}{number("fov", "Campo de visión", 15, 90, 1, 42)}
      {(["x", "z"] as const).map((axis) => <Range key={axis} label={t(axis === "x" ? "Sigue al personaje a los lados" : "Sigue al personaje en profundidad")} min={0} max={20} step={0.5} value={Number(readAt(one, `follow/${axis}`) ?? 0)} onChange={(n) => set("follow", { ...(one.follow as object | undefined), [axis]: n })} />)}</>;
    case "hotspots": return <>{say("label")}{story}{going}{thing.approach && facing("approachFacing", "Al llegar, mira")}<Check label={t("También se usa andando hacia ello")} value={Boolean(one.walkInto)} onChange={(on) => optional("walkInto", on || undefined)} />{when("visibleWhen")}{more}</>;
    case "npcs": { const talks = Object.keys(now.dialogues), known = [...people, ...charactersOf(now).filter((id) => !people.some((other) => other.id === id)).map((id) => ({ id, label: id }))]; return <>{say("name")}{story}<Pick label={t("Aspecto")} value={String(one.characterId)} options={known} onChange={(id) => set("characterId", id)} />{now.characters?.[String(one.characterId)] !== undefined && <button type="button" className="pce-studio-slight" onClick={() => run("characters.open", { id: one.characterId })}>{t("Cómo es y qué sabe hacer")} →</button>}{facing("facing", "Mira")}<Pick label={t("Conversación")} value={String(one.dialogueId ?? "")} first="—" options={talks.map((id) => ({ id, label: id }))} onChange={(id) => optional("dialogueId", id)} />{one.dialogueId === undefined && <button type="button" onClick={() => run("dialogue.new", { who: thing.id, room })}>＋ {t("Nueva conversación")}</button>}
      <Check label={t("Lo dibuja una pieza de la sala")} value={JSON.stringify(one.drawnWhen) === NEVER} onChange={(on) => optional("drawnWhen", on ? { any: [] } : undefined)} />{when("visibleWhen")}{more}</>; }
    case "transitions": return <><Pick label={t("Lleva a")} value={String(one.targetSceneId)} options={namesIn(now, "scenes", locale)} onChange={(id) => set("targetSceneId", id)} /><button type="button" onClick={() => { run(`game.room.${String(one.targetSceneId)}`); desk.aim(`${path}/spawnPosition`); }}>⌖ {t(one.spawnPosition ? "Cambiar dónde se aparece" : "Marcar dónde se aparece")}</button>{when("when")}{more}</>;
    case "initialItems": { const { item } = one as { item: { itemId: string; canPickup: boolean } }; return <><Pick label={t("Objeto")} value={item.itemId} options={namesIn(now, "items", locale)} onChange={(id) => { const { name, spriteUrl } = now.items[id] as { name: string; spriteUrl: string }; write([[`${path}/item`, { ...item, itemId: id, name, spriteUrl }]]); }} /><Check label={t("Se puede coger")} value={item.canPickup} onChange={(on) => set("item/canPickup", on)} />{when("when")}</>; }
    case "lights": return <><Colour label={t("Color")} value={String(one.color)} onChange={(hex) => set("color", hex)} />{number("intensity", "Intensidad", 0, 4, 0.05)}{number("radius", "Alcance", 0.5, 40, 0.1)}<Pick label={t("Carácter")} value={String(one.profile ?? "steady")} options={([["steady", "Fija"], ["bulb", "Bombilla"], ["flame", "Llama"], ["led", "Led"], ["storm", "Tormenta"]] as const).map(([id, word]) => ({ id, label: t(word) }))} onChange={(id) => set("profile", id)} />{when("when")}{more}</>;
    case "particles": return <><Pick label={t("Tipo")} value={String(one.kind)} options={([["dust", "Polvo"], ["embers", "Ascuas"], ["fireflies", "Luciérnagas"]] as const).map(([id, word]) => ({ id, label: t(word) }))} onChange={(id) => set("kind", id)} /><Colour label={t("Color")} value={String(one.color)} onChange={(hex) => set("color", hex)} />{number("count", "Cuántas", 0, 128, 1)}{number("size", "Tamaño", 0.02, 0.4, 0.01)}{number("speed", "Velocidad", 0, 3, 0.05)}{number("opacity", "Opacidad", 0, 1, 0.05)}</>;
    case "areas": return <>{story}<Check label={t("No se puede pisar")} value={Boolean(one.blocked)} onChange={(on) => optional("blocked", on || undefined)} />{when("when")}{more}</>;
    case "overlays": case "planes": return <><button type="button" onClick={() => void bring("image").then((url) => { if (url) set("image", url); })}>{t("Cambiar la imagen")}</button>{kind === "planes" && <>{number("depth", "Profundidad (paralaje)", -0.95, 3, 0.01)}{number("baseZ", "Línea de suelo", -30, 40, 0.1)}</>}{when("when")}{more}</>;
    case "walls": return <>{when("when")}</>;
    case "floor": return <><p>{t("Arrastra las esquinas. Los puntos huecos añaden otras.")}</p><button type="button" onClick={() => run("things.add.holes")}>＋ {t("Hueco del suelo")}</button></>;
    default: return null;
  }
}

/** The conversations, line by line: their words, who says them, what can be answered and where each answer leads. */
export function DialoguesPanel({ desk, id: asked, onId }: { desk: MakingDesk; id: string | null; onId: (id: string) => void }) {
  const t = useWords(), locale = useLocale(), { now, sceneId, run, write } = desk, ids = Object.keys(now.dialogues), id = asked && ids.includes(asked) ? asked : ids[0] ?? "", playing = useDialogueStore((s) => (s.activeDialogueId === id ? s.nodeId : null)), [open, setOpen] = useState<string | null>(null), dialogue = now.dialogues[id] as unknown as { start: string; nodes: DialogueNode[] } | undefined;
  const everybody = Object.values(now.scenes).flatMap((scene) => (scene.npcs ?? []) as { id: string; name: string }[]), voices = [...new Map([["player", t("Quien se maneja")], ...everybody.map((one) => [one.id, wordsOf(now, one.name, locale) || one.id] as const), ...(dialogue?.nodes ?? []).flatMap(({ speaker }) => (speaker && speaker !== "player" && !everybody.some((one) => one.id === speaker) ? [[speaker, speaker] as const] : []))]).entries()].map(([one, label]) => ({ id: one, label }));
  const fresh = <button type="button" onClick={() => run("dialogue.new")}>＋ {t("Nueva conversación")}</button>; if (!dialogue) return <><p>{t("Este juego no tiene conversaciones.")}</p>{fresh}</>;
  const text = (key: string | undefined) => key !== undefined && <Written label={key} value={wordsOf(now, key, locale)} long onChange={(value) => write(phrased(now, key, value, locale))} />, lineOf = (node: DialogueNode) => { const words = wordsOf(now, node.line, locale) || `(${node.id})`; return words.length > 30 ? `${words.slice(0, 29)}…` : words; };
  const change = (node: DialogueNode, patch: Partial<DialogueNode>) => { const next = { ...node, ...patch } as Entry; for (const [key, value] of Object.entries(next)) if (value === undefined) delete next[key]; write([[pathOf("dialogues", id, "nodes", node.id), next]]); };
  const leads = (label: string, value: string | undefined, set: (to: string | undefined) => void) => <Pick label={label} value={value ?? ""} first={t("Se acaba")} options={dialogue.nodes.map((node) => ({ id: node.id, label: lineOf(node) }))} onChange={(to) => set(to || undefined)} />;
  return <>
    <label className="pce-studio-pick"><span>{t("Diálogo")}</span><select aria-label={t("Diálogo")} value={id} onChange={(e) => onId(e.target.value)}>{ids.map((one) => <option key={one}>{one}</option>)}</select></label>
    <div className="pce-studio-two"><button type="button" onClick={() => run("play.dialogue", { id })}>▶ {t("Reproducirlo entero")}</button>{fresh}</div>
    <ol className="pce-studio-nodes">{dialogue.nodes.map((node) => { const shown = open === `${id} ${node.id}`; return <li key={node.id} data-selected={playing === node.id || undefined}>
      <header><select aria-label={`${t("Quién habla")}: ${node.id}`} value={node.speaker ?? ""} onChange={(e) => change(node, { speaker: e.target.value || undefined })}>{!node.speaker && <option value="">—</option>}{voices.map((one) => <option key={one.id} value={one.id}>{one.label}</option>)}</select><small>{node.id === dialogue.start ? t("Empieza aquí") : ""}</small><button type="button" aria-label={`${t("Reproducir desde aquí")}: ${node.id}`} onClick={() => run("play.dialogue", { id, node: node.id })}>▶</button><button type="button" aria-label={`${t("Más")}: ${node.id}`} aria-expanded={shown} onClick={() => setOpen(shown ? null : `${id} ${node.id}`)}>⋯</button><button type="button" aria-label={`${t("Quitar la frase")}: ${node.id}`} onClick={() => run("dialogue.cut", { id, node: node.id })}>×</button></header>
      {text(node.line)}
      {node.choices?.map((choice, i) => { const swap = (next: typeof choice | null) => change(node, { choices: node.choices!.flatMap((one, j) => (i !== j ? [one] : next ? [next] : [])) }), tidy = (patch: Partial<typeof choice>) => { const next = { ...choice, ...patch } as Entry; for (const [key, value] of Object.entries(next)) if (value === undefined) delete next[key]; swap(next as unknown as typeof choice); }; return <div key={i} className="pce-studio-choice"><header><small>{t("Respuesta")} {i + 1}</small><button type="button" aria-label={t("Quitar la respuesta")} onClick={() => swap(null)}>×</button></header>
        {text(choice.text)}{leads(t("Lleva a"), choice.next, (next) => tidy({ next }))}<button type="button" className="pce-studio-slight" onClick={() => run("dialogue.line", { id, after: node.id, choice: i })}>＋ {t("Escribir lo que le contestan")}</button>
        {shown && <><Check label={t("Solo se puede elegir una vez")} value={Boolean(choice.once)} onChange={(once) => tidy({ once: once || undefined })} /><When now={now} when={choice.when} onWhen={(when) => tidy({ when })} /></>}</div>; })}
      {!node.choices?.length && leads(t("Después"), node.next, (next) => change(node, { next }))}
      <div className="pce-studio-two"><button type="button" onClick={() => run("dialogue.line", { id, after: node.id })}>＋ {t("Otra frase")}</button><button type="button" onClick={() => run("dialogue.answer", { id, node: node.id })}>＋ {t("Respuesta")}</button></div>
      {shown && <><p>{t("Al decirlo, además:")}</p><Script desk={desk} script={node.do ?? []} room={sceneId} line={`${id}.${node.id}`} path={pathOf("dialogues", id, "nodes", node.id, "do")} save={(script: Action[], more) => { const next = { ...node, do: script } as Entry; if (!script.length) delete next.do; write([...(more ?? []), [pathOf("dialogues", id, "nodes", node.id), next]]); }} /></>}
    </li>; })}</ol>
    <button type="button" className="pce-studio-slight" onClick={() => run("dialogue.remove", { id })}>{t("Quitar esta conversación")}</button>
  </>;
}

/** What is carried. */
export function ItemsPanel({ desk, id: asked, onId }: { desk: MakingDesk; id: string | null; onId: (id: string) => void }) {
  const t = useWords(), locale = useLocale(), { now, run, write, see } = desk, all = namesIn(now, "items", locale), id = asked && now.items[asked] ? asked : all[0]?.id, item = id ? now.items[id] : undefined;
  return <>
    <button type="button" className="pce-studio-main" onClick={() => run("items.new")}>{t("Nuevo objeto para llevar")}</button>
    <ul className="pce-studio-items" aria-label={t("Objetos")}>{all.map((one) => <li key={one.id}><button type="button" aria-pressed={one.id === id} title={one.id} onClick={() => onId(one.id)}><img alt="" src={see(now.items[one.id]!.spriteUrl)} /><span>{one.label}</span></button></li>)}</ul>
    {item && id && <div className="pce-studio-inner">
      <label className="pce-studio-pick"><span>{t("Se llama")}</span><Written label={t("Nombre del objeto")} value={wordsOf(now, item.name, locale)} onChange={(text) => write(now.texts[locale]?.[String(item.name)] === undefined && !String(item.name).includes(".") ? [[pathOf("items", id, "name"), text]] : phrased(now, String(item.name), text, locale))} /></label>
      <button type="button" onClick={() => run("items.picture", { id })}>{t("Cambiar la imagen")}</button>
      <button type="button" onClick={() => run("story.open", { path: pathOf("items", id) })}>{t("Qué pasa con ello")} →</button>
      <div className="pce-studio-two"><button type="button" onClick={() => run("things.add.initialItems", { item: id })}>{t("Dejarlo en la sala")}</button><button type="button" onClick={() => run(`game.item.${id}`)}>{t("Dármelo")}</button></div>
      <button type="button" className="pce-studio-slight" onClick={() => run("items.remove", { id })}>{t("Quitarlo del juego")}</button>
    </div>}
  </>;
}

/** The commonest ones, for whoever makes the game in Spanish. The rest are read as the engine says them. */
const SAID: Readonly<Record<string, (name: string) => string>> = {
  "out-of-reach": (name) => `No se puede llegar hasta «${name}» desde donde empieza la sala.`, "walked-through": (name) => `Quien anda atraviesa «${name}»: no cierra el paso.`, "hides-player": (name) => `«${name}» tapa al personaje en buena parte del suelo.`,
  "unreachable-scene": () => "Nadie puede llegar a esta sala.", "unused-item": () => "Nadie da este objeto, ni está en ninguna sala.", "unreachable-dialogue-node": () => "Nadie llega a oír esta frase.", "flag-never-set": (name) => `Se mira si ha pasado «${name}», pero nada hace que pase.`, "flag-never-read": (name) => `Se recuerda «${name}», pero nadie lo mira.`, "spawn-outside-walkable": () => "Se aparece fuera del suelo.",
  "no-walk-clip": (name) => `«${name}» no tiene movimiento para andar: se desliza.`, "missing-text": (name) => `Falta escribir «${name}» en algún idioma.`, "unknown-dialog-key": (name) => `«${name}» no está escrito.`, "unknown-item": (name) => `No hay ningún objeto «${name}».`, "unknown-scene": (name) => `No hay ninguna sala «${name}».`, "unknown-dialogue": (name) => `No hay ninguna conversación «${name}».`, "unknown-dialogue-node": (name) => `Lleva a una frase que no está: «${name}».`, "unknown-verb": (name) => `El juego no tiene el verbo «${name}».`, "dialogue-dead-end": () => "Una respuesta no lleva a ninguna parte.",
};
/** What is wrong, and where. */
export function CheckPanel({ desk, written, edits }: { desk: MakingDesk; written: ContentTree; edits: Edits }) {
  const t = useWords(), spanish = useLocale().startsWith("es"), said = (code: string, message: string) => (spanish && SAID[code]?.(/"([^"]*)"/.exec(message)?.[1] ?? "")) || message, later = useDeferredValue(desk.now), walked = useMemo(() => reachIssues(later), [later]), issues = useMemo(() => [...issuesOf(written, edits), ...walked, ...missingTexts(desk.now)], [written, edits, walked, desk.now]);
  /** From how the checks say it to a path: `scene:hall > hotspot:door > verbs.use[0]`. */
  const pathIn = (where: string) => { if (/^(scenes|items|dialogues|characters)\//.test(where)) return where; const [first, second] = where.split(" > "), [kind, id] = first!.split(":"), KIND: Record<string, string> = { hotspot: "hotspots", npc: "npcs", transition: "transitions", overlay: "overlays", plane: "planes", model: "models", node: "nodes" }, [inner, name] = (second ?? "").split(":"); const base = pathOf(`${kind}s`, id ?? ""), deep = KIND[inner!] && name ? `${base}/${pathOf(KIND[inner!]!, name)}` : base; return readAt(desk.now, deep) !== undefined ? deep : readAt(desk.now, base) !== undefined ? base : null; };
  if (!issues.length) return <p>{t("Todo está en su sitio.")}</p>;
  return <>{(["error", "warning"] as const).map((severity) => { const list = issues.filter((one) => one.severity === severity); return list.length > 0 && <details key={severity} className="pce-studio-section" open><summary>{t(severity === "error" ? "Rompe el juego" : "Conviene mirarlo")} ({list.length})</summary><ul className="pce-studio-issues">{list.slice(0, 80).map(({ where, message, code }, i) => { const path = pathIn(where); return <li key={i} data-code={code}><span title={message}>{said(code, message)}</span><small>{where}</small>{path && <button type="button" onClick={() => run(path)}>{t("Ir")}</button>}</li>; })}</ul></details>; })}</>;
  function run(path: string) { const [root, id, kind] = namesOf(path); if (root === "scenes" && id !== desk.sceneId) desk.run(`game.room.${id}`); if (root === "dialogues") desk.run("content.open", { path }); else if (root === "characters") desk.run("characters.open", { id }); else if (kind === "hotspots" || kind === "npcs" || root === "items" || !kind) desk.run("story.open", { path }); else desk.run("things.select", { id: path }); }
}
