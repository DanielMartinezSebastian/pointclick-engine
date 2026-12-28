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

/** Verbos del hotspot que tienen una rama aplicable en este contexto: su `defaultVerb` y luego en el orden del juego. */
export function getAvailableVerbs(hotspot: GameSceneHotspot, ctx: ConditionContext, verbs: readonly GameVerb[] = getVerbState().verbs): Verb[] {
  const available = verbs.map(({ id }) => id).filter((verb) => pickBranch(hotspot.verbs?.[verb], ctx) !== null);
  const first = hotspot.defaultVerb;
  return first !== undefined && available.includes(first) ? [first, ...available.filter((verb) => verb !== first)] : available;
}

/** El primero de los disponibles: el de un clic. `null` si ninguno. */
export function getDefaultVerb(hotspot: GameSceneHotspot, ctx: ConditionContext): Verb | null {
  return getAvailableVerbs(hotspot, ctx)[0] ?? null;
}

/** true si el hotspot es visible (sin `visibleWhen` siempre lo es). */
export function isHotspotVisible(hotspot: GameSceneHotspot, ctx: ConditionContext): boolean {
  // Quien se está manejando no es, además, un NPC.
  return hotspot.id !== getPartyState().active && evaluateCondition(hotspot.visibleWhen, ctx);
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/** Ramas de un verbo hecho con un ítem; `useItem` y `useItemDefault` son las de `use`. */
function itemBranches(hotspot: GameSceneHotspot, verb: Verb, itemId: string): Branch[] | undefined {
  const own = hotspot.withItem?.[verb];
  const find = (branches: Record<string, Branch[]> | undefined, key: string) => (branches && hasOwn(branches, key) ? branches[key] : undefined);
  if (verb !== "use") return find(own, itemId) ?? find(own, "*");
  return find(hotspot.useItem, itemId) ?? find(own, itemId) ?? hotspot.useItemDefault ?? find(own, "*");
}

/** Lo que responde un verbo cuando aquello a lo que se aplica no dice nada; `null` si tampoco él. */
export function verbFallback(verb: Verb, ctx: ConditionContext): Script | null {
  return pickBranch(getVerbState().verbs.find(({ id }) => id === verb)?.fallback, ctx);
}

/** Lo que necesitan los comandos de hotspot (inyectado desde createGameRuntime). */
export interface HotspotCommandDeps {
  emit(event: GameEvent): void;
  runScript(script: Script): ScriptRun;
}

/**
 * Registra `hotspot:interact`. Recibe `runScript` del secuenciador en lugar de
 * ampliar `registerRuntimeExecutors`: asi el secuenciador no sale del cierre de
 * `createGameRuntime` y cada modulo narrativo (hotspots, dialogos) se cablea igual.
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
      console.warn(`[hotspots] hotspot:interact — hotspot no encontrado en la escena activa: ${hotspotId}`);
      return noAction("not-found");
    }
    const ctx = getConditionContext();
    if (!isHotspotVisible(hotspot, ctx)) return noAction("hidden");

    // `useItem` es `use` con un ítem, y sin él no es nada.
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
    // Llega a `approach` y, con `approachFacing`, se gira hacia allí antes de actuar (como en el juego original).
    const arrive: Script = hotspot.approach
      ? [{ walkTo: hotspot.approach, ...(hotspot.approachExact ? { through: true } : {}) }, ...(hotspot.approachFacing ? [{ face: hotspot.approachFacing }] : [])]
      : [];
    // Un NPC o un temporizador puede cambiar las condiciones mientras se llega al objeto.
    const script: Script = [...arrive, { branch: branches ?? [] }];
    deps.runScript(script);
  });
}
