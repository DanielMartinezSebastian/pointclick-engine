// `window.__pointclick`: the same look and the same orders as `createAgent`, over the game that is on the page. It plays; it does not change the content, and it does not write anything down.
import { getDialogueState, getGameRuntime, getInputLockState, getPauseState, getPlacedItemsState, getSceneState, getSpeechState, type GameRuntime } from "@pointclick-engine/engine-core";
import { agentOver, treadArea, type AgentAction, type AgentPlayer, type AgentResult, type Observation, type Outcome } from "@pointclick-engine/engine-core/advanced";

export type GoThrough = (transitionId: string, targetSceneId: string) => void;
const LOOK_MS = 50, QUIET = 4, PATIENCE_MS = 90_000, DOOR_MS = 850;
const COMMANDS = {
  help: "() → what there is",
  observe: "() → the room, what is in it, what is carried, and the conversation if there is one",
  legalActions: "() → what can be done now, each with a sentence",
  act: "(action) → does it, walking included, and tells what was said and what changed. The lines are not waited for",
} as const;
type Answer<T> = AgentResult<T> | { ok: false; error: { code: "no-game" | "paused"; message: string; hint?: string } };
export interface PageAgent {
  help(): { ok: true; value: { commands: typeof COMMANDS } };
  observe(): Answer<Observation>;
  legalActions(): Answer<{ action: AgentAction; text: string }[]>;
  act(action: AgentAction): Promise<Answer<Outcome>>;
}
declare global { interface Window { /** Only with `?agent` in the address. */ __pointclick?: PageAgent } }

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

function driverOf(runtime: GameRuntime, go: GoThrough) {
  let running = 0;
  const offs = [runtime.on("script:started", ({ lane }) => { if (!lane) running++; }), runtime.on("script:finished", ({ lane }) => { if (!lane) running = Math.max(0, running - 1); })];
  /** Until nothing moves by itself: neither a script, nor a line, nor somebody who walks because of them. */
  async function rest() {
    const started = Date.now();
    for (let quiet = 0; quiet < QUIET;) {
      quiet = runtime.inside(() => {
        if (getSpeechState().visible) { runtime.executeCommand({ type: "dialog:dismiss" }); return 0; }
        if (getDialogueState().choices.length) return quiet + 1;
        return running > 0 || getInputLockState().inputLocked || getDialogueState().activeDialogueId !== null ? 0 : quiet + 1;
      });
      if (Date.now() - started > PATIENCE_MS) throw new Error(`The game does not converge after ${PATIENCE_MS / 1000} seconds: scripts under way=${running}`);
      await wait(LOOK_MS);
    }
  }
  async function perform(action: AgentAction) {
    runtime.inside(() => {
      switch (action.do) {
        case "interact": return runtime.executeCommand({ type: "hotspot:interact", hotspotId: action.on, verb: action.verb, ...(action.item === undefined ? {} : { itemId: action.item }) });
        case "item": return runtime.executeCommand(action.verb === "use" ? { type: "inventory:use", itemId: action.item } : { type: "inventory:interact", verb: action.verb, itemId: action.item });
        case "combine": return runtime.executeCommand({ type: "inventory:combine", itemId: action.item, withItemId: action.with });
        case "pickUp": { const placed = getPlacedItemsState().items.find(({ id }) => id === action.id); if (placed) runtime.executeCommand({ type: "inventory:pickup", itemId: placed.itemId, placedItemId: placed.id }); return; }
        case "choose": return runtime.executeCommand({ type: "dialogue:choose", index: action.answer });
        case "go": { const exit = getSceneState().scene.transitions?.find(({ id }) => id === action.exit); if (exit) go(exit.id, exit.targetSceneId); return; }
        case "tread": return treadArea(runtime, action.area);
      }
    });
    // A door does not open again until a moment later (`useTransitionSystem`).
    if (action.do === "go") await wait(DOOR_MS);
    await rest();
  }
  return { runtime, perform, rest, dispose: () => offs.forEach((off) => off()) };
}

export function createPageAgent(go: GoThrough, inside: boolean): { api: PageAgent; dispose(): void } {
  let now: { runtime: GameRuntime; player: AgentPlayer; dispose(): void } | null = null;
  const leave = () => { now?.player.dispose(); now?.dispose(); now = null; };
  /** The game that is being played: a new one, or a saved one, can bring another. */
  const game = (): AgentPlayer | null => {
    const runtime = getGameRuntime(); if (now?.runtime === runtime && now) return now.player;
    leave(); if (!runtime) return null;
    const driver = driverOf(runtime, go); now = { runtime, player: agentOver(driver, { inside }), dispose: driver.dispose }; return now.player;
  };
  const none = { ok: false, error: { code: "no-game", message: "There is no game under way.", hint: "Perhaps it is still on its title: start it." } } as const;
  const api: PageAgent = {
    help: () => ({ ok: true, value: { commands: COMMANDS } }),
    observe() { const player = game(); return player ? { ok: true, value: player.observe() } : none; },
    legalActions() { const player = game(); return player ? { ok: true, value: player.legalActions() } : none; },
    async act(action) {
      const player = game(); if (!player) return none;
      if (getPauseState().paused) return { ok: false, error: { code: "paused", message: "The game is paused.", hint: "Close its menu." } };
      return player.act(action);
    },
  };
  return { api, dispose: leave };
}
