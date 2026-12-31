// Everything that is written in a game, with one way to look at it and to change it: each value has a path, like that of a file. What was written is never touched: what is kept are the changes. Pure.
import { validateContent, type GameContent } from "@pointclick-engine/engine-core";
import { done, failed, type Result } from "../result";

type Entry = Record<string, unknown>;
/** The content by its ids. `texts`: by language and key, the first phrase of each. */
export interface ContentTree { scenes: Record<string, Entry>; items: Record<string, Entry>; dialogues: Record<string, Entry>; texts: Record<string, Record<string, string>> }
/** `scenes/pier/lighting/lights/moon/intensity` and what it is worth now. In a list, an entry goes by its `id`, or by its number. A `/` inside a name is written `~1`, and a `~`, `~0`. */
export type Edits = Readonly<Record<string, unknown>>;
/** At the end of a path: that entry is not in the game. */
export const HIDDEN = "$hidden";

const coded = (name: string) => name.replace(/~/g, "~0").replace(/\//g, "~1"), decoded = (name: string) => name.replace(/~1/g, "/").replace(/~0/g, "~");
export const pathOf = (...names: readonly (string | number)[]) => names.map((name) => coded(String(name))).join("/");
export const namesOf = (path: string) => (path === "" ? [] : path.split("/").map(decoded));
const isObject = (value: unknown): value is Entry => typeof value === "object" && value !== null && !Array.isArray(value);
const has = (value: object, name: string) => Object.prototype.hasOwnProperty.call(value, name);
const idOf = (value: unknown) => (isObject(value) && typeof value.id === "string" ? value.id : null);
/** Where that name is in its list; -1, nowhere. */
const placeIn = (list: readonly unknown[], name: string) => { const by = list.findIndex((one) => idOf(one) === name); return by >= 0 ? by : /^\d+$/.test(name) && Number(name) < list.length ? Number(name) : -1; };
const step = (value: unknown, name: string): unknown => (Array.isArray(value) ? value[placeIn(value, name)] : isObject(value) && has(value, name) ? value[name] : undefined);
export const readAt = (tree: unknown, path: string): unknown => namesOf(path).reduce<unknown>((value, name) => (value === undefined ? undefined : step(value, name)), tree);

function withValue(value: unknown, [name, ...rest]: readonly string[], next: unknown): unknown {
  if (name === undefined) return next;
  if (Array.isArray(value)) { const at = placeIn(value, name); if (at < 0) return value; const list = [...(value as unknown[])]; list[at] = withValue(list[at], rest, next); return list; }
  return isObject(value) ? { ...value, [name]: withValue(value[name], rest, next) } : value;
}
/** Without the entries that were taken away. Only the lists they were in are other ones. */
function without(value: unknown, gone: readonly (readonly string[])[]): unknown {
  if (!gone.length) return value; const here = new Set(gone.filter((names) => names.length === 1).map(([name]) => name!)), deeper = new Map<string, string[][]>(); for (const [name, ...rest] of gone) if (rest.length) deeper.set(name!, [...(deeper.get(name!) ?? []), rest]);
  if (Array.isArray(value)) { const out = new Set([...here].map((name) => placeIn(value, name))), inside = new Map([...deeper].map(([name, list]) => [placeIn(value, name), list])); return value.map((one: unknown, i) => (inside.has(i) ? without(one, inside.get(i)!) : one)).filter((_, i) => !out.has(i)); }
  return isObject(value) ? Object.fromEntries(Object.entries(value).filter(([name]) => !here.has(name)).map(([name, one]) => [name, deeper.has(name) ? without(one, deeper.get(name)!) : one])) : value;
}
/** What was written, with the changes on. What does not change is the same object: it is easy to know what did. */
export function applied(written: ContentTree, edits: Edits): ContentTree {
  let tree: unknown = written; const gone: string[][] = [];
  // From the outside in: a whole object that was changed can have something of its own changed afterwards.
  for (const path of Object.keys(edits).sort((a, b) => namesOf(a).length - namesOf(b).length || (a < b ? -1 : 1))) { const names = namesOf(path); if (names.at(-1) === HIDDEN) { if (edits[path] === true) gone.push(names.slice(0, -1)); } else tree = withValue(tree, names, edits[path]); }
  return without(tree, gone) as ContentTree;
}

export const contentOf = ({ scenes, items, dialogues }: ContentTree) => ({ scenes: Object.values(scenes), items: Object.values(items), dialogues: Object.values(dialogues) }) as unknown as GameContent;
const kindOf = (value: unknown) => (Array.isArray(value) ? "list" : value === null ? "null" : typeof value === "object" ? "object" : typeof value);
const plain = (value: unknown): boolean => value === null || ["string", "boolean"].includes(typeof value) || (typeof value === "number" && Number.isFinite(value)) || (Array.isArray(value) ? value.every(plain) : isObject(value) && Object.values(value).every(plain));

/** One change more, if it makes sense: `undefined`, back to what was written. The game is looked at as a whole afterwards, with its own checks: a change that breaks it is refused. */
export function edited(written: ContentTree, edits: Edits, path: string, value: unknown): Result<Edits> {
  const names = namesOf(path), now = applied(written, Object.fromEntries(Object.entries(edits).filter(([one]) => !one.endsWith(HIDDEN)))), parent = readAt(now, pathOf(...names.slice(0, -1))), name = names.at(-1);
  if (value === undefined) { const next = Object.fromEntries(Object.entries(edits).filter(([one]) => one !== path && !one.startsWith(`${path}/`) && path !== "")); return done(next); }
  if (names.length < 3 || name === undefined) return failed("bad-path", `"${path}" cannot be changed whole.`, "Go further in: `scenes/<room>/…`, `items/<item>/…`, `dialogues/<dialogue>/…` or `texts/<language>/<key>`.");
  if (parent === undefined || (!Array.isArray(parent) && !isObject(parent))) { let deep = names.length - 1; while (deep > 0 && readAt(now, pathOf(...names.slice(0, deep))) === undefined) deep--; const near = readAt(now, pathOf(...names.slice(0, deep))); return failed("no-such-path", `There is no "${path}".`, `In "${pathOf(...names.slice(0, deep))}" there are: ${childrenOf(near).slice(0, 40).map((one) => one.name).join(", ")}.`); }
  if (name === HIDDEN) { const next = { ...edits }; if (value === true) next[path] = true; else delete next[path]; return looked(written, edits, next, path); }
  if (Array.isArray(parent) && placeIn(parent, name) < 0) return failed("no-such-path", `There is no "${name}" in that list.`, `There are: ${childrenOf(parent).slice(0, 40).map((one) => one.name).join(", ")}.`);
  if (!plain(value)) return failed("bad-value", "It has to be something that can be written as JSON.");
  if (name === "id") return failed("bad-path", "An `id` cannot be changed here: the rest of the game knows it by that name.");
  const before = step(parent, name), kind = kindOf(before);
  if (before !== undefined && before !== null && kind !== kindOf(value)) return failed("bad-value", `\`${path}\` is a ${kind}, and that is a ${kindOf(value)}.`, `Now it is ${JSON.stringify(before)?.slice(0, 160)}.`);
  if (typeof before === "string" && /^#[\da-f]{3,8}$/i.test(before) && !/^#([\da-f]{3}|[\da-f]{6})$/i.test(value as string)) return failed("bad-value", `\`${path}\` is a colour such as #ffc857, and that is ${JSON.stringify(value)}.`);
  const next = Object.fromEntries(Object.entries(edits).filter(([one]) => !one.startsWith(`${path}/`))); return looked(written, edits, { ...next, [path]: value }, path);
}
/** The errors that were not there before. */
function looked(written: ContentTree, before: Edits, next: Edits, path: string): Result<Edits> {
  if (path.startsWith("texts/")) return done(next);
  try {
    const errors = (edits: Edits) => validateContent(contentOf(applied(written, edits))).filter(({ severity }) => severity === "error"), known = new Set(errors(before).map(({ code, where }) => `${code} ${where}`)), fresh = errors(next).filter(({ code, where }) => !known.has(`${code} ${where}`));
    return fresh.length ? failed("breaks-the-game", fresh.map(({ message, where }) => `${where}: ${message}`).slice(0, 3).join(" "), "It has not been changed.") : done(next);
  } catch (error) { return failed("breaks-the-game", error instanceof Error ? error.message : String(error), "It has not been changed."); }
}

export interface Child { name: string; path: string; kind: string; /** Itself, if it is a single value; if not, how many things there are in it. */ value?: unknown; size?: number }
/** What there is inside. */
export function childrenOf(value: unknown, path = ""): Child[] {
  const tell = (name: string, one: unknown): Child => { const kind = kindOf(one), at = path ? `${path}/${coded(name)}` : coded(name); return { name, path: at, kind, ...(Array.isArray(one) ? { size: one.length } : isObject(one) ? { size: Object.keys(one).length } : { value: one }) }; };
  return Array.isArray(value) ? value.map((one, i) => tell(idOf(one) ?? String(i), one)) : isObject(value) ? Object.entries(value).filter(([, one]) => one !== undefined).map(([name, one]) => tell(name, one)) : [];
}
/** The paths where that is said, in a name or in a value. */
export function found(tree: unknown, words: string, most = 60): Child[] {
  const wanted = words.trim().toLowerCase(), out: Child[] = []; if (!wanted) return out;
  const look = (value: unknown, path: string) => { for (const child of childrenOf(value, path)) { if (out.length >= most) return; if (child.name.toLowerCase().includes(wanted) || (child.value !== undefined && String(child.value).toLowerCase().includes(wanted))) out.push(child); if (child.size) look(step(value, child.name) ?? (value as Entry)[child.name], child.path); } };
  look(tree, ""); return out;
}
/** Whether it is something that can be played: the orders of a script, or the branches that choose one. */
export const playable = (value: unknown): boolean => Array.isArray(value) && value.length > 0 && value.every((one) => isObject(one) && (Array.isArray(one.do) || Object.keys(one).some((key) => ORDERS.has(key))));
/** The first word of each action of a script (`Action`, in the core). */
const ORDERS = new Set(["branch", "say", "setFlag", "giveItem", "removeItem", "placeItem", "removePlacedItem", "changeScene", "cover", "uncover", "walkTo", "wait", "waitForFlag", "waitUntil", "addFlag", "setRandom", "loop", "leave", "playSfx", "startDialogue", "lockInput", "emit", "call", "focus", "lookAt", "lookBack", "animate", "npcWalkTo", "placePlayer", "playAs", "face"]);
