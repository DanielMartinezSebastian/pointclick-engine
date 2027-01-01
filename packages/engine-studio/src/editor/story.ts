// What happens in a game, as a list to be read and changed without writing code: for each thing, what is done with it; for each one, its cases; and in each case, what happens and in which
// order. It is the same data that the engine plays (`Branch`, `Action`, `Condition`). Pure.
import type { Action, Branch, Condition, GameSceneConfig } from "@pointclick-engine/engine-core";
import { pathOf, namesOf, readAt, type ContentTree } from "./content";
import { written } from "./making";
import type { Change } from "./room";

type Entry = Record<string, unknown>;
/** Something that can be done, or that happens: `verbs/use`, `withItem/use/key`, `onEnter`. */
export interface Slot { id: string; kind: "verb" | "item" | "enter" | "leave" | "step" | "use" | "combine"; /** The verb, and the object that it is done with. */ verb?: string; item?: string; branches: readonly Branch[] }
export const verbsOf = (tree: ContentTree): string[] => (tree.verbs?.length ? tree.verbs.map(({ id }) => id) : ["talk", "use", "look"]);

/** Everything that can be answered for something: also what it does not answer yet. */
export function slotsOf(tree: ContentTree, owner: string): Slot[] {
  const names = namesOf(owner), found = readAt(tree, owner) as Entry | undefined; if (!found) return []; const at = (...inside: string[]) => (readAt(found, pathOf(...inside)) ?? []) as readonly Branch[], [root, , kind] = names;
  const verbs = (): Slot[] => verbsOf(tree).map((verb) => ({ id: pathOf("verbs", verb), kind: "verb", verb, branches: at("verbs", verb) }));
  const own = (inside: string): string[] => Object.keys((readAt(found, inside) ?? {}) as Entry);
  if (root === "scenes" && names.length === 2) return [{ id: "onEnter", kind: "enter", branches: at("onEnter") }, { id: "onLeave", kind: "leave", branches: at("onLeave") }];
  if (root === "items") return [...verbs().filter(({ verb }) => verb !== "use" && verb !== "talk"), { id: "use", kind: "use", branches: at("use") }, ...own("combine").map((item): Slot => ({ id: pathOf("combine", item), kind: "combine", item, branches: at("combine", item) }))];
  if (kind === "ground") return [{ id: "onEnter", kind: "step", branches: at("onEnter") }];
  if (kind !== "hotspots" && kind !== "npcs") return [];
  return [...verbs(), ...own("withItem").flatMap((verb) => own(`withItem/${verb}`).map((item): Slot => ({ id: pathOf("withItem", verb, item), kind: "item", verb, item, branches: at("withItem", verb, item) }))), ...own("useItem").map((item): Slot => ({ id: pathOf("useItem", item), kind: "item", verb: "use", item, branches: at("useItem", item) }))];
}
/** What has to be written for that to happen; without branches, nothing does. */
export function storyChange(tree: ContentTree, owner: string, slot: string, branches: readonly Branch[]): Change {
  const names = [...namesOf(owner), ...namesOf(slot)]; if (branches.length || names.at(-1) === "onEnter" || names.at(-1) === "onLeave") return written(tree, names, branches);
  const parent = names.slice(0, -1), { [names.at(-1)!]: _, ...rest } = (readAt(tree, pathOf(...parent)) ?? {}) as Entry; return parent.length > 2 ? [pathOf(...parent), rest] : [pathOf(...names), []];
}

/** What is asked for in each part of an order. `text`: the key of a phrase, that is written there. `place`: feet on the floor, that is pointed at in the room (`room`: which one). */
export type FieldKind = "text" | "who" | "flag" | "value" | "item" | "room" | "dialogue" | "place" | "number" | "check" | "facing" | "sound" | "words" | "gesture" | "person" | "json";
export interface StoryField { key: string; label: string; kind: FieldKind; optional?: true; min?: number; max?: number; step?: number }
export interface Order { key: string; label: string; make(with_: { line: string; item: string; room: string; dialogue: string; place: [number, number, number]; person: string }): Action; fields: readonly StoryField[] }
const f = (key: string, label: string, kind: FieldKind, more: Partial<StoryField> = {}): StoryField => ({ key, label, kind, ...more }), optional = { optional: true } as const;
/** Those that are written most. Any other one is seen as it is, and can be changed as text. */
export const ORDERS: readonly Order[] = [
  { key: "say", label: "Decir algo", make: ({ line }) => ({ say: line }), fields: [f("say", "Qué dice", "text"), f("speaker", "Quién", "who", optional)] },
  { key: "giveItem", label: "Dar un objeto", make: ({ item }) => ({ giveItem: item }), fields: [f("giveItem", "Objeto", "item")] },
  { key: "removeItem", label: "Quitar un objeto", make: ({ item }) => ({ removeItem: item }), fields: [f("removeItem", "Objeto", "item")] },
  { key: "setFlag", label: "Recordar algo", make: () => ({ setFlag: "" }), fields: [f("setFlag", "Qué", "flag"), f("value", "Vale", "value", optional)] },
  { key: "addFlag", label: "Contar", make: () => ({ addFlag: "", by: 1 }), fields: [f("addFlag", "Qué", "flag"), f("by", "Cuánto suma", "number", { min: -100, max: 100, step: 1 })] },
  { key: "changeScene", label: "Ir a otra sala", make: ({ room }) => ({ changeScene: room, transition: "fade" }), fields: [f("changeScene", "Sala", "room"), f("spawnPosition", "Aparece en", "place", optional)] },
  { key: "startDialogue", label: "Empezar una conversación", make: ({ dialogue }) => ({ startDialogue: dialogue }), fields: [f("startDialogue", "Diálogo", "dialogue")] },
  { key: "walkTo", label: "Ir andando", make: ({ place }) => ({ walkTo: place }), fields: [f("walkTo", "Hasta", "place"), f("pace", "Prisa", "number", { ...optional, min: 0.2, max: 4, step: 0.1 })] },
  { key: "face", label: "Mirar hacia", make: () => ({ face: "north" }), fields: [f("face", "Lado", "facing")] },
  { key: "npcWalkTo", label: "Que alguien vaya", make: ({ person, place }) => ({ npcWalkTo: person, position: place, wait: true }), fields: [f("npcWalkTo", "Quién", "person"), f("position", "Hasta", "place"), f("wait", "Esperar a que llegue", "check", optional)] },
  { key: "wait", label: "Esperar", make: () => ({ wait: 500 }), fields: [f("wait", "Milisegundos", "number", { min: 0, max: 10000, step: 100 })] },
  { key: "animate", label: "Animar", make: ({ person }) => ({ animate: person, animation: "", wait: true }), fields: [f("animate", "Quién o qué", "words"), f("animation", "Animación", "gesture"), f("wait", "Esperar a que acabe", "check", optional)] },
  { key: "playSfx", label: "Hacer un sonido", make: () => ({ playSfx: "" }), fields: [f("playSfx", "Sonido", "sound")] },
  { key: "lockInput", label: "Quitar o dar el mando", make: () => ({ lockInput: true }), fields: [f("lockInput", "Sin mando", "check")] },
  { key: "emit", label: "Avisar al juego", make: () => ({ emit: "" }), fields: [f("emit", "Aviso", "words")] },
];
export const orderOf = (action: Action): Order | undefined => ORDERS.find(({ key }) => key in action);

/** What has to hold: a flag, something that is carried, a room that has been seen. Several of them, all or any. */
export type Test = { kind: "flag" | "item" | "visited"; name: string; not: boolean; /** What the flag has to be worth, if it is not just being there. */ equals?: string | number | boolean };
export interface Tests { how: "all" | "any"; list: Test[] }
/** As it is asked for; `null`, it is too much for a list, and it is changed as text. */
export function testsOf(when: Condition | undefined): Tests | null {
  if (when === undefined) return { how: "all", list: [] }; const how = "any" in when ? "any" : "all", parts = "all" in when ? when.all : "any" in when ? when.any : [when], list: Test[] = [];
  for (const part of parts) {
    const not = "not" in part, own = (not ? part.not : part) as Entry, keys = Object.keys(own), name = String(own.flag ?? own.hasItem ?? own.visited);
    if (typeof own.flag === "string" && keys.every((key) => key === "flag" || key === "equals")) list.push({ kind: "flag", name, not, ...("equals" in own ? { equals: own.equals as string } : {}) });
    else if (keys.length === 1 && (typeof own.hasItem === "string" || typeof own.visited === "string")) list.push({ kind: "hasItem" in own ? "item" : "visited", name, not }); else return null;
  }
  return { how, list };
}
export function conditionOf({ how, list }: Tests): Condition | undefined {
  const parts = list.map(({ kind, name, not, equals }): Condition => { const own: Condition = kind === "flag" ? { flag: name, ...(equals === undefined ? {} : { equals }) } : kind === "item" ? { hasItem: name } : { visited: name }; return not ? { not: own } : own; }); return !parts.length ? undefined : parts.length === 1 ? parts[0] : how === "any" ? { any: parts } : { all: parts };
}

/** Whoever says something in a room: who is played, and who is there. */
export const speakersOf = (tree: ContentTree, room: string): string[] => ["player", ...((tree.scenes[room] as GameSceneConfig | undefined)?.npcs ?? []).map(({ id }) => id)];
