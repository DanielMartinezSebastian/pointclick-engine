import type { GameScene, GameSceneTransition, PlacedSceneItem, SceneInitialItem } from "../types";
import { getSceneState } from "../state/sceneStore";
import { sceneRegistry } from "../runtime/registry";
import type { Script } from "./actions";
import { pickBranch } from "./branches";
import { evaluateCondition, getConditionContext, type ConditionContext } from "./conditions";

/**
 * Declarative scene rules: three rules that used to be callbacks of the host (initial items, entrance script, and allowing or blocking exits) as data
 * of the scene. Everything in this module is pure except `getDeclaredScene`.
 *
 * Order when the host passes its callbacks too:
 * - Items: first `scene.initialItems`; then `getInitialPlacedItems`, which sees the declarative ones already added and adds its own after them.
 * - Entrance: first the script of `scene.onEnter`; then `onSceneEnter`.
 * - Exit: first `transition.when`/`blocked`; only if it lets through is `canLeaveScene` asked, which can veto. If `when` fails, `canLeaveScene` is
 *   not called.
 */

/** The declarative fields of a scene that hosts use. */
export type DeclaredSceneRules = Pick<GameScene, "initialItems" | "onEnter">;

/**
 * Initial items whose `when` holds in `ctx` (without `when`, always), in order. `null` if the scene declares no `initialItems` (the host can use its
 * callback). Every `when` is evaluated against the same `ctx` (the state before adding them). An item without `sceneId` gets `sceneId`.
 */
export function resolveInitialItems(
  sceneId: string,
  initialItems: SceneInitialItem[] | undefined,
  ctx: ConditionContext,
): PlacedSceneItem[] | null {
  if (!Array.isArray(initialItems)) return null;
  const out: PlacedSceneItem[] = [];
  for (const entry of initialItems) {
    if (!entry || !entry.item) continue;
    if (!evaluateCondition(entry.when, ctx)) continue;
    out.push(entry.item.sceneId === undefined ? { ...entry.item, sceneId } : entry.item);
  }
  return out;
}

/** Script of the first branch of `onEnter` that holds, or `null` (no `onEnter`, or none holds). */
export function resolveEnterScript(
  onEnter: DeclaredSceneRules["onEnter"],
  ctx: ConditionContext,
): Script | null {
  return pickBranch(onEnter, ctx);
}

export type TransitionGate = { allowed: true } | { allowed: false; blocked: Script };

/**
 * Decides whether an exit is allowed by its `when` (for every type of exit). Without `when`, it is. If it does not hold, it returns the script
 * `blocked` (or `[]`).
 */
export function evaluateTransitionGate(
  transition: Pick<GameSceneTransition, "when" | "blocked">,
  ctx: ConditionContext,
): TransitionGate {
  if (evaluateCondition(transition.when, ctx)) return { allowed: true };
  return { allowed: false, blocked: Array.isArray(transition.blocked) ? transition.blocked : [] };
}

/**
 * Declarative rules of the scene `sceneId`: the active scene if the id matches, or the one registered in the runtime. `undefined` if it is not known.
 */
export function getDeclaredScene(sceneId: string): DeclaredSceneRules | undefined {
  const active = getSceneState();
  if (active.sceneId === sceneId) return active.scene;
  return sceneRegistry.get(sceneId);
}

/** Condition context for `sceneId`, with the given placed items (before adding the initial ones, for example). */
export function getSceneRuleContext(sceneId: string, placedItems?: PlacedSceneItem[]): ConditionContext {
  const ctx = getConditionContext();
  return { ...ctx, sceneId, ...(placedItems ? { placedItems } : {}) };
}
