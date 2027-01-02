// The orders of the drawing table: what is drawn on it, a new sprite, and its frames.
import { done, failed, type Result } from "../result";
import type { Piece, Stage } from "../stage/stage";
import { beatsOf } from "../paint/timeline";
import type { Args, Command } from "./command";
import type { TableId } from "./tables";

/** The sizes that are offered for a new one. */
export const PAPERS: readonly (readonly [number, number])[] = [[16, 16], [32, 32], [48, 64], [64, 64], [96, 96], [128, 128]];
export const MOST_PAPER = 512;
export interface DrawDesk { t: (word: string) => string; stage: Stage; sceneId: string; frame: number; now: TableId; setFrame: (frame: number) => void; open: (table: TableId) => void; /** A picture that the game has, as a piece in its place. */ openLayer(path: string): Promise<Result<unknown>> }

export function drawCommands({ t, stage, sceneId, frame, now, setFrame, open, openLayer }: DrawDesk): Command[] {
  const { pieces, selected } = stage.getState(), piece = pieces.find(({ id }) => id === selected), here = now === "draw", none = piece ? undefined : t("Elige antes una pieza."), frames = piece ? beatsOf(piece).length : 0, alone = none ?? (frames > 1 ? undefined : t("Solo hay un fotograma."));
  const isSide = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= MOST_PAPER;
  /** It is on the table, from its first frame. */
  const lay = (one: Piece): Result<{ id: string }> => { stage.select(one.id); setFrame(0); open("draw"); return done({ id: one.id }); };
  const step = (id: string, label: string, keys: string, by: number): Command => ({ id: `frames.${id}`, menu: "draw", section: "Fotogramas", label: t(label), keys, near: true, why: alone, run: () => { setFrame((Math.min(frame, frames - 1) + by + frames) % frames); return done(undefined); } });
  return [
    { id: "draw.new", menu: "draw", section: "draw", label: t("Nuevo sprite"), args: `{ name?, width?, height? } → { id }: an empty one, to be painted, from 1 to ${MOST_PAPER} pixels each side. It stands in the room that is seen`, run: async ({ name, width = 64, height = 64 }: Args) => {
      if (!isSide(width) || !isSide(height)) return failed("bad-value", `\`width\` and \`height\` are whole numbers from 1 to ${MOST_PAPER}.`); const made = await stage.blank({ width, height, ...(typeof name === "string" && name.trim() ? { name: name.trim() } : { name: t("Sprite") }) }); return made.ok ? lay(made.value) : made;
    } },
    { id: "draw.open", menu: "draw", section: "draw", label: t("Dibujar sobre lo elegido"), why: none, args: "{ id? | path? } → { id }: a piece or, by its path, a picture that the room has (`layers.list`), to be painted. The picture becomes a piece in its place, and the one of the game is put away", run: async ({ id, path }: Args) => {
      if (typeof path === "string") { const made = await openLayer(path); return made.ok ? lay(made.value as Piece) : made; }
      const one = stage.getState().pieces.find((each) => each.id === (id ?? selected)); return !one ? failed("no-such-piece", `There is no piece "${String(id)}".`, "`draw.new` makes one.") : one.scene !== sceneId ? failed("other-room", `"${one.id}" is in another room.`, `Go to "${one.scene}" first.`) : lay(one);
    } },
    { id: "draw.back", menu: "draw", section: "draw", label: t("Volver a la escena"), why: here ? undefined : t("Ya estás en la escena."), run: () => { open("scene"); return done(undefined); } },
    step("previous", "Fotograma anterior", ",", -1), step("next", "Fotograma siguiente", ".", 1),
    { id: "frames.empty", menu: "draw", section: "Fotogramas", label: t("Fotograma vacío"), why: none ?? (piece?.paper ? undefined : t("Solo en los sprites que empiezan en blanco.")), args: "→ { frame }", run: async () => {
      const at = Math.min(frame, frames - 1), made = await stage.batch(async () => { const one = await stage.frame(piece!.id, at, { repeat: true }); if (!one.ok) return one; const clean = await stage.paint(piece!.id, one.value.frame, null); return clean.ok ? one : clean; }); if (made.ok) setFrame(made.value.frame); return made;
    } },
    { id: "draw.paper", menu: "draw", section: "orders", label: "draw.paper", silent: true, args: "{ id?, width, height }: the size of a sprite that began empty. What is painted outside stays, out of sight", run: async ({ id = selected, width, height }: Args) => (!isSide(width) || !isSide(height) ? failed("bad-value", `\`width\` and \`height\` are whole numbers from 1 to ${MOST_PAPER}.`) : stage.resize(String(id), width, height)) },
  ];
}
