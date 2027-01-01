import { readFileSync } from "node:fs";
import { AnimationClip, VectorKeyframeTrack } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { expect, it } from "vitest";
import { onTheSpot } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { gaitOf } from "../gait";

const open = async () => { const data = readFileSync(new URL("../../../../../e2e/fixtures/figure.glb", import.meta.url)); return new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, ""); };

it("the feet say how far one walks, and towards where", async () => {
  const { scene, animations } = await open(), walk = animations.find(({ name }) => name === "Walk")!, made = gaitOf(scene, walk, 1.8)!;
  // It looks to +x: it is turned a quarter to look ahead. Each of its steps goes about as far as its leg is swung.
  expect(made.turn).toBe(270); expect(made.pace).toBeGreaterThan(0.6); expect(made.pace).toBeLessThan(1.6);
  expect(gaitOf(scene, animations.find(({ name }) => name === "Idle")!, 1.8)).toBeNull();
});
it("one that really goes somewhere says it with its body, and can be kept on the spot", async () => {
  const { scene } = await open(), gone = new AnimationClip("go", 2, [new VectorKeyframeTrack("Hips.position", [0, 1, 2], [0, 0.9, 0, 0, 1, -1.8, 0, 0.9, -3.6])]);
  expect(gaitOf(scene, gone, 1.8)).toEqual({ pace: 1, turn: 180 });
  const still = onTheSpot(gone, scene).tracks[0]!.values; expect([...still].map((n) => Math.round(n * 100) / 100 || 0)).toEqual([0, 0.9, 0, 0, 1, 0, 0, 0.9, 0]); expect(gone.tracks[0]!.values[8]).toBeCloseTo(-3.6);
});
