// `window.__editor`: the same orders as the menus, by their name, for an agent or a test. Everything goes in and comes out as JSON.
import { createStudioApi } from "../api";
import { done, type Result } from "../result";
import { MENUS, runCommand, type Args, type Desk, commandsOf } from "./commands";

export function createEditorApi(desk: () => Desk) {
  const studio = createStudioApi(desk().stage);
  const listed = () => commandsOf(desk()).map(({ run: _, ...command }) => ({ ...command, can: command.why === undefined }));
  return {
    help: () => done({
      how: "`commands()` tells what there is and what can be done now; `run(id, args)` does it. Every answer is { ok: true, value } or { ok: false, error: { code, message, hint } }. `__studio` places and draws the pieces with more detail.",
      menus: MENUS.map(([id]) => id), also: { observe: "() → the room, the pieces, what is seen, and the game", commands: "(menu?) → the orders", run: "(id, args?)", snapshot: "() → the picture and where everything is in it", start: "commands that are worth knowing: content.find, content.set, content.changes, layers.list, layers.open, assets.read, assets.paint, play.see, play.act, play.at, perf.measure", compare: "({ png?, tolerance? }) → what has changed since" },
    }),
    observe() {
      const { view, game } = desk(), seen = studio.observe();
      return seen.ok ? done({ ...seen.value, work: view, changes: Object.keys(desk().stage.getState().edits).length, game: game && { name: game.name, where: game.where(), held: game.held(), rooms: game.rooms, moments: game.moments ?? [], items: game.items } }) : seen;
    },
    commands: (menu?: string) => done(listed().filter((command) => menu === undefined || command.menu === menu)),
    run: (id: string, args?: Args): Promise<Result<unknown>> => runCommand(commandsOf(desk()), id, args),
    snapshot: studio.snapshot, compare: studio.compare,
  };
}
export type EditorApi = ReturnType<typeof createEditorApi>;
declare global { interface Window { /** Only with `?editor`. */ __editor?: EditorApi } }
