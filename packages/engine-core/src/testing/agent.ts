// Playing without knowing the solution: what can be seen, what can be done now, and what happened on doing it. For AI agents, and for `explore`.
import { translate } from "../game/i18n/translator";
import { resolveCombine, type CombinableItem } from "../game/narrative/combine";
import { getConditionContext, type ConditionContext } from "../game/narrative/conditions";
import { getAvailableVerbs, hasItemRule, isHotspotVisible } from "../game/narrative/hotspots";
import { evaluateTransitionGate, getSceneRuleContext } from "../game/narrative/sceneRules";
import { pickBranch } from "../game/narrative/branches";
import type { GameContent } from "../game/narrative/validateContent";
import { getDialogueState } from "../game/state/dialogueStore";
import { getInventoryState } from "../game/state/inventoryStore";
import { getPlacedItemsState } from "../game/state/placedItemsReactiveStore";
import { getSceneState } from "../game/state/sceneStore";
import { getWorldState, type FlagValue } from "../game/state/worldStateStore";
import type { Verb } from "../game/types";
import { createPlaythrough, type Playthrough, type PlaythroughOptions } from "./playthrough";

/** Something that can be done. It is plain data: it can be written down and done again. */
export type AgentAction =
  | { do: "interact"; verb: Verb; on: string; item?: string }
  | { do: "item"; verb: Verb; item: string }
  | { do: "combine"; item: string; with: string }
  | { do: "pickUp"; id: string }
  | { do: "choose"; answer: number }
  | { do: "go"; exit: string };

/** What the answer to an order is. `code` does not change; `message` and `hint` are to be read. */
export type AgentResult<T> = { ok: true; value: T } | { ok: false; error: { code: AgentErrorCode; message: string; hint?: string } };
export type AgentErrorCode = "not-now" | "no-such-action" | "stuck" | "script-failed";

export interface AgentLine { text: string; speaker?: string }
/** What whoever plays can see. */
export interface Observation {
  scene: { id: string; name: string };
  things: { id: string; name: string; kind: "thing" | "person"; verbs: Verb[] }[];
  /** What is lying about to be taken. */
  items: { id: string; item: string; name: string }[];
  exits: { id: string; to: string; open: boolean }[];
  inventory: { id: string; name: string }[];
  /** The conversation that waits for an answer. */
  conversation: { speaker?: string; line: string; answers: { answer: number; text: string }[] } | null;
  /** Only with `inside: true`: what the game knows and whoever plays does not. */
  flags?: Record<string, FlagValue>;
}
export interface Outcome {
  said: AgentLine[];
  /** What is different now. */
  scene?: string;
  gained: string[];
  lost: string[];
  /** Events that the content sends to the page (`act.emit`): the end of the game, for example. */
  events: string[];
  /** Nobody had anything to say about it. */
  nothing: boolean;
  now: Observation;
}
export interface AgentOptions extends PlaythroughOptions {
  /** The words, by key. Without them, those of the registered dictionaries or, if there are none, the keys. */
  texts?: Readonly<Record<string, string>>;
  /**
   * Shows also what whoever plays does not know: the flags, and only those uses of an item that have an answer of their own. By default, everything that can be tried is offered, as in the
   * game: it does not give anything away.
   */
  inside?: boolean;
}
export interface Agent {
  play: Playthrough;
  observe(): Observation;
  /** What can be done now, each with a sentence. Any of them can be given to `act`. */
  legalActions(): { action: AgentAction; text: string }[];
  act(action: AgentAction): Promise<AgentResult<Outcome>>;
  dispose(): void;
}

const same = (a: AgentAction, b: AgentAction) => { const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof AgentAction>; return [...keys].every((key) => a[key] === b[key]); };

/** Reads the state of the game that is being played. */
function reader(content: GameContent, { texts, inside = false }: AgentOptions) {
  const words = (key: string | undefined) => (key === undefined ? "" : texts?.[key] ?? translate(key)), defined = new Map((content.items ?? []).map((item) => [item.id, item]));
  const visible = (ctx: ConditionContext) => (getSceneState().scene.hotspots ?? []).filter((hotspot) => isHotspotVisible(hotspot, ctx));
  const held = () => [...new Set(getInventoryState().slots.flatMap((slot) => (slot ? [slot.id] : [])))];
  const lying = () => { const { sceneId } = getSceneState(); return getPlacedItemsState().items.filter((item) => item.sceneId === sceneId && item.canPickup); };
  const nameOf = (id: string) => words(defined.get(id)?.name ?? id);
  const speakerOf = (speaker: string | undefined) => (speaker === undefined ? undefined : words(getSceneState().scene.npcs?.find((npc) => npc.id === speaker)?.name ?? speaker));

  function observe(): Observation {
    const ctx = getConditionContext(), { sceneId, scene } = getSceneState(), people = new Set(scene.npcs?.map((npc) => npc.id)), talk = getDialogueState(), rules = getSceneRuleContext(sceneId);
    return {
      scene: { id: sceneId, name: words(content.scenes.find((one) => one.id === sceneId)?.label ?? sceneId) },
      things: visible(ctx).map((hotspot) => ({ id: hotspot.id, name: words(hotspot.label), kind: people.has(hotspot.id) ? "person" : "thing", verbs: getAvailableVerbs(hotspot, ctx) })),
      items: lying().map((item) => ({ id: item.id, item: item.itemId, name: nameOf(item.itemId) })),
      exits: (scene.transitions ?? []).map((exit) => ({ id: exit.id, to: exit.targetSceneId, open: evaluateTransitionGate(exit, rules).allowed })),
      inventory: held().map((id) => ({ id, name: nameOf(id) })),
      conversation: talk.choices.length ? { ...(talk.speaker === undefined ? {} : { speaker: speakerOf(talk.speaker)! }), line: words(talk.lineKey), answers: talk.choices.map(({ index, textKey }) => ({ answer: index, text: words(textKey) })) } : null,
      ...(inside ? { flags: { ...getWorldState().flags } } : {}),
    };
  }

  function legalActions(): { action: AgentAction; text: string }[] {
    const ctx = getConditionContext(), talk = getDialogueState();
    // In a conversation there is nothing else to do.
    if (talk.choices.length) return talk.choices.map(({ index, textKey }) => ({ action: { do: "choose", answer: index }, text: `Say: ${words(textKey)}` }));
    const items = held(), { sceneId, scene } = getSceneState(), rules = getSceneRuleContext(sceneId), out: { action: AgentAction; text: string }[] = [];
    for (const hotspot of visible(ctx)) {
      const name = words(hotspot.label);
      for (const verb of getAvailableVerbs(hotspot, ctx)) out.push({ action: { do: "interact", verb, on: hotspot.id }, text: `${verb}: ${name}` });
      for (const item of items) if (!inside || hasItemRule(hotspot, "use", item, ctx)) out.push({ action: { do: "interact", verb: "use", on: hotspot.id, item }, text: `use ${nameOf(item)} on ${name}` });
    }
    for (const item of lying()) out.push({ action: { do: "pickUp", id: item.id }, text: `pick up: ${nameOf(item.itemId)}` });
    for (const exit of scene.transitions ?? []) if (!inside || evaluateTransitionGate(exit, rules).allowed) out.push({ action: { do: "go", exit: exit.id }, text: `go to: ${exit.targetSceneId}` });
    for (const [i, a] of items.entries()) {
      const item = defined.get(a) as CombinableItem | undefined;
      for (const verb of new Set([...(item?.use ? ["use"] : []), ...Object.keys(item?.verbs ?? {})])) if (pickBranch(verb === "use" ? item!.use ?? item!.verbs?.use : item!.verbs?.[verb], ctx)) out.push({ action: { do: "item", verb, item: a }, text: `${verb}: ${nameOf(a)} (carried)` });
      for (const b of items.slice(i + 1)) { const other = defined.get(b) as CombinableItem | undefined; if (!inside || (item && other && resolveCombine(item, other, ctx))) out.push({ action: { do: "combine", item: a, with: b }, text: `join ${nameOf(a)} and ${nameOf(b)}` }); }
    }
    return out;
  }
  return { observe, legalActions, words, speakerOf };
}

/**
 * A game of `content` for somebody who does not know how it ends: it looks (`observe`), chooses among what can be done (`legalActions`) and does it (`act`). Headless and in milliseconds, over
 * `createPlaythrough`; like it, one at a time for each process.
 */
export async function createAgent(content: GameContent, options: AgentOptions = {}): Promise<Agent> {
  const heard: AgentLine[] = [], events: string[] = []; let nothing = false;
  const read = reader(content, options);
  const play = createPlaythrough(content, {
    ...options,
    onRuntime: (runtime) => {
      runtime.on("dialog:triggered", ({ text, dialogKey, speaker }) => { const name = read.speakerOf(speaker); heard.push({ text: dialogKey === undefined ? text : options.texts?.[dialogKey] ?? text, ...(name === undefined ? {} : { speaker: name }) }); });
      runtime.on("custom", ({ name }) => events.push(name));
      runtime.on("hotspot:noAction", ({ reason }) => { nothing ||= reason !== "fallback"; });
      runtime.on("item:noAction", ({ reason }) => { nothing ||= reason !== "fallback"; });
      runtime.on("item:combineFailed", () => { nothing = true; });
      options.onRuntime?.(runtime);
    },
  });
  await play.settle();

  const doing = (action: AgentAction): Promise<void> => {
    switch (action.do) {
      case "interact": return play.interact(action.verb, action.on, action.item);
      case "item": return action.verb === "use" ? (play.runtime.executeCommand({ type: "inventory:use", itemId: action.item }), play.settle()) : play.interactItem(action.verb, action.item);
      case "combine": return play.combine(action.item, action.with);
      case "pickUp": return play.pickUp(action.id);
      case "choose": return play.choose(action.answer);
      case "go": return play.goThrough(action.exit);
    }
  };
  return {
    play, observe: read.observe, legalActions: read.legalActions,
    async act(action) {
      const legal = read.legalActions();
      if (!legal.some((one) => same(one.action, action))) {
        const alike = legal.filter((one) => one.action.do === action?.do).map(({ action }) => JSON.stringify(action)), known = ["interact", "item", "combine", "pickUp", "choose", "go"].includes(action?.do);
        return { ok: false, error: { code: known ? "not-now" : "no-such-action", message: `This cannot be done now: ${JSON.stringify(action)}.`, hint: alike.length ? `Like it, there are: ${alike.slice(0, 12).join(" ")}` : `Now there are: ${[...new Set(legal.map(({ action }) => action.do))].join(", ") || "none"}.` } };
      }
      heard.length = 0; events.length = 0; nothing = false; const before = play.state();
      try { await doing(action); } catch (error) { const message = error instanceof Error ? error.message : String(error); return { ok: false, error: { code: /does not converge/.test(message) ? "stuck" : "script-failed", message, hint: "A script waits for something that never comes. It is a mistake of the content, and not of the order." } }; }
      const after = play.state(), left = [...before.inventory], gained = after.inventory.filter((id) => { const at = left.indexOf(id); if (at < 0) return true; left.splice(at, 1); return false; });
      return { ok: true, value: { said: [...heard], ...(after.sceneId === before.sceneId ? {} : { scene: after.sceneId }), gained, lost: left, events: [...events], nothing, now: read.observe() } };
    },
    dispose: () => play.dispose(),
  };
}
