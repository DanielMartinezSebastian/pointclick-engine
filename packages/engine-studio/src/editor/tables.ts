// The working tables of the editor: what is seen and what is at hand for each kind of work. A table is data: its panels, its menus and how it looks at the room. Pure.
import type { Word } from "../panels/words";
import type { WorkView } from "./view";

export type TableId = "scene" | "draw" | "light" | "story" | "try" | "all";
type Spot = `${"left" | "right"}/${0 | 1}`;
export interface Table {
  id: TableId; name: Word; /** What it is for. */ about: Word;
  /** Its panels, each in its place; the first one of each place is the one that is seen. */
  panels: Readonly<Record<string, Spot>>;
  /** Its menus; without it, all of them. */
  menus?: readonly string[];
  /** How wide its sides are. */
  width?: { left: number; right: number };
  /** How the room is seen on coming to it. Without it, as it was left. */
  begins?: Partial<Pick<WorkView, "room" | "space" | "thing">>;
}
/** Those that are in any of them. */
const ALWAYS = { preview: "right/1", help: "right/1" } as const;
export const TABLES: readonly Table[] = [
  { id: "scene", name: "Escena", about: "Colocar, encajar y ordenar", panels: { scene: "left/0", room: "left/0", layers: "left/0", people: "left/1", items: "left/1", piece: "right/0", ...ALWAYS }, menus: ["file", "edit", "room", "assets", "view", "windows", "help"] },
  { id: "draw", name: "Dibujo", about: "Pintar, retocar y animar", panels: { drawings: "left/0", colour: "right/0", pixels: "right/1", history: "right/1", piece: "right/1", ...ALWAYS }, menus: ["file", "edit", "draw", "assets", "windows", "help"], width: { left: 210, right: 300 }, begins: { room: false, space: null } },
  { id: "light", name: "Luz", about: "Iluminar la sala", panels: { room: "left/0", layers: "left/1", view: "right/0", ...ALWAYS }, menus: ["file", "edit", "room", "view", "windows", "help"], begins: { room: true, space: null, thing: null } },
  { id: "story", name: "Historia", about: "Lo que pasa, conversaciones y objetos", panels: { room: "left/0", people: "left/0", items: "left/0", play: "left/1", story: "right/0", dialogues: "right/0", ...ALWAYS }, menus: ["file", "edit", "room", "play", "windows", "help"], width: { left: 270, right: 420 }, begins: { room: true, space: null } },
  { id: "try", name: "Probar", about: "Jugar y comprobar", panels: { debug: "left/0", play: "left/0", content: "left/1", check: "right/0", perf: "right/1", view: "right/1", ...ALWAYS }, menus: ["file", "game", "play", "view", "windows", "help"], begins: { room: false, space: null, thing: null } },
  { id: "all", name: "Todo", about: "Todos los paneles a la vez", panels: { scene: "left/0", room: "left/0", items: "left/0", people: "left/0", layers: "left/0", story: "right/0", dialogues: "right/0", check: "right/1", content: "left/1", play: "left/1", debug: "left/1", piece: "right/0", asset: "right/0", pixels: "right/1", history: "right/1", view: "right/1", perf: "right/1", ...ALWAYS } },
];
export const tableOf = (id: TableId): Table => TABLES.find((one) => one.id === id)!;
/** Where a panel is: on this table if it has it, and if not, on the first one that does. */
export const tableWith = (panel: string, now: TableId): TableId | null => (panel in tableOf(now).panels ? now : panel === "asset" ? "draw" : TABLES.find(({ panels }) => panel in panels)?.id ?? null);
type Seen = Pick<WorkView, "room" | "space" | "thing">;
/** How the room is seen on going to another table. `kept`: how it was left there. `asked`: something has just been asked to be seen, and it stays. */
export function seenOn(to: TableId, now: Seen, kept: Seen | undefined, asked = false): Seen {
  const { begins } = tableOf(to), next = { ...now, ...(begins ?? { room: kept?.room ?? false, space: kept?.space ?? null }) };
  return asked ? { room: next.room || now.room, space: to === "draw" ? null : now.space ?? next.space, thing: now.thing } : next;
}
