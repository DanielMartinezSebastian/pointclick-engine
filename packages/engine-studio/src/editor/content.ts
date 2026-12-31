// Everything that is written in a game, with one way to look at it and to change it: each value has a path, like that of a file. What was written is never touched: what is kept are the changes. Pure.
import { validateContent, type GameContent } from "@pointclick-engine/engine-core";
import { childAt, HIDDEN, namesOf, pathOf, placeIn, readAt, withChanges, type ContentChanges } from "@pointclick-engine/engine-core/advanced";
import { done, failed, type Result } from "../result";

type Entry = Record<string, unknown>;
/** The content by its ids. `texts`: by language and key, the first phrase of each. */
export interface ContentTree { scenes: Record<string, Entry>; items: Record<string, Entry>; dialogues: Record<string, Entry>; texts: Record<string, Record<string, string>> }
/** What has been changed, by its paths (`withChanges`, in the core). */
export type Edits = ContentChanges;
export { HIDDEN, namesOf, pathOf, readAt };

const coded = (name: string) => pathOf(name), isObject = (value: unknown): value is Entry => typeof value === "object" && value !== null && !Array.isArray(value), step = childAt;
const idOf = (value: unknown) => (isObject(value) && typeof value.id === "string" ? value.id : null);
/** What was written, with the changes on. */
export const applied = (written: ContentTree, edits: Edits): ContentTree => withChanges(written, edits);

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
