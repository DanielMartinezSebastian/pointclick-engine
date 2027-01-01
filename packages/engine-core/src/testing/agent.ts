// A game for somebody who does not know the solution, without a screen. For AI agents, and for `explore`.
import { agentOver, type AgentAction, type AgentPlayer, type AgentView } from "../game/agent/agent";
import { treadArea } from "../game/narrative/groundTriggers";
import type { GameContent } from "../game/narrative/validateContent";
import { createPlaythrough, type Playthrough, type PlaythroughOptions } from "./playthrough";

export type { AgentAction, AgentErrorCode, AgentLine, AgentResult, Observation, Outcome } from "../game/agent/agent";
export interface AgentOptions extends PlaythroughOptions, AgentView {}
export interface Agent extends AgentPlayer { play: Playthrough }

/**
 * A game of `content` for somebody who does not know how it ends: it looks (`observe`), chooses among what can be done (`legalActions`) and does it (`act`). Headless and in milliseconds, over
 * `createPlaythrough`; like it, one at a time for each process.
 */
export async function createAgent(content: GameContent, options: AgentOptions = {}): Promise<Agent> {
  const play = createPlaythrough(content, options);
  await play.settle();
  const perform = (action: AgentAction): Promise<void> => {
    switch (action.do) {
      case "interact": return play.interact(action.verb, action.on, action.item);
      case "item": return action.verb === "use" ? (play.runtime.executeCommand({ type: "inventory:use", itemId: action.item }), play.settle()) : play.interactItem(action.verb, action.item);
      case "combine": return play.combine(action.item, action.with);
      case "pickUp": return play.pickUp(action.id);
      case "choose": return play.choose(action.answer);
      case "go": return play.goThrough(action.exit);
      case "tread": return treadArea(play.runtime, action.area), play.settle();
    }
  };
  const player = agentOver({ runtime: play.runtime, perform }, options);
  return { ...player, play, dispose: () => { player.dispose(); play.dispose(); } };
}
