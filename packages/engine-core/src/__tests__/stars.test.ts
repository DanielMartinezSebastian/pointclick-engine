import { describe, expect, it } from "vitest";
import { shootingStarAt } from "../game/logic/weather";
import { validateContent } from "../game/narrative/validateContent";

const EVERY = 20, times = Array.from({ length: 20000 }, (_, i) => i * 20);
describe("shooting stars", () => {
  it("there is one in each stretch, that lasts less than a second", () => {
    const seen = times.filter((t) => shootingStarAt(t, EVERY)); expect(seen.length).toBeGreaterThan(0);
    for (let slot = 0; slot < 20; slot++) { const mine = seen.filter((t) => Math.floor(t / 1000 / EVERY) === slot); expect(mine.length, `${slot}`).toBeGreaterThan(10); expect(mine.at(-1)! - mine[0]!).toBeLessThan(1000); }
  });
  it("falls: down, always the same way, and inside the picture when it starts", () => {
    let was: ReturnType<typeof shootingStarAt> = null;
    for (const t of times) { const now = shootingStarAt(t, EVERY); if (now && was) { expect(now.y).toBeGreaterThan(was.y); expect(now.direction).toEqual(was.direction); expect(now.life).toBeGreaterThan(was.life); } if (now && !was) { expect(now.x).toBeGreaterThan(0); expect(now.x).toBeLessThan(1); expect(now.y).toBeLessThan(0.4); } was = now; }
  });
  it("is the same every time, and another one with another seed", () => {
    const at = times.find((t) => shootingStarAt(t, EVERY))!; expect(shootingStarAt(at, EVERY)).toEqual(shootingStarAt(at, EVERY)); expect(shootingStarAt(at, EVERY, 5)).not.toEqual(shootingStarAt(at, EVERY));
  });
});

it("the stars of a scene are checked", () => {
  const scene = (stars: unknown) => validateContent({ scenes: [{ id: "a", background: "a.png", playerSpawn: [0, 0, 0], ground: { minX: 0, maxX: 1, minZ: 0, maxZ: 1 }, walls: [], interactions: [], weather: [{ stars }] }] } as never).filter(({ code }) => code === "invalid-weather").map(({ where }) => where.split(" > ").at(-1));
  expect(scene({ amount: 0.4, color: "#fff", depth: -0.9, height: 0.5, shooting: { intervalSec: 20 } })).toEqual([]);
  expect(scene({ amount: 2, color: "red", depth: 1, height: 3, shooting: { intervalSec: 0 } })).toEqual(["stars.amount", "stars.color", "stars.depth", "stars.height", "stars.shooting.intervalSec"]);
});

it("the moon of a scene is checked", () => {
  const scene = (moon: unknown) => validateContent({ scenes: [{ id: "a", background: "a.png", playerSpawn: [0, 0, 0], ground: { minX: 0, maxX: 1, minZ: 0, maxZ: 1 }, walls: [], weather: [{ moon }] }] } as never).filter(({ code }) => code === "invalid-weather").map(({ where }) => where.split(" > ").at(-1));
  expect(scene({ at: [0.2, 0.15], radius: 0.12, depth: -0.9, color: "#fff", glow: 0 })).toEqual([]);
  expect(scene({ at: [0.2], radius: 0, depth: 0.5, color: "white", glow: -1 })).toEqual(["moon.at", "moon.radius", "moon.depth", "moon.color", "moon.glow"]);
});
