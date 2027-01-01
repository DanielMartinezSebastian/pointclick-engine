// The orders to have the game played by itself, and to go to any of the moments that were found.
import { applySnapshot, getGameRuntime, type GameSnapshot } from "@pointclick-engine/engine-core";
import type { Explorer } from "../explore/explorer";
import type { Asked, End, Found, Step } from "../explore/look";
import { done, failed } from "../result";
import type { AdventureDesk } from "./adventureCommands";
import type { Command } from "./command";
import { contentOf, type ContentTree } from "./content";
import { flagsOf, stopScripts } from "./live";

/** What that key says anywhere in the game. */
function saidIn(tree: ContentTree, key: string): string[] {
  const out = new Set<string>(), into = (value: unknown): void => { if (Array.isArray(value)) value.forEach(into); else if (typeof value === "object" && value !== null) for (const [name, one] of Object.entries(value)) { if (name === key && typeof one === "string" && one) out.add(one); else into(one); } };
  into([tree.scenes, tree.items, tree.dialogues]); return [...out].sort();
}
/** The code of its own that the game asks for. */
export const callsOf = (tree: ContentTree) => saidIn(tree, "call");
/** What can be the end of a game, by kinds. Where it begins is not one. */
export const endsOf = (tree: ContentTree, from?: string | null): Record<"emit" | "flag" | "scene" | "item", string[]> => ({ emit: saidIn(tree, "emit"), flag: flagsOf(tree), scene: Object.keys(tree.scenes).filter((id, i) => (from ? id !== from : i > 0)), item: Object.keys(tree.items) });
const LIKE_AN_END = /(^|[^a-z])(the-?end|end|ending|fin|final|finished|over|won|win|credits|creditos|terminad[oa]|acabad[oa])([^a-z]|$)/i;
/** The one that is called like an end; `null`, none is. */
export function guessedEnd(tree: ContentTree, from?: string | null): End | null { for (const [kind, names] of Object.entries(endsOf(tree, from))) { const name = kind === "item" ? undefined : names.find((one) => LIKE_AN_END.test(one)); if (name !== undefined) return `${kind}:${name}`; } return null; }
const isThere = (tree: ContentTree, end: End, from?: string | null) => { const [kind, ...rest] = end.split(":"), names = (endsOf(tree, from) as Record<string, string[]>)[kind!]; return Boolean(names?.includes(rest.join(":"))); };
/** The end that is looked for: the one that was chosen, if it is still in the game. */
export const endFor = (tree: ContentTree, chosen: End | null | undefined, from?: string | null): End | null => (chosen === null ? null : chosen !== undefined && isThere(tree, chosen, from) ? chosen : guessedEnd(tree, from));
export const askedFor = (tree: ContentTree, end: End | null, from: string | null, locale: string, longer = false): Asked => ({ content: contentOf(tree), texts: tree.texts[locale] ?? {}, end, ...(from && tree.scenes[from] ? { from } : {}), calls: callsOf(tree), maxStates: longer ? 40000 : 4000, maxMs: longer ? 600_000 : 60_000 });

/** Puts the game that is running in that moment. */
export function goToMoment(after: GameSnapshot) {
  if (!getGameRuntime()) return failed("no-game", "There is no game under way."); stopScripts();
  return applySnapshot(after) ? done(undefined) : failed("no-such-room", `There is no longer a room "${after.sceneId}".`, "Look for the end again: `game.explore`.");
}
const plain = ({ after, ...step }: Step) => ({ ...step, moment: after !== null });
/** As an agent is told it: without the saved games. */
const told = ({ path, deadEnds, broken, ...rest }: Found) => ({ ...rest, path: path?.map(plain) ?? null, deadEnds: deadEnds.map((one) => one.map(plain)), broken: broken.map(({ path: way, message }) => ({ message, path: way.map(plain) })) });

export function exploreCommands({ t, stage, setView, written, locale, explorer, showPanel }: AdventureDesk & { explorer: Explorer }): Command[] {
  const noGame = written ? undefined : t("No hay ninguna partida en marcha."), searching = explorer.getState().status === "searching", none = () => failed("no-game", "There is no game under way.", "Begin it first.");
  const order = (id: string, args: string, run: Command["run"]): Command => ({ id, menu: "game", section: "orders", label: id, args, silent: true, run });
  return [
    { id: "game.explore", menu: "game", section: "check", label: t("Ver si se puede terminar"), why: noGame, args: "{ end?: emit:<event>, flag:<flag>, scene:<room>, item:<object> or null, from?: the room where it begins, longer?: true } → it plays the whole game by itself, trying everything: whether it can be finished (`finishable`), the shortest way (`path`), where one is left without a way out (`deadEnds`), what breaks (`broken`) and what nobody gets to (`unseen`)", run: async ({ end, from, longer }) => {
      const tree = stage.content(); if (!tree) return none(); if (from !== undefined && from !== null && !tree.scenes[String(from)]) return failed("no-such-room", `There is no room "${String(from)}".`, `There are: ${Object.keys(tree.scenes).join(", ")}.`);
      const start = from === undefined ? explorer.getState().from : from === null ? null : String(from); if (end !== undefined && end !== null && !isThere(tree, String(end), start)) return failed("no-such-end", `Nothing in the game is "${String(end)}".`, "`game.ends` tells what can be the end.");
      if (end !== undefined || from !== undefined) explorer.choose({ ...(end === undefined ? {} : { end: end === null ? null : String(end) }), from: start }); showPanel("check", true);
      const found = await explorer.search(askedFor(tree, endFor(tree, explorer.getState().end, start), start, locale, longer === true), stage.getState().edits); return found.ok ? done(told(found.value)) : found;
    } },
    { id: "game.explore.stop", menu: "game", section: "check", label: t("Dejar de buscar"), why: searching ? undefined : t("No está buscando."), run: () => { explorer.stop(); return done(undefined); } },
    order("game.ends", "() → what can be the end of the game, and which one is looked for (`end`)", () => { const tree = stage.content(), { end, from } = explorer.getState(); return tree ? done({ end: endFor(tree, end, from), ...endsOf(tree, from) }) : none(); }),
    order("game.step", "{ step: from 0, deadEnd?: which one, broken?: which one }: the game goes to just after that step of what `game.explore` found", ({ step, deadEnd, broken }) => {
      const { found } = explorer.getState(); if (!found) return failed("nothing-found", "Nothing has been looked for yet.", "`game.explore` does it."); const way = typeof deadEnd === "number" ? found.deadEnds[deadEnd] : typeof broken === "number" ? found.broken[broken]?.path : found.path, one = way?.[Number(step)];
      if (!one) return failed("no-such-step", "There is no such step.", way ? `That way has ${way.length}.` : "There is no such way."); if (!one.after) return failed("no-moment", "That is in the middle of a conversation.", "Choose the step before, or the one after."); setView({ room: false, space: null, thing: null }); return goToMoment(one.after);
    }),
  ];
}
