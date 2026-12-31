// The way in for an agent that plays on the page: only if the address asks for it, and then it is downloaded.
import { seededRandom, setChance } from "@pointclick-engine/engine-core/advanced";
import type { GameScope } from "@pointclick-engine/engine-core";
import { boundTo, useEffect } from "../game";
import type { GoThrough } from "./agentBridge";
import { editorAsked } from "./studioSlot";

/** What the address asks for: `?agent` (or the editor), `?agent=inside` (the flags too) and `?seed=7` (the same chance every time). Pure. */
export function agentAsked(search: string): { agent: boolean; inside: boolean; seed: number | null } {
  const query = new URLSearchParams(search), agent = query.get("agent"), seed = query.get("seed");
  return { agent: (agent !== null && agent !== "0") || (agent === null && editorAsked(search)), inside: agent === "inside", seed: seed !== null && /^\d+$/.test(seed) ? Number(seed) : null };
}

/** Puts `window.__pointclick` while the game is on the page. */
export function useAgentFromUrl(scope: GameScope, go: GoThrough, allowed: boolean, /** The game is being edited, whatever the address says. */ edited = false): void {
  useEffect(() => {
    const { inside, seed, ...asked } = agentAsked(window.location.search), agent = asked.agent || edited; if (!allowed || (!agent && seed === null)) return;
    if (seed !== null) setChance(seededRandom(seed));
    let gone = false, take = () => {};
    if (agent) import("./agentBridge").then(({ createPageAgent }) => { if (gone) return; const page = createPageAgent(go, inside), api = boundTo(scope, page.api); api.observe(); window.__pointclick = api; take = () => { page.dispose(); if (window.__pointclick === api) delete window.__pointclick; }; }, (error) => console.error("[agent] it could not be loaded", error));
    return () => { gone = true; take(); if (seed !== null) setChance(null); };
  }, [scope, go, allowed, edited]);
}
