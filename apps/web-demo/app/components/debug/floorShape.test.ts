import { expect, it } from "vitest";
import type { GameContent, GameVec2 } from "@pointclick-engine/engine-core";
import { BASS_FULL_CONTENT } from "../../../demo-content/bass-full";
import { QUEEN_CONTENT } from "../../../demo-content/queen";
import { floorFill } from "./floorShape";

const areaOf = (ring: readonly GameVec2[]) => Math.abs(ring.reduce((sum, [x, z], i) => { const [nx, nz] = ring[(i + 1) % ring.length]!; return sum + x * nz - nx * z; }, 0)) / 2;
function painted(...floor: Parameters<typeof floorFill>) {
  const geometry = floorFill(...floor), at = geometry.getAttribute("position"), index = [...geometry.getIndex()!.array], point = (i: number): GameVec2 => [at.getX(i), at.getZ(i)];
  return index.reduce((sum, _, i) => (i % 3 ? sum : sum + areaOf([point(index[i]!), point(index[i + 1]!), point(index[i + 2]!)])), 0);
}

it.each([["BASS", BASS_FULL_CONTENT], ["Queen", QUEEN_CONTENT]] as [string, GameContent][])("what is painted is the whole floor of each room of %s, without its holes", (_, { scenes }) => {
  for (const { id, ground } of scenes) {
    const { outline, holes = [] } = ground.walkable!, real = holes.reduce((left, hole) => left - areaOf(hole), areaOf(outline));
    expect(Math.abs(painted(outline, holes) - real) / real, id).toBeLessThan(0.001);
  }
});
