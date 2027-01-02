// An order: its name, what it takes and what it does. The menus, the keys and the agents are given a list of them.
import { failed, type Result } from "../result";

export type Args = Record<string, unknown>;
export interface Command {
  /** It does not change with the language: `edit.undo`. */
  id: string;
  menu: string;
  /** What it is with, inside its menu. */
  section: string;
  label: string;
  /** `Ctrl+Shift+Z`. In a Mac, Ctrl is ⌘. */
  keys?: string;
  /** Something that is on or off. */
  on?: boolean;
  /** Why it cannot be done now. */
  why?: string;
  /** If it cannot be done, its key is left to the page (copying a text). */
  soft?: true;
  /** Its key is only for whoever is on the drawing (`data-pixels`) or on the room that is being edited (`data-room-things`); there, it goes before the rest. */
  near?: true | "room";
  /** What it takes, for whoever gives the order by name. Without it, it works on the piece that is selected. */
  args?: string;
  /** It needs to be told something: it is for whoever gives orders by name, and is in no menu. */
  silent?: true;
  run(args: Args): Result<unknown> | Promise<Result<unknown>>;
}

/** Whether that key is that of a command. */
export function pressed(keys: string, event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">): boolean {
  const parts = keys.split("+"), key = parts.at(-1)!.toLowerCase(), has = (name: string) => parts.includes(name);
  return event.key.toLowerCase() === key && (event.ctrlKey || event.metaKey) === has("Ctrl") && event.shiftKey === has("Shift") && event.altKey === has("Alt");
}

/** Gives an order by its name. */
export async function runCommand(list: readonly Command[], id: string, args: Args = {}): Promise<Result<unknown>> {
  const command = list.find((one) => one.id === id);
  if (!command) { const menu = String(id).split(".")[0], alike = list.filter((one) => one.id.startsWith(`${menu}.`)); return failed("no-such-command", `There is no command "${id}".`, `There are: ${(alike.length ? alike : list).slice(0, 24).map((one) => one.id).join(", ")}.`); }
  // On a piece that is named, it does not matter which one is selected.
  if (command.why !== undefined && !((typeof args.id === "string" || Array.isArray(args.ids) || typeof args.group === "string") && command.args?.includes("id")) && !(typeof args.path === "string" && command.args?.includes("path"))) return failed("not-now", command.why, "`commands()` tells which can be done now.");
  return command.run(args);
}
