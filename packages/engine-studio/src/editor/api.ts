// `window.__editor`: the same orders as the menus, by their name, for an agent or a test. Everything goes in and comes out as JSON.
import { createStudioApi } from "../api";
import type { Kept } from "./keeper";
import { done, failed, type Result } from "../result";
import { roomsOf } from "./adventureCommands";
import { MENUS, runCommand, type Args, type Desk, commandsOf } from "./commands";

/** `ready`: when what was left the last time has been opened. No order is done before. */
export function createEditorApi(desk: () => Desk, { ready = Promise.resolve(), saved }: { ready?: Promise<void>; saved?: () => Kept } = {}) {
  const studio = createStudioApi(desk().stage);
  const listed = () => commandsOf(desk()).map(({ run: _, ...command }) => ({ ...command, can: command.why === undefined }));
  return {
    help: () => done({
      how: "`commands()` tells what there is and what can be done now; `run(id, args)` does it. Every answer is { ok: true, value } or { ok: false, error: { code, message, hint } }. `__studio` places and draws the pieces with more detail.",
      menus: MENUS.map(([id]) => id), also: { observe: "() → the room, the pieces, what is seen, and the game", commands: "(menu?) → the orders", run: "(id, args?)", batch: "([{ id, args? }, …]) → all of them or none: if one cannot be done, those before it are undone. A single thing to undo. Playing the game is not undone", snapshot: "() → the picture and where everything is in it", start: "commands that are worth knowing: file.save, room.new, things.list, things.add.hotspots, things.move, story.read, story.write, dialogue.new, items.new, game.check, content.find, content.set, content.changes, edit.group, history.list, history.go, layers.list, layers.open, assets.read, assets.paint, pixels.select, pixels.move, pixels.layers, frames.list, file.aseprite, play.see, play.act, play.at, perf.measure", compare: "({ png?, tolerance? }) → what has changed since" },
    }),
    observe() {
      const { view, game } = desk(), seen = studio.observe();
      return seen.ok ? done({ ...seen.value, work: view, ...(saved ? { saved: saved() } : {}), changes: Object.keys(desk().stage.getState().edits).length, game: game && { name: game.name, where: game.where(), held: game.held(), rooms: roomsOf(desk().stage.content(), game.rooms, desk().locale), moments: game.moments ?? [], items: game.items } }) : seen;
    },
    commands: (menu?: string) => done(listed().filter((command) => menu === undefined || command.menu === menu)),
    run: (id: string, args?: Args): Promise<Result<unknown>> => ready.then(() => runCommand(commandsOf(desk()), id, args)),
    batch: (orders: readonly { id: string; args?: Args }[]): Promise<Result<unknown[]>> => ready.then(() => desk().stage.batch(async () => {
      if (!Array.isArray(orders)) return failed("bad-value", "It takes a list of orders: [{ id, args? }, …]."); const out: unknown[] = [];
      for (const [i, { id, args }] of orders.entries()) { const made = await runCommand(commandsOf(desk()), id, args); if (!made.ok) return failed(made.error.code, `Order ${i + 1}, ${id}: ${made.error.message}`, made.error.hint); out.push(made.value ?? null); }
      return done(out);
    })),
    snapshot: studio.snapshot, compare: studio.compare,
  };
}
export type EditorApi = ReturnType<typeof createEditorApi>;
declare global { interface Window { /** Only with `?editor`. */ __editor?: EditorApi } }
