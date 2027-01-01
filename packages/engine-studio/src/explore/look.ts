// The game played by itself, with everything that can be tried: whether it can be finished, by which way, and where one is left without a way out. It is done apart from the page (`worker.ts`), with
// what is written in the game and nothing of the one that is running. Pure.
import type { GameContent, GameSnapshot } from "@pointclick-engine/engine-core";
import { createAgent, explore, type AgentAction, type Exploration, type Observation, type Outcome } from "@pointclick-engine/engine-core/testing";

/** What is the end: `emit:the-end`, `flag:game.over`, `scene:home` or `item:crown`. */
export type End = string;
export interface Asked {
  content: GameContent;
  /** The words, for the steps to be told. */
  texts: Readonly<Record<string, string>>;
  /** `null`: it only looks at what there is. */
  end: End | null;
  /** The room where it begins; the first one if it is not said. */
  from?: string;
  /** The names that the game asks its own code for (`call`): here they do nothing. */
  calls: readonly string[];
  maxStates: number;
  maxMs: number;
}
/** Something that is done, told with the names of things. */
export interface Step {
  action: AgentAction;
  room: string;
  /** What it is done to, the object that it is done with, the room that is gone to, or what is answered. */
  on?: string; item?: string; with?: string; to?: string; answer?: string;
  /** The part of the floor that is trodden. */
  area?: string;
  /** The game just after it. In the middle of a conversation there is none. */
  after: GameSnapshot | null;
}
export interface Found extends Pick<Exploration, "states" | "complete" | "unseen"> {
  /** `null`: nobody said what the end is. */
  finishable: Exploration["finishable"] | null;
  path: Step[] | null;
  deadEnds: Step[][];
  broken: { path: Step[]; message: string }[];
}

const MOST = 5;
/** Whether it is over, with what has just happened. */
export function isEnd(end: End | null): (outcome: Outcome) => boolean {
  const cut = end?.indexOf(":") ?? -1, kind = end?.slice(0, cut), name = end?.slice(cut + 1) ?? "";
  switch (kind) {
    case "emit": return ({ events }) => events.includes(name);
    case "flag": return ({ now }) => Boolean(now.flags?.[name]);
    case "scene": return ({ now }) => now.scene.id === name;
    case "item": return ({ gained }) => gained.includes(name);
    default: return () => false;
  }
}
/** What is seen of an order, before giving it. */
function named(action: AgentAction, { scene, things, items, inventory, exits, conversation }: Observation, room: (id: string) => string): Omit<Step, "after"> {
  const of = (list: readonly { id: string; name: string }[], id: string | undefined) => list.find((one) => one.id === id)?.name ?? id, base = { action, room: scene.name };
  switch (action.do) {
    case "interact": return { ...base, on: of(things, action.on)!, ...(action.item === undefined ? {} : { item: of(inventory, action.item)! }) };
    case "item": return { ...base, item: of(inventory, action.item)! };
    case "combine": return { ...base, item: of(inventory, action.item)!, with: of(inventory, action.with)! };
    case "pickUp": return { ...base, item: of(items, action.id)! };
    case "choose": return { ...base, answer: conversation?.answers.find(({ answer }) => answer === action.answer)?.text ?? String(action.answer) };
    case "tread": return { ...base, area: action.area };
    case "go": { const to = exits.find(({ id }) => id === action.exit)?.to; return { ...base, to: to === undefined ? action.exit : room(to) }; }
  }
}

/** Looks at the whole game. `tell`: how many moments it has seen. */
export async function look({ content, texts, end, from, calls, maxStates, maxMs }: Asked, tell?: (states: number) => void): Promise<Found> {
  const handlers = Object.fromEntries(calls.map((name) => [name, () => {}])), common = { handlers, seed: 1, ...(from === undefined ? {} : { initialSceneId: from }) };
  const found = await explore(content, { ...common, finished: isEnd(end), maxStates, maxMs, ...(tell ? { onState: tell } : {}) }), room = (id: string) => { const label = content.scenes.find((one) => one.id === id)?.label; return label === undefined ? id : texts[label] ?? label; };
  /** Done again from the beginning, to tell it. */
  const told = async (path: readonly AgentAction[]): Promise<Step[]> => {
    const agent = await createAgent(content, { ...common, texts, inside: true }), out: Step[] = [];
    try { for (const action of path) { const step = named(action, agent.observe(), room), made = await agent.act(action); out.push({ ...step, after: made.ok && !made.value.now.conversation ? agent.play.save() : null }); if (!made.ok) break; } return out; } finally { agent.dispose(); }
  };
  const deadEnds: Step[][] = [], broken: Found["broken"] = []; for (const { path } of found.deadEnds) deadEnds.push(await told(path)); for (const { path, message } of found.broken.slice(0, MOST)) broken.push({ path: await told(path), message });
  return { finishable: end === null ? null : found.finishable, complete: found.complete, states: found.states, unseen: found.unseen, path: found.path && (await told(found.path)), deadEnds, broken };
}
