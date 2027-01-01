// What was done in an editor, over what is written in a game: values that are worth something else, and sprites that were put in its rooms. It is a file apart, and what was written is never touched. Pure.
import type { GameSceneConfig } from "../runtime/types";
import type { LocaleDictionaries, SceneSprite } from "../types";
import type { GameContent } from "./validateTypes";

type Entry = Record<string, unknown>;
/** `scenes/pier/lighting/lights/moon/intensity` and what it is worth now. In a list, an entry goes by its `id`, or by its number. A `/` inside a name is written `~1`, and a `~`, `~0`. */
export type ContentChanges = Readonly<Record<string, unknown>>;
/** The file that an editor saves for the game (`withWork`). */
export interface GameWork { version: 1; changes: ContentChanges; /** By room. */ sprites: Readonly<Record<string, readonly SceneSprite[]>> }
/** At the end of a path: that entry is not in the game. */
export const HIDDEN = "$hidden";

const coded = (name: string) => name.replace(/~/g, "~0").replace(/\//g, "~1"), decoded = (name: string) => name.replace(/~1/g, "/").replace(/~0/g, "~");
export const pathOf = (...names: readonly (string | number)[]) => names.map((name) => coded(String(name))).join("/");
export const namesOf = (path: string) => (path === "" ? [] : path.split("/").map(decoded));
const isObject = (value: unknown): value is Entry => typeof value === "object" && value !== null && !Array.isArray(value);
const has = (value: object, name: string) => Object.prototype.hasOwnProperty.call(value, name);
/** Where that name is in its list; -1, nowhere. */
export const placeIn = (list: readonly unknown[], name: string) => { const by = list.findIndex((one) => isObject(one) && one.id === name); return by >= 0 ? by : /^\d+$/.test(name) && Number(name) < list.length ? Number(name) : -1; };
/** What there is with that name inside something. */
export const childAt = (value: unknown, name: string): unknown => (Array.isArray(value) ? value[placeIn(value, name)] : isObject(value) && has(value, name) ? value[name] : undefined);
export const readAt = (tree: unknown, path: string): unknown => namesOf(path).reduce<unknown>((value, name) => (value === undefined ? undefined : childAt(value, name)), tree);

/** Something whole that says who it is: it can be new in its list. */
const isEntry = (value: unknown, name: string) => isObject(value) && value.id === name;
function withValue(value: unknown, [name, ...rest]: readonly string[], next: unknown): unknown {
  if (name === undefined) return next;
  if (value === undefined && !rest.length && isEntry(next, name)) return [next];
  if (Array.isArray(value)) { const at = placeIn(value, name); if (at < 0) return !rest.length && isEntry(next, name) ? [...(value as unknown[]), next] : value; const list = [...(value as unknown[])]; list[at] = withValue(list[at], rest, next); return list; }
  return isObject(value) && name !== "__proto__" ? { ...value, [name]: withValue(value[name], rest, next) } : value;
}
/** Without the entries that were taken away. Only the lists they were in are other ones. */
function without(value: unknown, gone: readonly (readonly string[])[]): unknown {
  if (!gone.length) return value; const here = new Set(gone.filter((names) => names.length === 1).map(([name]) => name!)), deeper = new Map<string, string[][]>(); for (const [name, ...rest] of gone) if (rest.length) deeper.set(name!, [...(deeper.get(name!) ?? []), rest]);
  if (Array.isArray(value)) { const out = new Set([...here].map((name) => placeIn(value, name))), inside = new Map([...deeper].map(([name, list]) => [placeIn(value, name), list])); return value.map((one: unknown, i) => (inside.has(i) ? without(one, inside.get(i)!) : one)).filter((_, i) => !out.has(i)); }
  return isObject(value) ? Object.fromEntries(Object.entries(value).filter(([name]) => !here.has(name)).map(([name, one]) => [name, deeper.has(name) ? without(one, deeper.get(name)!) : one])) : value;
}
/** What was written, with the changes on. What does not change is the same object: it is easy to know what did. */
export function withChanges<T>(written: T, changes: ContentChanges): T {
  let tree: unknown = written; const gone: string[][] = [];
  // From the outside in: a whole object that was changed can have something of its own changed afterwards.
  for (const path of Object.keys(changes).sort((a, b) => namesOf(a).length - namesOf(b).length || (a < b ? -1 : 1))) { const names = namesOf(path); if (names.at(-1) === HIDDEN) { if (changes[path] === true) gone.push(names.slice(0, -1)); } else tree = withValue(tree, names, changes[path]); }
  return without(tree, gone) as T;
}

/** What a file says, if it is one of these; `null`, it is not. */
export function readWork(value: unknown): GameWork | null {
  return isObject(value) && value.version === 1 && isObject(value.changes) && isObject(value.sprites) && Object.values(value.sprites).every(Array.isArray) ? (value as unknown as GameWork) : null;
}
/** The content of a game with what was done to it in the editor: `createGameRuntime(withWork(CONTENT, work))`. */
export function withWork<T extends Partial<GameContent>>(content: T, work: GameWork | null | undefined): T {
  if (!work) return content;
  const { scenes, items, dialogues, characters } = withChanges({ scenes: content.scenes, items: content.items, dialogues: content.dialogues, characters: content.characters }, Object.fromEntries(Object.entries(work.changes).filter(([path]) => !path.startsWith("texts/"))));
  // Texts that are new are known too.
  const keys = content.dialogKeys && Object.keys(work.changes).flatMap((path) => { const [kind, , key] = namesOf(path); return kind === "texts" && key ? [key] : []; });
  return { ...content, ...(keys?.length ? { dialogKeys: new Set([...content.dialogKeys!, ...keys]) } : {}), ...(scenes ? { scenes: scenes.map((scene): GameSceneConfig => { const more = work.sprites[scene.id]; return more?.length ? { ...scene, sprites: [...(scene.sprites ?? []), ...more] } : scene; }) } : {}), ...(items ? { items } : {}), ...(dialogues ? { dialogues } : {}), ...(characters ? { characters } : {}) };
}
/** And its texts: `registerDictionaries(textsWithWork(DICTIONARIES, work))`. */
export function textsWithWork(dictionaries: LocaleDictionaries, work: GameWork | null | undefined): LocaleDictionaries {
  const out: LocaleDictionaries = { ...dictionaries };
  for (const [path, phrase] of Object.entries(work?.changes ?? {})) { const [kind, locale, key] = namesOf(path); if (kind === "texts" && locale && key && typeof phrase === "string") out[locale] = { ...out[locale], [key]: { ...out[locale]?.[key], phrases: [phrase] } }; }
  return out;
}
