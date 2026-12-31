import type { CommandHandler } from "../commands/CommandHandler";
import type { GameEvent } from "../events/types";
import type { Branch, ScriptRun, Script } from "./actions";
import { getInventoryState } from "../state/inventoryStore";
import { getSceneState } from "../state/sceneStore";
import { getPartyState } from "../state/partyStore";
import { getVerbState } from "../state/verbStore";
import type { GameSceneHotspot, GameVerb, Verb } from "../types";
import { pickBranch } from "./branches";
import { evaluateCondition, getConditionContext, type ConditionContext } from "./conditions";

/** Verbs of the hotspot with a branch that holds in this context: its `defaultVerb` and then in the order of the game. */
export function getAvailableVerbs(hotspot: GameSceneHotspot, ctx: ConditionContext, verbs: readonly GameVerb[] = getVerbState().verbs): Verb[] {
  const available = verbs.map(({ id }) => id).filter((verb) => pickBranch(hotspot.verbs?.[verb], ctx) !== null);
  const first = hotspot.defaultVerb;
  return first !== undefined && available.includes(first) ? [first, ...available.filter((verb) => verb !== first)] : available;
}

/** The first of those available: the one a click does. `null` if none. */
export function getDefaultVerb(hotspot: GameSceneHotspot, ctx: ConditionContext): Verb | null {
  return getAvailableVerbs(hotspot, ctx)[0] ?? null;
}

/** true if the hotspot is visible (without `visibleWhen` it always is). */
export function isHotspotVisible(hotspot: GameSceneHotspot, ctx: ConditionContext): boolean {
  // Whoever is being played is not an NPC as well.
  return hotspot.id !== getPartyState().active && evaluateCondition(hotspot.visibleWhen, ctx);
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/** Branches of a verb done with an item; `useItem` and `useItemDefault` are those of `use`. */
function itemBranches(hotspot: GameSceneHotspot, verb: Verb, itemId: string): Branch[] | undefined {
  const own = hotspot.withItem?.[verb];
  const find = (branches: Record<string, Branch[]> | undefined, key: string) => (branches && hasOwn(branches, key) ? branches[key] : undefined);
  if (verb !== "use") return find(own, itemId) ?? find(own, "*");
  return find(hotspot.useItem, itemId) ?? find(own, itemId) ?? hotspot.useItemDefault ?? find(own, "*");
}

/** Whether the hotspot has something of its own to say of that verb with that item, and not what it says of any other. */
export function hasItemRule(hotspot: GameSceneHotspot, verb: Verb, itemId: string, ctx: ConditionContext): boolean {
  const own = hotspot.withItem?.[verb], branches = (verb === "use" && hotspot.useItem && hasOwn(hotspot.useItem, itemId) ? hotspot.useItem[itemId] : undefined) ?? (own && hasOwn(own, itemId) ? own[itemId] : undefined);
  return pickBranch(branches, ctx) !== null;
}

/** What a verb answers when the thing it is applied to says nothing; `null` if the verb does not either. */
export function verbFallback(verb: Verb, ctx: ConditionContext): Script | null {
  return pickBranch(getVerbState().verbs.find(({ id }) => id === verb)?.fallback, ctx);
}

/** What the hotspot commands need (injected by createGameRuntime). */
export interface HotspotCommandDeps {
  emit(event: GameEvent): void;
  runScript(script: Script): ScriptRun;
}

/**
 * Registers `hotspot:interact`. It takes the sequencer's `runScript` instead of extending `registerRuntimeExecutors`: that way the sequencer does not
 * leave the closure of `createGameRuntime`, and every narrative module (hotspots, dialogues) is wired the same way.
 */
export function registerHotspotCommands(commands: CommandHandler, deps: HotspotCommandDeps): void {
  commands.register("hotspot:interact", (cmd) => {
    const { hotspotId, verb } = cmd;
    const itemId = cmd.itemId;
    const base = { hotspotId, verb, ...(itemId !== undefined ? { itemId } : {}) };
    const noAction = (reason: "not-found" | "hidden" | "missing-item" | "no-rule" | "fallback") =>
      deps.emit({ type: "hotspot:noAction", ...base, reason });

    const hotspot = getSceneState().scene.hotspots?.find((h) => h.id === hotspotId);
    if (!hotspot) {
      console.warn(`[hotspots] hotspot:interact: hotspot not found in the active scene: ${hotspotId}`);
      return noAction("not-found");
    }
    const ctx = getConditionContext();
    if (!isHotspotVisible(hotspot, ctx)) return noAction("hidden");

    // `useItem` is `use` with an item, and without one it is nothing.
    const asked = verb === "useItem" ? "use" : verb;
    if (itemId !== undefined ? !getInventoryState().slots.some((s) => s?.id === itemId) : verb === "useItem") return noAction("missing-item");
    const branches = itemId === undefined ? hotspot.verbs?.[asked] : itemBranches(hotspot, asked, itemId);

    if (pickBranch(branches, ctx) === null) {
      const fallback = verbFallback(asked, ctx);
      noAction(fallback === null ? "no-rule" : "fallback");
      if (fallback !== null) deps.runScript(fallback);
      return;
    }

    deps.emit({ type: "hotspot:interacted", ...base });
    // Reaches `approach` and, with `approachFacing`, turns that way before acting (as in the original game).
    const arrive: Script = hotspot.approach
      ? [{ walkTo: hotspot.approach, ...(hotspot.approachExact ? { through: true } : {}) }, ...(hotspot.approachFacing ? [{ face: hotspot.approachFacing }] : [])]
      : [];
    // An NPC or a timer can change the conditions on the way to the object.
    const script: Script = [...arrive, { branch: branches ?? [] }];
    deps.runScript(script);
  });
}
