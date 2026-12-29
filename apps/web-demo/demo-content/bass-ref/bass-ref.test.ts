import { afterEach, describe, expect, it } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough, type Playthrough } from "@pointclick-engine/engine-core/testing";
import { BASS_CONTENT, BASS_RULES } from "./index";
import actors from "./actors.json";

let pt: Playthrough | null = null;
afterEach(() => {
  pt?.dispose();
  pt = null;
});

describe("referencia Beneath a Steel Sky", () => {
  it("both rooms keep the same original looped track on changing scene", () => {
    const music = BASS_CONTENT.scenes.map((scene) => scene.music);
    expect(music).toHaveLength(2);
    expect(music[0]).toEqual({ trackUrl: "/assets/demos/bass-ref/sfx/section-3-music-2.ogg", persistAcrossScenes: true, fadeMs: 0 });
    expect(music[1]).toEqual(music[0]);
  });
  it("the anchor falls to its pickup box, without freezing the coordinates of the first frame", () => {
    const cut = actors.sprites.hook.cut;
    expect(cut.at(-1)!.rect[1]).toBeGreaterThan(cut[0]!.rect[1]);
    expect(cut.at(-1)!.rect[1]! + cut.at(-1)!.rect[3]!).toBeLessThanOrEqual(180);
  });
  it("the content validates without errors", () => {
    expect(validateContent(BASS_CONTENT).filter((i) => i.severity === "error")).toEqual([]);
  });

  it("every text the content uses exists", () => {
    const keys = new Set(BASS_RULES.map((r) => r.key));
    const used = JSON.stringify(BASS_CONTENT).match(/"t\.\d+"/g) ?? [];
    expect(used.map((k) => k.slice(1, -1)).filter((k) => !keys.has(k))).toEqual([]);
  });

  it("Travelco: the magazine for the ticket, and the ticket to the inventory", async () => {
    pt = createPlaythrough(BASS_CONTENT);
    await pt.settle();
    expect(pt.state().inventory).toEqual(["magazine"]);
    await pt.use("anchor-exit");
    expect(pt.state().sceneId).toBe("bass-travelco");
    await pt.useItemOn("magazine", "trevor");
    expect(pt.state().flags["ticket.out"]).toBe(true);
    expect(pt.state().inventory).toEqual([]);
    await pt.use("ticket");
    expect(pt.state().inventory).toEqual(["ticket"]);
  });
  it("Joey chats in both rooms and analyses the magazine without spending it", async () => {
    pt = createPlaythrough(BASS_CONTENT);
    await pt.settle();
    await pt.useItemOn("magazine", "joey");
    expect(pt.state().inventory).toContain("magazine");
    await pt.talk("joey");
    await pt.choose(1); // The statue, with Billy there.
    expect(pt.state().flags["anchor.cut"]).toBeUndefined();
    await pt.use("anchor-exit");
    await pt.talk("joey");
    await pt.choose(0); // Travelco's computer.
    expect(pt.state().dialogueActive).toBe(false);
  });
  it("Joey can be asked to cut the anchor from his dialogue when Billy leaves", async () => {
    pt = createPlaythrough(BASS_CONTENT);
    await pt.settle();
    await pt.talk("billy");
    await pt.choose(2);
    await pt.choose(1);
    await pt.talk("joey");
    await pt.choose(2);
    expect(pt.state().flags["anchor.cut"]).toBe(true);
    await pt.use("hook");
    expect(pt.state().inventory).toContain("anchor");
  });

  it("Anchor: Billy goes out to phone, Joey cuts the anchor and Foster picks it up", async () => {
    pt = createPlaythrough(BASS_CONTENT);
    await pt.settle();
    await pt.use("statue");
    expect(pt.state().flags["anchor.cut"]).toBeUndefined(); // it cannot be done with Billy there
    await pt.talk("billy");
    await pt.choose(2); // "Quiero una de tus pólizas ESPECIALES..."
    await pt.choose(1); // "El Doctor Burke."
    expect(pt.state().flags["billy.away"]).toBe(true);
    await pt.use("statue");
    expect(pt.state().flags["anchor.cut"]).toBe(true);
    await pt.use("hook");
    expect(pt.state().inventory).toContain("anchor");
  });
});
