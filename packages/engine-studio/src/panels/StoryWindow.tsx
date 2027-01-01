"use client";
// What happens in the game, without writing code: for each thing, what is done with it, when, and what comes of it.
import { useState, type ReactNode } from "react";
import type { Action, Branch, Condition, GameVec3 } from "@pointclick-engine/engine-core";
import { flagsOf } from "../editor/live";
import { kitOf, nameOf, wordsOf } from "../editor/adventureCommands";
import { namesOf, pathOf, readAt, type ContentTree } from "../editor/content";
import { freeKey, phrased } from "../editor/making";
import { thingsOf, type Change } from "../editor/room";
import { gesturesOf } from "../editor/cast";
import { conditionOf, orderOf, ORDERS, slotsOf, speakersOf, storyChange, testsOf, verbsOf, type Order, type Slot, type StoryField, type Test } from "../editor/story";
import type { OpenMenu } from "./ContextMenu";
import { Check, Measure, Pick, Written } from "./controls";
import { useLocale, useWords, type Word } from "./words";

/** What the windows that make an adventure work on. */
export interface MakingDesk {
  now: ContentTree;
  sceneId: string;
  /** Gives an order of the editor by its name. */
  run: (id: string, args?: Record<string, unknown>) => void;
  /** Writes several things that are one. */
  write: (changes: readonly Change[]) => void;
  /** A file that the person chooses, as an address to be written; `null`, none. */
  bring: (what: "image" | "audio") => Promise<string | null>;
  /** Where the page finds what is at an address of the studio. */
  see: (url: unknown) => string;
  /** What the right button opens. */
  menu: OpenMenu;
  /** Asks for a place: the next click in the room is written at that path. */
  aim: (path: string) => void;
}
export const namesIn = (tree: ContentTree, kind: "items" | "scenes", locale: string) => Object.values(tree[kind]).map((one) => ({ id: String(one.id), label: wordsOf(tree, one.name ?? one.label, locale) || String(one.id) }));
const FACINGS: Record<string, Word> = { north: "Hacia el fondo", south: "Hacia ti", west: "A la izquierda", east: "A la derecha" };
export const VERBS: Readonly<Record<string, Word>> = { use: "Usar", look: "Mirar", talk: "Hablar" };
/** Any value, as text: what has no control of its own. */
function Raw({ label, value, onChange }: { label: string; value: unknown; onChange: (value: never) => void }) {
  const t = useWords(), [wrong, setWrong] = useState(false), text = JSON.stringify(value, null, 1);
  return <><textarea key={text} aria-label={label} defaultValue={text} rows={Math.min(8, text.split("\n").length)} spellCheck={false} onBlur={(e) => { if (e.target.value === text) return; try { onChange(JSON.parse(e.target.value) as never); setWrong(false); } catch { setWrong(true); } }} />{wrong && <p role="alert">{t("No está bien escrito: es JSON.")}</p>}</>;
}

export function StoryPanel({ desk, owner, onOwner }: { desk: MakingDesk; owner: string | null; onOwner: (path: string) => void }) {
  const t = useWords(), locale = useLocale(), { now, sceneId, run, write } = desk, room = pathOf("scenes", sceneId), things = now.scenes[sceneId] ? thingsOf(now, sceneId, kitOf(now, sceneId)) : [], path = owner && slotsOf(now, owner).length ? owner : room;
  const those = (kind: string) => things.filter((one) => one.kind === kind).map((one) => ({ id: one.path, label: nameOf(now, one, locale) })), items = namesIn(now, "items", locale), slots = slotsOf(now, path), inRoom = path.startsWith("scenes/") ? namesOf(path)[1]! : sceneId, group = (label: Word, list: readonly { id: string; label: string }[]) => list.length > 0 && <optgroup label={t(label)}>{list.map((one) => <option key={one.id} value={one.id}>{one.label}</option>)}</optgroup>;
  const [verb, setVerb] = useState(""), verbs = verbsOf(now), called = (id: string) => (VERBS[id] ? t(VERBS[id]) : id), itemName = (id: string) => (id === "*" ? t("cualquier otro objeto") : items.find((one) => one.id === id)?.label ?? id);
  const titleOf = ({ kind, verb: one, item }: Slot) => (kind === "verb" ? called(one!) : kind === "item" ? `${called(one!)}: ${itemName(item!)}` : kind === "combine" ? `${t("Juntar con")} ${itemName(item!)}` : t(kind === "enter" ? "Al entrar en la sala" : kind === "leave" ? "Al salir de la sala" : kind === "step" ? "Al pisarla" : "Al usarlo desde lo que se lleva"));
  const save = (slot: string) => (branches: readonly Branch[], more: readonly Change[] = []) => write([...more, storyChange(now, path, slot, branches)]);
  const with_ = slots.some(({ kind }) => kind === "verb") && !path.startsWith("items/"), combining = path.startsWith("items/");
  return <>
    <label className="pce-studio-pick"><span>{t("De quién")}</span><select aria-label={t("De quién")} value={path} onChange={(e) => onOwner(e.target.value)}><option value={room}>{t("La sala")}: {wordsOf(now, now.scenes[sceneId]?.label, locale)}</option>{group("Cosas que se tocan", those("hotspots"))}{group("Personajes", those("npcs"))}{group("Zonas del suelo", those("areas"))}{group("Objetos", items.map((one) => ({ ...one, id: pathOf("items", one.id) })))}{!things.some((one) => one.path === path) && !path.startsWith("items/") && path !== room && <option value={path}>{path}</option>}</select></label>
    {slots.map((slot) => <details key={`${path} ${slot.id}`} className="pce-studio-section" open={slot.branches.length > 0 || slots.length < 3}><summary>{titleOf(slot)}{slot.branches.length > 0 ? ` (${slot.branches.length})` : ""}</summary>
      <Cases desk={desk} slot={slot} room={inRoom} line={`${path.split("/").slice(1).filter((one) => !["hotspots", "npcs", "ground", "areas"].includes(one)).join(".")}.${slot.id.replace(/^(verbs|withItem)\//, "").split("/").join(".")}`} path={`${path}/${slot.id}`} save={save(slot.id)} />
      {slot.branches.length > 0 && <button type="button" onClick={() => run("play.at", { path: `${path}/${slot.id}` })}>▶ {t("Verlo ahora")}</button>}
    </details>)}
    {(with_ || combining) && items.length > 0 && <details className="pce-studio-section"><summary>{t(combining ? "Juntarlo con otro objeto" : "Usar un objeto con ello")}</summary>
      {with_ && <Pick label={t("Verbo")} value={verb || (verbs.includes("use") ? "use" : verbs[0]!)} options={verbs.map((id) => ({ id, label: called(id) }))} onChange={setVerb} />}
      <Pick label={t("Objeto")} value="" first={t("Elige uno…")} options={[...items.filter(({ id }) => pathOf("items", id) !== path), ...(with_ ? [{ id: "*", label: t("cualquier otro objeto") }] : [])].filter(({ id }) => !slots.some((slot) => slot.item === id))} onChange={(item) => { if (!item) return; const slot = combining ? pathOf("combine", item) : pathOf("withItem", verb || (verbs.includes("use") ? "use" : verbs[0]!), item), key = freeKey(now, `${path.split("/").at(-1)}.${item === "*" ? "other" : item}`); save(slot)([{ do: [{ say: key }] }], phrased(now, key, "…", locale)); }} />
    </details>}
  </>;
}

type Save = (branches: readonly Branch[], more?: readonly Change[]) => void;
/** The cases of something that can be done: the first one that holds is what happens. */
function Cases({ desk, slot: { branches }, room, line, path, save }: { desk: MakingDesk; slot: Slot; room: string; line: string; path: string; save: Save }) {
  const t = useWords(), locale = useLocale(), swap = (i: number, next: Branch | null, more?: readonly Change[]) => save(branches.flatMap((one, j) => (i !== j ? [one] : next ? [next] : [])), more);
  const fresh = () => { const key = freeKey(desk.now, line); save([...branches, { do: [{ say: key }] }], phrased(desk.now, key, "…", locale)); };
  return <>
    <ol className="pce-studio-nodes">{branches.map((branch, i) => <li key={i}>
      <header><b>{branches.length > 1 ? `${t(i ? "Si no," : "Primero,")} ` : ""}{branch.when ? t("si…") : t("siempre")}</b><small />{i > 0 && <button type="button" aria-label={t("Subir el caso")} title={t("Subir el caso")} onClick={() => save(branches.map((one, j) => (j === i - 1 ? branch : j === i ? branches[i - 1]! : one)))}>↑</button>}<button type="button" aria-label={t("Quitar el caso")} title={t("Quitar el caso")} onClick={() => swap(i, null)}>×</button></header>
      <When now={desk.now} when={branch.when} onWhen={(when) => { const { when: _, ...rest } = branch; swap(i, when ? { when, ...rest } : rest); }} />
      <Script desk={desk} script={branch.do} room={room} line={line} path={`${path}/${i}/do`} save={(script, more) => swap(i, { ...branch, do: script }, more)} />
    </li>)}</ol>
    <button type="button" onClick={fresh}>＋ {t(branches.length ? "Otro caso" : "Que pase algo")}</button>
  </>;
}

/** What has to hold: one line for each thing. */
export function When({ now, when, onWhen }: { now: ContentTree; when: Condition | undefined; onWhen: (when: Condition | undefined) => void }) {
  const t = useWords(), locale = useLocale(), tests = testsOf(when), flags = flagsOf(now); if (!tests) return <Raw label={t("Condición")} value={when} onChange={onWhen} />;
  const { how, list } = tests, set = (next: Test[], way = how) => onWhen(conditionOf({ how: way, list: next })), names = { flag: flags.map((id) => ({ id, label: id })), item: namesIn(now, "items", locale), visited: namesIn(now, "scenes", locale) };
  return <div className="pce-studio-when">
    {list.length > 1 && <Pick label={t("Han de cumplirse")} value={how} options={[{ id: "all", label: t("Todas") }, { id: "any", label: t("Alguna") }]} onChange={(id) => set(list, id as "all" | "any")} />}
    {list.map((test, i) => { const swap = (next: Test | null) => set(list.flatMap((one, j) => (i !== j ? [one] : next ? [next] : []))); return <div key={i} className="pce-studio-test">
      <select aria-label={t("Qué se mira")} value={`${test.not ? "not " : ""}${test.kind}`} onChange={(e) => { const not = e.target.value.startsWith("not "), kind = e.target.value.replace("not ", "") as Test["kind"]; swap(kind === test.kind ? { ...test, not } : { kind, not, name: names[kind][0]?.id ?? "" }); }}>{([["flag", "Ha pasado"], ["not flag", "No ha pasado"], ["item", "Lleva"], ["not item", "No lleva"], ["visited", "Ha estado en"], ["not visited", "No ha estado en"]] as const).map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}</select>
      {test.kind === "flag" ? <Flag label={t("Qué")} value={test.name} flags={flags} onChange={(name) => swap({ ...test, name })} /> : <select aria-label={t(test.kind === "item" ? "Objeto" : "Sala")} value={test.name} onChange={(e) => swap({ ...test, name: e.target.value })}>{names[test.kind].map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select>}
      <button type="button" aria-label={t("Quitar la condición")} onClick={() => swap(null)}>×</button>
      {test.equals !== undefined && <label className="pce-studio-pick"><span>{t("Vale")}</span><Plain label={t("Vale")} value={test.equals} onChange={(equals) => swap({ ...test, equals })} /></label>}
    </div>; })}
    <button type="button" className="pce-studio-slight" onClick={() => set([...list, { kind: "flag", name: flags[0] ?? "", not: false }])}>＋ {t(list.length ? "Y además…" : "Solo si…")}</button>
  </div>;
}
/** A name that the game remembers: one that there is, or a new one. */
const Flag = ({ label, value, flags, onChange }: { label: string; value: string; flags: readonly string[]; onChange: (name: string) => void }) => <><input key={value} type="text" list="pce-studio-flags" aria-label={label} defaultValue={value} spellCheck={false} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== value) onChange(name); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /><datalist id="pce-studio-flags">{flags.map((one) => <option key={one} value={one} />)}</datalist></>;
/** Yes or no, a number, or a word. */
const Plain = ({ label, value, onChange }: { label: string; value: unknown; onChange: (value: string | number | boolean) => void }) => <Written label={label} value={String(value)} onChange={(text) => onChange(text === "true" ? true : text === "false" ? false : text.trim() !== "" && Number.isFinite(Number(text)) ? Number(text) : text)} />;

/** What happens, in order. */
export function Script({ desk, script, room, line, path, save }: { desk: MakingDesk; script: readonly Action[]; room: string; line: string; path: string; save: (script: Action[], more?: readonly Change[]) => void }) {
  const t = useWords(), locale = useLocale(), { now } = desk, items = namesIn(now, "items", locale), rooms = namesIn(now, "scenes", locale), talks = Object.keys(now.dialogues), people = speakersOf(now, room);
  const swap = (i: number, next: Action | null, more?: readonly Change[]) => save(script.flatMap((one, j) => (i !== j ? [one] : next ? [next] : [])), more), move = (i: number, to: number) => { const next = [...script]; next.splice(to, 0, ...next.splice(i, 1)); save(next); };
  const able = ({ key }: Order) => (key === "giveItem" || key === "removeItem" ? items.length > 0 : key === "changeScene" ? rooms.length > 1 : key === "startDialogue" ? talks.length > 0 : key === "npcWalkTo" ? people.length > 1 : true);
  const add = (id: string) => { const order = ORDERS.find(({ key }) => key === id); if (!order) return; const key = freeKey(now, line), scene = now.scenes[room] as { playerSpawn: GameVec3 } | undefined; save([...script, order.make({ line: key, item: items[0]?.id ?? "", room: rooms.find((one) => one.id !== room)?.id ?? room, dialogue: talks[0] ?? "", place: scene?.playerSpawn ?? [0, 0, 0], person: people[1] ?? "player" })], id === "say" ? phrased(now, key, "…", locale) : []); };
  return <div className="pce-studio-script">
    {script.map((action, i) => { const order = orderOf(action); return <div key={i} className="pce-studio-order">
      <header><b>{order ? t(order.label) : Object.keys(action)[0]}</b><button type="button" aria-label={t("Antes")} disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button><button type="button" aria-label={t("Después")} disabled={i === script.length - 1} onClick={() => move(i, i + 1)}>↓</button><button type="button" aria-label={t("Quitar este paso")} onClick={() => swap(i, null)}>×</button></header>
      {order ? order.fields.map((field) => <Field key={field.key} desk={desk} field={field} action={action} path={`${path}/${i}`} people={people} items={items} rooms={rooms} talks={talks} set={(value, more) => { const { [field.key]: _, ...rest } = action as Record<string, unknown>; swap(i, (value === undefined ? rest : { ...action, [field.key]: value }) as Action, more); }} />) : <Raw label={Object.keys(action)[0]!} value={action} onChange={(next) => swap(i, next)} />}
    </div>; })}
    <select aria-label={t("Añadir un paso")} value="" onChange={(e) => add(e.target.value)}><option value="">＋ {t(script.length ? "Y luego…" : "Que…")}</option>{ORDERS.filter(able).map(({ key, label }) => <option key={key} value={key}>{t(label)}</option>)}</select>
  </div>;
}
function Field({ desk, field: { key, label, kind, optional, min, max, step }, action, path, people, items, rooms, talks, set }: { desk: MakingDesk; field: StoryField; action: Action; path: string; people: readonly string[]; items: readonly { id: string; label: string }[]; rooms: readonly { id: string; label: string }[]; talks: readonly string[]; set: (value: unknown, more?: readonly Change[]) => void }): ReactNode {
  const t = useWords(), locale = useLocale(), { now } = desk, value = (action as Record<string, unknown>)[key], name = t(label), row = (control: ReactNode) => <label className="pce-studio-pick"><span>{name}</span>{control}</label>, choice = (options: readonly { id: string; label: string }[]) => <Pick label={name} value={value === undefined ? "" : String(value)} {...(optional ? { first: "—" } : {})} options={value !== undefined && !options.some(({ id }) => id === value) ? [{ id: String(value), label: String(value) }, ...options] : options} onChange={(id) => set(id === "" && optional ? undefined : id)} />;
  const whose = (id: string) => (id === "player" ? t("Quien se maneja") : wordsOf(now, Object.values(now.scenes).flatMap((scene) => (scene.npcs ?? []) as { id: string; name: string }[]).find((one) => one.id === id)?.name, locale) || id);
  switch (kind) {
    case "text": return <Written label={name} value={wordsOf(now, value, locale)} long onChange={(text) => desk.write(phrased(now, String(value), text, locale))} />;
    case "who": case "person": return choice(people.filter((id) => kind === "who" || id !== "player").map((id) => ({ id, label: whose(id) })));
    case "item": return choice(items); case "room": return choice(rooms); case "dialogue": return choice(talks.map((id) => ({ id, label: id }))); case "facing": return choice(Object.entries(FACINGS).map(([id, word]) => ({ id, label: t(word) })));
    case "flag": return row(<Flag label={name} value={String(value ?? "")} flags={flagsOf(now)} onChange={set} />);
    case "value": return row(<Plain label={name} value={value ?? true} onChange={(next) => set(next === true ? undefined : next)} />);
    case "gesture": { const own = gesturesOf(now, String((action as { animate?: string }).animate ?? "")); if (own.length) return choice([...(value ? [] : [{ id: "", label: "—" }]), ...own.map((id) => ({ id, label: id }))]); return row(<Written label={name} value={String(value ?? "")} onChange={set} />); }
    case "words": return row(<Written label={name} value={String(value ?? "")} onChange={set} />);
    case "check": return <Check label={name} value={Boolean(value)} onChange={(on) => set(on || !optional ? on : undefined)} />;
    case "number": return row(<Measure label={name} value={Number(value ?? (key === "pace" ? 1 : 0))} onChange={(n) => set(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, step === 1 ? Math.round(n) : n)))} />);
    case "place": return row(<span className="pce-studio-row"><button type="button" title={t("El siguiente clic en la sala dice dónde")} onClick={() => desk.aim(`${path}/${key}`)}>⌖ {t(value ? "Cambiar" : "Marcar")}</button>{optional && value !== undefined && <button type="button" aria-label={t("Quitar")} onClick={() => set(undefined)}>×</button>}</span>);
    case "sound": return row(<span className="pce-studio-row"><Written label={name} value={String(value ?? "")} onChange={set} /><button type="button" onClick={() => void desk.bring("audio").then((url) => { if (url) set(url); })}>{t("Elegir")}</button></span>);
    default: return <Raw label={name} value={value} onChange={set} />;
  }
}
