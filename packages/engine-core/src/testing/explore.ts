// Can it be finished? It tries everything that can be done, from every place it gets to, until there is nothing new.
import { getPlacedItemsState } from "../game/state/placedItemsReactiveStore";
import { getWorldState } from "../game/state/worldStateStore";
import type { GameSnapshot } from "../game/state/saveGame";
import type { GameContent } from "../game/narrative/validateContent";
import { createAgent, type Agent, type AgentAction, type AgentOptions, type AgentResult, type Observation, type Outcome } from "./agent";

export interface ExploreOptions extends Omit<AgentOptions, "inside" | "snapshot"> {
  /** Whether the game is over, with what has just happened. */
  finished(outcome: Outcome): boolean;
  /** Different states that it looks at before giving up. 4000 by default. */
  maxStates?: number;
  /** How long it can take (ms). 60 000 by default. */
  maxMs?: number;
  /** Called with each new state, with how many there are. */
  onState?(states: number): void;
}
export interface Exploration {
  /** `"unknown"`: it gave up before seeing everything. */
  finishable: boolean | "unknown";
  /** The shortest way there, to be played again with `replay`. */
  path: AgentAction[] | null;
  states: number;
  /** It has seen everything there is to see. Without it, the rest of the lists are only what has been seen. */
  complete: boolean;
  /** Places from which the end can no longer be reached, by the shortest way to each. The first ones. */
  deadEnds: { path: AgentAction[]; at: Observation }[];
  /** Scenes and items that nobody gets to see or to have. */
  unseen: { scenes: string[]; items: string[] };
  /** Orders that broke the game. */
  broken: { path: AgentAction[]; message: string }[];
}

interface Node { snapshot: GameSnapshot; from: number; steps: AgentAction[]; next: Set<number>; ends: boolean }
const DEAD_ENDS = 5;

/** What makes two moments the same one. Where he stands does not count, nor which answers have already been given (`once`): there would be thousands of the same thing. */
function keyOf({ play }: Agent): string {
  const { sceneId, inventory, flags } = play.state();
  return JSON.stringify([sceneId, [...inventory].sort(), Object.entries(flags).filter(([name, value]) => value !== false && !name.startsWith("dlg.")).sort(([a], [b]) => (a < b ? -1 : 1)), getPlacedItemsState().items.map((item) => `${item.sceneId}/${item.id}`).sort(), [...getWorldState().visitedSceneIds].sort()]);
}

/** Plays `actions` one after another. It stops at the first one that cannot be done. */
export async function replay(agent: Agent, actions: readonly AgentAction[]): Promise<AgentResult<Outcome[]>> {
  const out: Outcome[] = [];
  for (const [i, action] of actions.entries()) { const result = await agent.act(action); if (!result.ok) return { ok: false, error: { ...result.error, message: `Step ${i + 1}: ${result.error.message}` } }; out.push(result.value); }
  return { ok: true, value: out };
}

/**
 * Looks for the end of a game by trying everything, and says how to get there, where one is left without a way out, and what nobody gets to see. It takes the shortest way first. It knows what
 * the game knows (`inside`): it does not try an item where it has no answer of its own.
 */
export async function explore(content: GameContent, { finished, maxStates = 4000, maxMs = 60_000, onState, ...options }: ExploreOptions): Promise<Exploration> {
  const agent = await createAgent(content, { ...options, inside: true });
  const nodes: Node[] = [{ snapshot: agent.play.save(), from: -1, steps: [], next: new Set(), ends: false }], seen = new Map([[keyOf(agent), 0]]), broken: Exploration["broken"] = [], started = Date.now();
  const scenes = new Set([agent.play.state().sceneId]), items = new Set(agent.play.state().inventory), pathTo = (at: number): AgentAction[] => { const path: AgentAction[] = []; for (let i = at; i > 0; i = nodes[i]!.from) path.unshift(...nodes[i]!.steps); return path; };
  const back = (at: number) => agent.play.restore(nodes[at]!.snapshot), deadEnds: Exploration["deadEnds"] = [];
  let gaveUp = false, end = -1;

  try {
    for (let at = 0; at < nodes.length && !gaveUp; at++) {
      if (nodes[at]!.ends) continue;
      await back(at);
      // A conversation is gone through whole, answer by answer: it cannot be saved half-way.
      const pending: AgentAction[][] = agent.legalActions().map(({ action }) => [action]), talked = new Set<string>(); let fresh = true;
      while (pending.length) {
        if (nodes.length >= maxStates || Date.now() - started > maxMs) { gaveUp = true; break; }
        const steps = pending.shift()!; if (!fresh) await back(at); fresh = false;
        const result = await replay(agent, steps);
        if (!result.ok) { if (result.error.code !== "not-now") broken.push({ path: [...pathTo(at), ...steps], message: result.error.message }); continue; }
        const outcome = result.value.at(-1)!, state = agent.play.state(), key = keyOf(agent), ends = result.value.some(finished);
        scenes.add(state.sceneId); state.inventory.forEach((id) => items.add(id)); result.value.forEach(({ gained }) => gained.forEach((id) => items.add(id)));
        if (outcome.now.conversation && !ends) {
          const moment = `${JSON.stringify(outcome.now.conversation)} ${key}`; if (talked.has(moment)) continue; talked.add(moment);
          for (const { answer } of outcome.now.conversation.answers) pending.push([...steps, { do: "choose", answer }]);
          continue;
        }
        const known = ends ? undefined : seen.get(key);
        if (known !== undefined) { if (known !== at) nodes[at]!.next.add(known); continue; }
        nodes.push({ snapshot: agent.play.save(), from: at, steps, next: new Set(), ends }); nodes[at]!.next.add(nodes.length - 1); onState?.(nodes.length);
        if (ends) { if (end < 0) end = nodes.length - 1; } else seen.set(key, nodes.length - 1);
      }
    }
    // From the ends backwards: whatever is not reached has no way out.
    const before = nodes.map(() => [] as number[]); nodes.forEach(({ next }, i) => next.forEach((to) => before[to]!.push(i)));
    const alive = new Set(nodes.flatMap(({ ends }, i) => (ends ? [i] : []))); for (const at of alive) for (const from of before[at]!) alive.add(from);
    if (!gaveUp && end >= 0) for (let i = 0; i < nodes.length && deadEnds.length < DEAD_ENDS; i++) if (!alive.has(i) && (nodes[i]!.from < 0 || alive.has(nodes[i]!.from))) { await back(i); deadEnds.push({ path: pathTo(i), at: agent.observe() }); }
  } finally { agent.dispose(); }

  return {
    finishable: end >= 0 ? true : gaveUp ? "unknown" : false, path: end >= 0 ? pathTo(end) : null, states: nodes.length, complete: !gaveUp, deadEnds, broken,
    unseen: { scenes: content.scenes.map(({ id }) => id).filter((id) => !scenes.has(id)), items: (content.items ?? []).map(({ id }) => id).filter((id) => !items.has(id)) },
  };
}
