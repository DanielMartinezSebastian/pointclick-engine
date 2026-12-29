import type { CommandHandler } from "../commands/CommandHandler";
import type { GameEvent } from "../events/types";
import { getInventoryState } from "../state/inventoryStore";
import type { Verb } from "../types";
import type { Branch, Script, ScriptRun } from "./actions";
import { pickBranch } from "./branches";
import { getConditionContext, type ConditionContext } from "./conditions";
import { verbFallback } from "./hotspots";

/** The least `resolveCombine` needs from an item (`ItemDefinition` and `GameItemConfig` both do). */
export type CombinableItem = { id: string; combine?: Record<string, Branch[]>; use?: Branch[]; verbs?: Partial<Record<Verb, Branch[]>> };

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/**
 * Looks for the rule in `a.combine[b]` and, if there is none, in `b.combine[a]`. Returns the script of the first branch that holds, or `null` if
 * there is none.
 */
export function resolveCombine(
  a: CombinableItem,
  b: CombinableItem,
  ctx: ConditionContext,
): Script | null {
  if (a.combine && hasOwn(a.combine, b.id)) return pickBranch(a.combine[b.id], ctx);
  if (b.combine && hasOwn(b.combine, a.id)) return pickBranch(b.combine[a.id], ctx);
  return null;
}

/** What the combine command needs (injected by createGameRuntime). */
export interface CombineCommandDeps {
  emit(event: GameEvent): void;
  runScript(script: Script): ScriptRun;
  getItem(id: string): CombinableItem | undefined;
}

/**
 * Registers `inventory:combine`. The script decides the result (`removeItem`, `giveItem`, `say`): the command does not take or give items by itself.
 */
export function registerCombineCommands(commands: CommandHandler, deps: CombineCommandDeps): void {
  commands.register("inventory:combine", (cmd) => {
    const { itemId, withItemId } = cmd;
    const base = { itemId, withItemId };
    const fail = () => deps.emit({ type: "item:combineFailed", ...base });

    if (itemId === withItemId) return fail();

    const slots = getInventoryState().slots;
    const inInventory = (id: string) => slots.some((slot) => slot?.id === id);
    if (!inInventory(itemId) || !inInventory(withItemId)) return fail();

    const a = deps.getItem(itemId);
    const b = deps.getItem(withItemId);
    if (!a || !b) return fail();

    const script = resolveCombine(a, b, getConditionContext());
    if (script === null) return fail();

    deps.emit({ type: "item:combined", ...base });
    deps.runScript(script);
  });

  // Using an item from the inventory: the first branch of its `use` that holds. Without one, or without the item in the inventory, `item:useFailed`.
  commands.register("inventory:use", (cmd) => {
    const { itemId } = cmd;
    const fail = () => deps.emit({ type: "item:useFailed", itemId });
    if (!getInventoryState().slots.some((slot) => slot?.id === itemId)) return fail();
    const item = deps.getItem(itemId);
    const script = item?.use ? pickBranch(item.use, getConditionContext()) : null;
    if (script === null || script === undefined) return fail();
    deps.emit({ type: "item:used", itemId });
    deps.runScript(script);
  });

  // Any other verb on an item of the inventory; `use` without a branch of its own is the one above.
  commands.register("inventory:interact", ({ itemId, verb }) => {
    const base = { itemId, verb };
    if (!getInventoryState().slots.some((slot) => slot?.id === itemId)) return deps.emit({ type: "item:noAction", ...base, reason: "missing-item" });
    const item = deps.getItem(itemId), ctx = getConditionContext();
    const script = pickBranch(item?.verbs?.[verb], ctx) ?? (verb === "use" ? pickBranch(item?.use, ctx) : null);
    const answer = script ?? verbFallback(verb, ctx);
    deps.emit(script ? { type: "item:interacted", ...base } : { type: "item:noAction", ...base, reason: answer ? "fallback" : "no-rule" });
    if (answer) deps.runScript(answer);
  });
}
