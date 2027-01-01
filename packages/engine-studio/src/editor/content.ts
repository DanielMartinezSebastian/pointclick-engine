// Everything that is written in a game, with one way to look at it and to change it: each value has a path, like that of a file. What was written is never touched: what is kept are the changes. Pure.
import { validateContent, type GameContent, type GamePlayerConfig, type GameVerb } from "@pointclick-engine/engine-core";
import { childAt, HIDDEN, namesOf, pathOf, placeIn, readAt, withChanges, type ContentChanges } from "@pointclick-engine/engine-core/advanced";
import { done, failed, type Result } from "../result";

type Entry = Record<string, unknown>;
/** The content by its ids. `texts`: by language and key, the first phrase of each. */
export interface ContentTree { scenes: Record<string, Entry>; items: Record<string, Entry>; dialogues: Record<string, Entry>; /** Who is made of a 3D model. */ characters?: Record<string, Entry>; texts: Record<string, Record<string, string>>; /** Those of the game, that are not changed here. */ verbs?: readonly GameVerb[]; /** Who can be played, if there is more than one. */ players?: readonly GamePlayerConfig[] }
/** What has been changed, by its paths (`withChanges`, in the core). */
export type Edits = ContentChanges;
export { HIDDEN, namesOf, pathOf, readAt };

/** What goes by its name in the game, and has more things inside. */
const KINDS: readonly string[] = ["scenes", "items", "dialogues", "characters"];
const coded = (name: string) => pathOf(name), isObject = (value: unknown): value is Entry => typeof value === "object" && value !== null && !Array.isArray(value), step = childAt;
const idOf = (value: unknown) => (isObject(value) && typeof value.id === "string" ? value.id : null);
/** What was written, with the changes on. */
export const applied = (written: ContentTree, edits: Edits): ContentTree => withChanges(written, edits);

/** Whole, as the checks of the engine take it: with its own verbs, if the game has them. */
export const contentOf = ({ scenes, items, dialogues, characters, verbs, players }: ContentTree) => ({ scenes: Object.values(scenes), items: Object.values(items), dialogues: Object.values(dialogues), ...(characters ? { characters: Object.values(characters) } : {}), ...(verbs ? { verbs } : {}), ...(players?.length ? { players } : {}) }) as unknown as GameContent;
const kindOf = (value: unknown) => (Array.isArray(value) ? "list" : value === null ? "null" : typeof value === "object" ? "object" : typeof value);
const plain = (value: unknown): boolean => value === null || ["string", "boolean"].includes(typeof value) || (typeof value === "number" && Number.isFinite(value)) || (Array.isArray(value) ? value.every(plain) : isObject(value) && Object.values(value).every(plain));

/** One change more, if it makes sense: `undefined`, back to what was written. The game is looked at as a whole afterwards, with its own checks: a change that breaks it is refused. */
export const edited = (written: ContentTree, edits: Edits, path: string, value: unknown): Result<Edits> => editedAll(written, edits, [[path, value]]);
/** Several that make sense together: only the whole is looked at. */
export function editedAll(written: ContentTree, edits: Edits, changes: readonly (readonly [path: string, value: unknown])[]): Result<Edits> {
  let next = edits, whole = false; for (const [path, value] of changes) { const made = put(written, next, path, value); if (!made.ok) return made; next = made.value; whole ||= value !== undefined && !path.startsWith("texts/"); }
  return whole ? looked(written, edits, next) : done(next);
}
function put(written: ContentTree, edits: Edits, path: string, value: unknown): Result<Edits> {
  const names = namesOf(path), now = applied(written, Object.fromEntries(Object.entries(edits).filter(([one]) => !one.endsWith(HIDDEN)))), parent = readAt(now, pathOf(...names.slice(0, -1))), name = names.at(-1);
  if (value === undefined) { const next = Object.fromEntries(Object.entries(edits).filter(([one]) => one !== path && !one.startsWith(`${path}/`) && path !== "")); return done(next); }
  const parted = names.length === 2 && KINDS.includes(names[0]!), fresh = isObject(value) && value.id === name && name !== "" && !name?.startsWith("$");
  if (fresh && plain(value) && (parted ? !(name! in ((parent ?? {}) as Entry)) : names.length > 3 && (Array.isArray(parent) ? placeIn(parent, name!) < 0 : parent === undefined && isObject(readAt(now, pathOf(...names.slice(0, -2))))))) return done({ ...edits, [path]: value });
  if (name === HIDDEN && names.length === 3 && KINDS.includes(names[0]!)) { const next = { ...edits }; if (value === true) next[path] = true; else delete next[path]; return done(next); }
  if (names.length < 3 || name === undefined || ![...KINDS, "texts"].includes(names[0]!)) return failed("bad-path", `"${path}" cannot be changed whole.`, "Go further in: `scenes/<room>/…`, `items/<item>/…`, `dialogues/<dialogue>/…`, `characters/<character>/…` or `texts/<language>/<key>`.");
  if (parent === undefined || (!Array.isArray(parent) && !isObject(parent))) { let deep = names.length - 1; while (deep > 0 && readAt(now, pathOf(...names.slice(0, deep))) === undefined) deep--; const near = readAt(now, pathOf(...names.slice(0, deep))); return failed("no-such-path", `There is no "${path}".`, `In "${pathOf(...names.slice(0, deep))}" there are: ${childrenOf(near).slice(0, 40).map((one) => one.name).join(", ")}.`); }
  if (name === HIDDEN) { const next = { ...edits }; if (value === true) next[path] = true; else delete next[path]; return done(next); }
  if (Array.isArray(parent) && placeIn(parent, name) < 0) return failed("no-such-path", `There is no "${name}" in that list.`, `There are: ${childrenOf(parent).slice(0, 40).map((one) => one.name).join(", ")}.`);
  if (!plain(value)) return failed("bad-value", "It has to be something that can be written as JSON.");
  if (name === "id") return failed("bad-path", "An `id` cannot be changed here: the rest of the game knows it by that name.");
  const before = step(parent, name), kind = kindOf(before);
  if (before !== undefined && before !== null && kind !== kindOf(value)) return failed("bad-value", `\`${path}\` is a ${kind}, and that is a ${kindOf(value)}.`, `Now it is ${JSON.stringify(before)?.slice(0, 160)}.`);
  if (typeof before === "string" && /^#[\da-f]{3,8}$/i.test(before) && !/^#([\da-f]{3}|[\da-f]{6})$/i.test(value as string)) return failed("bad-value", `\`${path}\` is a colour such as #ffc857, and that is ${JSON.stringify(value)}.`);
  const next = Object.fromEntries(Object.entries(edits).filter(([one]) => !one.startsWith(`${path}/`))); return done({ ...next, [path]: value });
}
/** Out of the game: what was written waits, hidden, and what was made in the editor is gone. */
export function removed(written: ContentTree, edits: Edits, path: string): Result<Edits> {
  if (readAt(applied(written, edits), path) === undefined) return failed("no-such-path", `There is no "${path}".`);
  if (readAt(written, path) !== undefined) return edited(written, edits, `${path}/${HIDDEN}`, true);
  const rest = Object.fromEntries(Object.entries(edits).filter(([one]) => one !== path && !one.startsWith(`${path}/`))), names = namesOf(path), now = applied(written, rest); if (readAt(now, path) === undefined) return looked(written, edits, rest);
  // It came inside something bigger, that is written again without it.
  const over = names.slice(0, -1), parent = readAt(now, pathOf(...over)), own = names.at(-1)!; return looked(written, edits, { ...rest, [pathOf(...over)]: Array.isArray(parent) ? parent.filter((_, i) => i !== placeIn(parent, own)) : Object.fromEntries(Object.entries(parent as Entry).filter(([name]) => name !== own)) });
}
/** The last ones that were looked at: while something is dragged, they are asked for again and again. */
const seen = new WeakMap<Edits, { written: ContentTree; errors: ReturnType<typeof validateContent> }>();
/** What is wrong in the game as it is now. */
export function issuesOf(written: ContentTree, edits: Edits): ReturnType<typeof validateContent> {
  const known = seen.get(edits); if (known?.written === written) return known.errors;
  const errors = validateContent(contentOf(applied(written, edits))); seen.set(edits, { written, errors }); return errors;
}
/** The errors that were not there before. */
function looked(written: ContentTree, before: Edits, next: Edits): Result<Edits> {
  try {
    const errors = (edits: Edits) => issuesOf(written, edits).filter(({ severity }) => severity === "error"), known = new Set(errors(before).map(({ code, where }) => `${code} ${where}`)), fresh = errors(next).filter(({ code, where }) => !known.has(`${code} ${where}`));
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
