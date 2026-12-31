// The orders for the pixels of a drawing: what is chosen, and its painted layers. The editor of a game and the sprite lab have the same ones.
import { boxPoints, fillPoints, hexAt, isHex, type Point } from "../paint/paint";
import type { Easel } from "../paint/easel";
import { layerOf } from "../paint/layers";
import { boxOf, keyOf, TURNS, type Joining } from "../paint/select";
import { done, failed, type Result } from "../result";
import type { Args, Command } from "./command";

type Answer = Result<unknown> | Promise<Result<unknown>>;
const JOININGS: readonly Joining[] = ["new", "add", "take", "cross"];
const pointsIn = (value: unknown): Point[] | null => (Array.isArray(value) && value.every((one) => Array.isArray(one) && one.length === 2 && one.every(Number.isInteger)) ? (value as Point[]) : null);

/** `target`: the frame that is told, or the one that is seen. `which`, how it is told: `id?, frame?`. */
export function pixelCommands<T>({ easel, target, now, t, menu, which, near }: { easel: Easel<T>; target: (args: Args) => Result<T>; /** The one that is seen; `null`, none. */ now: T | null; t: (word: string) => string; menu: string; which: string; /** Its keys are only for whoever is on the drawing. */ near?: true }): Command[] {
  const board = now === null ? null : easel.board(now), { kept, layer: wanted, colour } = easel.getState(), chosen = board && easel.selection(board.id), layers = board?.layers ?? [], used = layerOf(layers, wanted), args = `{ ${which} }`, own = near ? { near } : {};
  const nothing = board ? undefined : t("Elige antes una pieza."), none = nothing ?? (chosen ? undefined : t("Selecciona antes unos píxeles.")), unpainted = nothing ?? (used ? undefined : t("Todavía no hay nada pintado."));
  const on = (what: (target: T, args: Args) => Answer) => (args: Args): Answer => { const found = target(args); return found.ok ? what(found.value, args) : found; };
  const one = (id: string, section: string, label: string, why: string | undefined, run: (target: T, args: Args) => Answer, keys?: string, takes = args): Command => ({ id: `pixels.${id}`, menu, section, label: t(label), why, args: takes, ...(keys ? { keys, ...own } : {}), run: on(run) });
  const order = (id: string, takes: string, run: (target: T, args: Args) => Answer): Command => ({ id: `pixels.${id}`, menu, section: "orders", label: id, args: takes, silent: true, run: on(run) });
  const layerId = (args: Args) => (typeof args.layer === "string" ? args.layer : undefined), CHOICE = "Selección de píxeles", LAYERS = "Capas pintadas";

  return [
    one("all", CHOICE, "Todo el dibujo", nothing, (at) => easel.selectAll(at), "Ctrl+A"), one("none", CHOICE, "No seleccionar nada", none, () => easel.none(), "Escape"), one("invert", CHOICE, "Lo contrario", nothing, (at) => easel.invert(at), "Ctrl+I"),
    one("copy", CHOICE, "Copiar los píxeles", none, (at) => easel.copy(at), "Ctrl+C"), one("cut", CHOICE, "Cortar los píxeles", none, (at) => easel.cut(at), "Ctrl+X"), one("paste", CHOICE, "Pegar los píxeles", nothing ?? (kept ? undefined : t("No has copiado nada.")), (at) => easel.paste(at), "Ctrl+V"),
    one("clear", CHOICE, "Borrar lo seleccionado", none, (at) => easel.fill(at, ""), "Delete"), one("fill", CHOICE, "Rellenar con el color", none, (at, { colour: hex }) => easel.fill(at, typeof hex === "string" ? hex : colour), "Ctrl+Enter", `{ ${which}, colour? }`),
    one("flip-x", CHOICE, "Voltear en horizontal", none, (at) => easel.turn(at, "flip-x"), "Shift+H"), one("flip-y", CHOICE, "Voltear en vertical", none, (at) => easel.turn(at, "flip-y"), "Shift+V"), one("left", CHOICE, "Girar a la izquierda", none, (at) => easel.turn(at, "left")), one("right", CHOICE, "Girar a la derecha", none, (at) => easel.turn(at, "right"), "Shift+R"),

    one("layer.add", LAYERS, "Nueva capa", nothing, (at, { name }) => easel.addLayer(at, typeof name === "string" ? name : undefined), "Shift+N", `{ ${which}, name? }: it is the one that is painted on from then on`), one("layer.duplicate", LAYERS, "Duplicar la capa", unpainted, (at, args) => easel.copyLayer(at, layerId(args)), undefined, `{ ${which}, layer? }`),
    one("layer.merge", LAYERS, "Unir con la de abajo", unpainted ?? (used !== layers[0] ? undefined : t("Debajo solo está el dibujo.")), (at, args) => easel.mergeLayer(at, layerId(args)), "Ctrl+E", `{ ${which}, layer? }`), one("layer.remove", LAYERS, "Quitar la capa", unpainted, (at, args) => easel.removeLayer(at, layerId(args)), undefined, `{ ${which}, layer? }`),

    // For whoever gives orders by name. Places are those of the letters of a drawing that is read: from its corner.
    order("select", `{ ${which}, box: [x, y, width, height] | points: [[x, y], …] | like: [x, y] | colour: "#rrggbb", how?: "new" | "add" | "take" | "cross" }: \`like\` takes what is joined to that pixel and has its colour. What is painted then stays inside`, (at, { box, points, like, colour: hex, how = "new" }) => {
      const picture = easel.board(at)?.picture; if (!picture) return failed("nothing-to-paint", "There is no drawing there."); if (!JOININGS.includes(how as Joining)) return failed("bad-value", `\`how\` is one of: ${JOININGS.join(", ")}.`); const { foot } = picture, spot = like === undefined ? null : pointsIn([like])?.[0];
      const list = Array.isArray(box) && box.length === 4 && box.every(Number.isInteger) && box[2] > 0 && box[3] > 0 ? boxPoints([box[0], box[1]], [box[0] + box[2] - 1, box[1] + box[3] - 1], true) : points !== undefined ? pointsIn(points) : spot ? fillPoints(picture, spot)
        : isHex(hex) ? Array.from({ length: picture.width * picture.height }, (_, i): Point => [i % picture.width, Math.floor(i / picture.width)]).filter(([x, y]) => hexAt(picture, x, y) === hex.toLowerCase()) : null;
      if (!list) return failed("bad-value", "It needs `box`, `points`, `like` or `colour`, with whole numbers.", "pixels.select { box: [4, 2, 8, 8] }"); return easel.select(at, list.map(([x, y]) => keyOf([x - foot.x, y - foot.y])), how as Joining);
    }),
    order("move", `{ ${which}, dx?, dy?, copy? }: what is selected, over the rest. While nothing else is done, moving it again does not take what it was over`, (at, { dx = 0, dy = 0, copy }) => easel.move(at, Number(dx), Number(dy), copy === true)),
    order("turn", `{ ${which}, how: ${TURNS.map((how) => `"${how}"`).join(" | ")} }`, (at, { how }) => { const found = TURNS.find((one) => one === how); return found ? easel.turn(at, found) : failed("bad-value", `\`how\` is one of: ${TURNS.join(", ")}.`); }),
    order("layers", `{ ${which} } → the painted layers, from the back, the one that is painted on and what is selected. Under them all is the drawing`, (at) => { const seen = easel.board(at); if (!seen) return failed("nothing-to-paint", "There is no drawing there."); const chosen = easel.selection(seen.id), box = chosen && boxOf(chosen), { foot } = seen.picture; return done({ layers: (seen.layers ?? []).map(({ id, name, hidden = false, locked = false, opacity = 100 }) => ({ id, name, hidden, locked, opacity })), using: layerOf(seen.layers, easel.getState().layer)?.id ?? null, only: easel.getState().only, selected: box && { pixels: chosen.size, box: [box.x + foot.x, box.y + foot.y, box.width, box.height] } }); }),
    order("layer", `{ ${which}, layer?, use?, name?, opacity?, hidden?, locked?, to?, only? }: changes one, by its id or its name. use: it is painted on from now on. to: its place, counting from the back. only: what is moved and copied is what is painted on it, and not what is seen`, (at, args) => {
      const { name, opacity, hidden, locked, to, use, only } = args, id = layerId(args), found = easel.board(at)?.layers?.find((layer) => layer.id === id || layer.name === id); if (id !== undefined && !found) return easel.changeLayer(at, id, {});
      if (opacity !== undefined && !(typeof opacity === "number" && opacity >= 0 && opacity <= 100)) return failed("bad-value", "`opacity` goes from 0 to 100."); if (to !== undefined && !Number.isInteger(to)) return failed("bad-value", "`to` is a whole number, from 0."); if (typeof only === "boolean") easel.only(only); if (use === true && found) easel.use(found.id);
      const patch = { ...(typeof name === "string" ? { name } : {}), ...(typeof opacity === "number" ? { opacity } : {}), ...(typeof hidden === "boolean" ? { hidden } : {}), ...(typeof locked === "boolean" ? { locked } : {}), ...(typeof to === "number" ? { to } : {}) }; return Object.keys(patch).length ? easel.changeLayer(at, id, patch) : done(undefined);
    }),
  ];
}
