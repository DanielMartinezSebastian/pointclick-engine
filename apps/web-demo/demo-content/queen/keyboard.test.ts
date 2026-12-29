// With the keyboard or the joystick Joe does the same as with a click: he crosses the exits, runs into whoever is watching and does not tread the
// closed floor.
import { getInputLockState, getSceneState, type GameVec2 } from "@pointclick-engine/engine-core";
import { activeWalkable, clampToWalkable, findWalkedInto, getConditionContext, isHotspotVisible, isInsideWalkable, stepInsideWalkable } from "@pointclick-engine/engine-core/advanced";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { afterEach, expect, it } from "vitest";
import { createDirector, type Saved } from "./director";
import { placeOf, QUEEN_CONTENT, ROOMS, sceneOf } from "./index";
import { closable, TABLES } from "./logic/world";
import JUNGLE from "./jungle.json";

const PLAYED = ROOMS.filter(({ map, backstage }) => !map && !backstage), DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;
let game: ReturnType<typeof createPlaythrough> | null = null;
afterEach(() => { game?.dispose(); game = null; });

async function open() {
  const playthrough = game = createPlaythrough({ ...QUEEN_CONTENT, dialogKeys: new Set(["queen.line"]) } as never, { initialSceneId: sceneOf(10) }), said: string[] = [];
  const director = createDirector(playthrough.runtime, { line: ({ text }) => void said.push(text), choose: async (options) => options.at(-1)!.index, changed: () => {}, preload: async () => {} });
  const settle = async () => { for (let calm = 0; calm < 5;) { await playthrough.settle(); await new Promise((next) => setTimeout(next, 0)); calm = director.busy() ? 0 : calm + 1; } };
  void director.load(JUNGLE as Saved); await settle();
  return { director, said, settle, playthrough };
}

/** Pushes from `from` to one side, at the engine's speed, and says what it runs into. */
function push(from: GameVec2, [dx, dz]: readonly [number, number]) {
  const { ground, hotspots = [] } = getSceneState().scene, context = getConditionContext(), walkable = activeWalkable(ground, context)!, exits = hotspots.filter((h) => isHotspotVisible(h, context));
  let here = from;
  for (let frame = 0; frame < 240; frame++) {
    const hit = findWalkedInto(exits, [here[0], 0, here[1]], { x: dx, z: dz }, { ...ground, walkable });
    if (hit) return hit.id;
    const [x, z] = stepInsideWalkable(here, [(dx * 7) / 60, (dz * 21) / 60], walkable);
    if (!x && !z) return null;
    here = [here[0] + x, here[1] + z];
  }
  return null;
}
/** Places of the room to try from. */
function spots(room: number): GameVec2[] {
  const { ground } = getSceneState().scene, walkable = activeWalkable(ground, getConditionContext())!, { at } = placeOf(room), { size: [w, h] } = ROOMS[room - 1]!, found: GameVec2[] = [];
  for (let x = 4; x < w; x += 10) for (let y = 26; y < h; y += 2) { const [wx, , wz] = at(x, y); if (isInsideWalkable([wx, wz], walkable)) found.push([wx, wz]); }
  return found;
}
const show = (playthrough: ReturnType<typeof createPlaythrough>, room: number) => playthrough.runtime.executeCommand({ type: "scene:set", sceneId: sceneOf(room) });

it("pushing crosses any exit in sight and runs into any guard", async () => {
  const { director, playthrough } = await open(), missed: string[] = []; let tried = 0;
  for (const { id } of PLAYED) {
    show(playthrough, id);
    const context = getConditionContext(), wanted = (getSceneState().scene.hotspots ?? []).filter((h) => isHotspotVisible(h, context)).map((h) => h.id).filter((name) => {
      const [kind, n] = [name.split("-")[0], Number(name.split("-")[1])], foot = (o: number) => TABLES.objects[o - 1]!.slice(1, 3).map(Number) as [number, number];
      if (kind !== "exit") return true;
      // Behind a closed floor it rules, and of two in the same place, the first one.
      const [x, y] = foot(n), shut = closable(id).some(({ area, box: [x0, y0, x1, y1] }) => !director.world.open(id, area) && x >= x0 && x <= x1 && y >= y0 && y <= y1);
      return !shut && !director.world.objectsOf(id).some((o) => o < n && director.world.visible(o) && director.world.get(o, "entry") && foot(o).join() === foot(n).join());
    });
    if (!wanted.length) continue;
    const left = new Set(wanted);
    tried += left.size;
    // Spread out, to find all of them sooner.
    const from = spots(id);
    for (let skip = 0; skip < 37; skip++) for (let i = skip; i < from.length && left.size; i += 37) for (const way of DIRECTIONS) left.delete(push(from[i]!, way) ?? "");
    missed.push(...[...left].map((exit) => `${id}:${exit}`));
  }
  expect(tried).toBeGreaterThan(150);
  // The upper part of those two rooms is a loose piece of floor, and the engine only walks on the main one with the keyboard.
  expect(missed).toEqual(["97:exit-642", "100:exit-673"]);
}, 120_000);

it("the keyboard does not take him into the closed floor", async () => {
  const { director, playthrough } = await open(), inside: string[] = [];
  for (const { id } of PLAYED) {
    const shut = closable(id).filter(({ area }) => !director.world.open(id, area));
    if (!shut.length) continue;
    show(playthrough, id);
    const { ground } = getSceneState().scene, walkable = activeWalkable(ground, getConditionContext())!, { at } = placeOf(id);
    for (const { area, box: [x0, y0, x1, y1] } of shut) { const [x, , z] = at((x0 + x1) >> 1, (y0 + y1) >> 1); if (isInsideWalkable([x, z], walkable)) inside.push(`${id}.${area}`); }
  }
  expect(inside).toEqual([]);
});

it("the thugs of the hotel also stop whoever walks out", async () => {
  const LOBBY = 73, STREET = 3, { director, said, settle, playthrough } = await open(), { world } = director;
  void director.visit(LOBBY); await settle();
  // The street is closed while they watch.
  const [, , y0, x1, y1] = TABLES.areas[LOBBY - 1]![STREET - 1]!; world.setOpen(LOBBY, STREET, false);
  const [x, , z] = placeOf(LOBBY).at(x1! + 30, (y0! + y1!) >> 1), start = clampToWalkable([x, z], activeWalkable(getSceneState().scene.ground, getConditionContext())!, 0.1);
  getSceneState().placePlayer([start[0], getSceneState().playerPosition[1], start[1]]);
  const hit = push(start, [-1, 0]);
  expect(hit).toBe(`guard-${STREET}`);
  const before = said.length;
  playthrough.runtime.executeCommand({ type: "hotspot:interact", hotspotId: hit!, verb: "walk" }); await settle();
  expect(said.length).toBeGreaterThan(before);
}, 60_000);

it("and a door is really crossed, without the controls getting stuck", async () => {
  const { director, settle, playthrough } = await open(), exit = getSceneState().scene.hotspots!.find((h) => h.id.startsWith("exit-") && isHotspotVisible(h, getConditionContext()))!, from = director.world.room();
  playthrough.runtime.executeCommand({ type: "hotspot:interact", hotspotId: exit.id, verb: "walk" }); await settle();
  expect(director.world.room()).not.toBe(from);
  expect(getInputLockState().inputLocked).toBe(false);
});
