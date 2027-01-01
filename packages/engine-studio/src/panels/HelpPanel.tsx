"use client";
// The help of the editor: how things are done, what the mouse and the keys do, and a way to find any order by what it is called. The sprite lab has it too, with its own topics.
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import type { Command } from "../editor/command";
import { findCommands, GESTURES, TOPICS, type Gesture, type Told, type Topic } from "../editor/help";

type Translate = (word: string) => string;
type Menus = readonly (readonly [id: string, name: string])[];
const keysOf = (keys: string, t: Translate) => keys.replace("Delete", t("Supr")).replace("ArrowDown", "↓");
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function HelpPanel({ commands, menus, run, t, spanish, topics = TOPICS, gestures = GESTURES }: { commands: readonly Command[]; menus: Menus; run: (id: string) => void; t: Translate; spanish: boolean; topics?: readonly Topic[]; gestures?: readonly Gesture[] }) {
  const [words, setWords] = useState(""), say = (told: Told) => told[spanish ? 0 : 1], wanted = plain(words.trim()), menuOf = (id: string) => t(menus.find(([one]) => one === id)?.[1] ?? "");
  /** A text, with its orders as buttons. */
  const told = (text: string): ReactNode => text.split(/(\{[\w.-]+\})/).map((part, i) => {
    const id = /^\{(.+)\}$/.exec(part)?.[1], one = id && commands.find((command) => command.id === id); if (!id) return <Fragment key={i}>{part}</Fragment>; if (!one) return <i key={i}>{id}</i>;
    return <button key={i} type="button" className="pce-studio-order" title={one.why ?? `${menuOf(one.menu)} → ${one.label}`} aria-disabled={one.why !== undefined || undefined} onClick={() => { if (one.why === undefined) run(one.id); }}>{one.label}{one.keys && <kbd>{keysOf(one.keys, t)}</kbd>}</button>;
  });
  const clean = (text: string) => plain(text.replace(/\{([\w.-]+)\}/g, (_, id: string) => commands.find((one) => one.id === id)?.label ?? "")), shown = topics.filter((topic) => !wanted || wanted.split(/\s+/).every((word) => clean([topic.title, topic.group, ...topic.steps].map(say).join(" ")).includes(word)));
  const groups = [...new Set(shown.map(({ group }) => say(group)))], keyed = commands.filter(({ keys, silent }) => keys && !silent);
  return <div className="pce-studio-help">
    <input type="search" aria-label={t("Qué quieres hacer")} placeholder={t("Qué quieres hacer")} value={words} onChange={(e) => setWords(e.target.value)} />
    {groups.map((group) => <section key={group}><h3>{group}</h3>{shown.filter((one) => say(one.group) === group).map((topic) => <details key={`${topic.id} ${Boolean(wanted)}`} className="pce-studio-section" data-topic={topic.id} open={Boolean(wanted) && shown.length < 4}><summary>{say(topic.title)}</summary>{topic.intro && <p>{say(topic.intro)}</p>}<ol>{topic.steps.map((step, i) => <li key={i}>{told(say(step))}</li>)}</ol></details>)}</section>)}
    {!shown.length && <p>{t("No hay nada con esas palabras.")} {told("{help.find}")}</p>}
    {!wanted && <section><h3>{t("Ratón y teclas")}</h3>
      {gestures.map(({ where, does }) => <details key={where[0]} className="pce-studio-section"><summary>{say(where)}</summary><dl>{does.map(([how, what]) => <div key={how[0] + what[0]}><dt>{say(how)}</dt><dd>{say(what)}</dd></div>)}</dl></details>)}
      <details className="pce-studio-section" data-topic="keys"><summary>{t("Todas las teclas")}</summary><dl>{keyed.map((one) => <div key={one.id}><dt>{keysOf(one.keys!, t)}</dt><dd>{one.label} <small>{menuOf(one.menu)}</small></dd></div>)}</dl></details>
    </section>}
  </div>;
}

/** Any order, by its name. Enter gives the first one. */
export function Palette({ commands, menus, run, onClose, t }: { commands: readonly Command[]; menus: Menus; run: (id: string) => void; onClose: () => void; t: Translate }) {
  const [words, setWords] = useState(""), [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null), menuOf = (one: Command) => t(menus.find(([id]) => id === one.menu)?.[1] ?? ""), list = useMemo(() => findCommands(commands, words, menuOf).slice(0, 40), /* The names of the menus do not change while it is open. */ /* eslint-disable-next-line react-hooks/exhaustive-deps */ [commands, words]);
  useEffect(() => { const from = document.activeElement as HTMLElement | null, outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) onClose(); }; window.addEventListener("pointerdown", outside, true); return () => { window.removeEventListener("pointerdown", outside, true); from?.focus?.({ preventScroll: true }); }; }, [onClose]);
  useEffect(() => { box.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" }); }, [at, list]);
  const give = (one: Command | undefined) => { if (!one || one.why !== undefined) return; onClose(); run(one.id); };
  const keys = (e: ReactKeyboardEvent) => { e.stopPropagation(); const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (step) setAt((now) => (now + step + list.length) % Math.max(1, list.length)); else if (e.key === "Enter") give(list[at]); else if (e.key === "Escape") onClose(); else return; e.preventDefault(); };
  return <div ref={box} className="pce-studio-palette" role="dialog" aria-label={t("Buscar una orden")} data-testid="palette" onKeyDown={keys}>
    <input autoFocus type="text" role="combobox" aria-expanded aria-controls="pce-palette" aria-label={t("Qué quieres hacer")} placeholder={t("Qué quieres hacer: una orden, una sala, un panel…")} value={words} onChange={(e) => { setWords(e.target.value); setAt(0); }} />
    <ul id="pce-palette" role="listbox" aria-label={t("Órdenes")}>{list.map((one, i) => <li key={one.id} role="option" aria-selected={i === at} aria-disabled={one.why !== undefined || undefined} data-command={one.id} onPointerMove={() => { if (i !== at) setAt(i); }} onClick={() => give(one)}><span>{one.label}{one.why && <small>{one.why}</small>}</span><small>{menuOf(one)}{/^\p{Lu}/u.test(one.section) ? ` · ${t(one.section)}` : ""}</small>{one.keys && <kbd>{keysOf(one.keys, t)}</kbd>}</li>)}</ul>
    {!list.length && <p>{t("No hay nada con esas palabras.")}</p>}
  </div>;
}
