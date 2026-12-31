// The whole game, played by itself: `walkthrough.json` is the shortest way to the end. If a change breaks it, or leaves somebody without a way out, it shows here.
import { readFileSync } from "node:fs";
import { createAgent, explore, replay, type AgentAction, type Outcome } from "@pointclick-engine/engine-core/testing";
import { expect, it, vi } from "vitest";
import { END, LAST_LIGHT } from "./index";
import { DICTIONARIES } from "./texts";

const WALKTHROUGH = JSON.parse(readFileSync(new URL("./walkthrough.json", import.meta.url), "utf8")) as AgentAction[];
const finished = ({ events }: Outcome) => events.includes(END), texts = Object.fromEntries(Object.entries(DICTIONARIES.es!).map(([key, { phrases }]) => [key, phrases[0]!]));

it("can be finished from anywhere, and everything in it is of some use", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const found = await explore(LAST_LIGHT, { finished });
  expect(found).toMatchObject({ finishable: true, complete: true, deadEnds: [], broken: [], unseen: { scenes: [], items: [] } });
  // A shorter way than the one written down: write it, if it is meant to be there.
  expect(found.path).toEqual(WALKTHROUGH);
});

it("the walkthrough tells the story", async () => {
  const agent = await createAgent(LAST_LIGHT, { texts });
  try {
    const played = await replay(agent, WALKTHROUGH); if (!played.ok) throw new Error(played.error.message);
    const said = played.value.flatMap((step) => step.said.map(({ text }) => text)).join("\n");
    expect(said).toContain("¡Una aceitera!"); expect(said).toContain("¡Luz!"); expect(said).toContain("Buenas noches, preciosa");
    expect(played.value.some(finished)).toBe(true);
  } finally { agent.dispose(); }
});
