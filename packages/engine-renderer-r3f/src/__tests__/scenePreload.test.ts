import { describe, expect, it } from "vitest";
import type { GameScene } from "@pointclick-engine/engine-core";

import { collectImageUrls, reachableSceneIds, sceneAssetUrls } from "../scene/scenePreload";
import type { CharacterDefinition } from "../sprite/character";

const scene = {
  id: "a",
  background: "/bg/a.png",
  planes: [{ id: "mask", image: "/bg/a-mask.png", dark: "/bg/a-mask-dark.webp" }],
  sprites: [{ id: "globe", animation: "spin", animations: { spin: { frames: [{ image: "/s/globe1.png", rect: [0, 0, 1, 1] }] } } }],
  npcs: [{ id: "trevor", name: "t", characterId: "trevor", position: [0, 0, 0] }],
  transitions: [{ id: "door", kind: "collision", targetSceneId: "b", position: [0, 0, 0], halfSize: [1, 1, 1] }],
  hotspots: [{ id: "exit", label: "x", position: [0, 0, 0], halfSize: [1, 1, 1], verbs: { use: [{ do: [{ playSfx: "/sfx/door.wav" }, { changeScene: "c" }] }] } }],
  onEnter: [{ do: [{ changeScene: "a" }] }],
} as unknown as GameScene;

const clip = (frames: string[]) => ({ frames, fps: 1 });
const trevor: CharacterDefinition = {
  id: "trevor",
  clips: { idle: clip(["/c/t-idle.png"]), north: clip(["/c/t-n.png"]), south: clip(["/c/t-s.png"]), west: clip(["/c/t-w.png"]), east: clip(["/c/t-e.png"]) },
  speaking: clip(["/c/t-talk.png"]),
};

describe("scenePreload", () => {
  it("recoge las imágenes de la escena sin tipos fijos (no los sonidos)", () => {
    const urls = collectImageUrls(scene);
    expect([...urls].sort()).toEqual(["/bg/a-mask-dark.webp", "/bg/a-mask.png", "/bg/a.png", "/s/globe1.png"]);
  });
  it("añade los fotogramas de los personajes de sus NPCs", () => {
    const urls = sceneAssetUrls(scene, { trevor });
    expect(urls).toContain("/c/t-talk.png");
    expect(urls).toContain("/c/t-idle.png");
    expect(urls).toContain("/bg/a.png");
  });
  it("las escenas alcanzables salen de las transiciones y de los changeScene, sin la propia", () => {
    expect(reachableSceneIds(scene).sort()).toEqual(["b", "c"]);
  });
});
