import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { characterHeightAt, depthRatioAt, getSceneAnimationState, getSceneState, useSceneAnimationStore, validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { collectImageUrls } from "@pointclick-engine/engine-renderer-r3f";
import { afterEach, expect, it } from "vitest";
import { beatsOf, createDirector, type Director, type Line, type Saved } from "./director";
import JUNGLE from "./jungle.json";
import { ASSETS, JOES, placeOf, QUEEN_CONTENT, roomOf, ROOMS, sceneOf, TONES, VIEW, VOICES } from "./index";
import { SCENES } from "./logic/game";
import { onFloor, walk } from "./logic/walk";
import { isPerson, TABLES, VERB } from "./logic/world";

const J3 = 10, J4 = 11, scenes = QUEEN_CONTENT.scenes;
let game: ReturnType<typeof createPlaythrough> | null = null;
/** Lo que mirar cuando se da a elegir una respuesta. */
let asked: (() => void) | null = null;
afterEach(() => { game?.dispose(); game = null; });

/** La demo entera sin navegador: el motor de verdad, con sus acciones y sus marcas. */
async function open() {
  const playthrough = game = createPlaythrough({ ...QUEEN_CONTENT, dialogKeys: new Set(["queen.line"]) } as never, { initialSceneId: sceneOf(J3) }), lines: Line[] = [];
  const director = createDirector(playthrough.runtime, { line: (line) => void lines.push(line), choose: async (options) => { asked?.(); return options.at(-1)!.index; }, changed: () => {}, preload: async () => {} });
  const wait = async (what: Promise<void>) => {
    let done = false;
    const over = what.finally(() => { done = true; });
    while (!done) { await playthrough.settle(); await new Promise((next) => setTimeout(next, 0)); }
    await over;
  };
  await wait(director.load(JUNGLE as Saved));
  return { director, lines, wait, playthrough };
}
const find = ({ world }: Director, name: number) => world.objectsOf(world.room()).find((n) => world.visible(n) && world.get(n, "entry") > 0 && world.get(world.get(n, "entry"), "room") === name)!;

function trespass({ world }: Director, room: number, { x, y }: { x: number; y: number }) {
  const inside = TABLES.areas[room - 1]!.flatMap(([, x0, y0, x1, y1], i) => (x >= x0! && x <= x1! && y >= y0! && y <= y1! ? [{ open: world.open(room, i + 1), deep: Math.min(x - x0!, x1! - x, y - y0!, y1! - y) }] : []));
  return inside.some(({ open }) => open) ? 0 : Math.max(0, ...inside.map(({ deep }) => deep));
}
const bad = (d: Director, why: string) => {
  const { world } = d, room = world.room(), joe = d.joeAt(), logic = world.joe(), r = ROOMS[room - 1]!, out: string[] = [];
  if (Number(getSceneState().sceneId.replace("queen-", "")) !== room) out.push(`escena ${getSceneState().sceneId}≠sala ${room}`);
  if (r.map || r.backstage) return out;
  if (Math.abs(joe.x - logic.x) > 3 || Math.abs(joe.y - logic.y) > 3) out.push(`visto ${joe.x},${joe.y} lógica ${logic.x},${logic.y}`);
  const t = trespass(d, room, joe); if (t > 2) out.push(`en suelo cerrado ${t}px en ${joe.x},${joe.y}`);
  const inA = TABLES.areas[room - 1]!.some(([, x0, y0, x1, y1]) => joe.x >= x0! && joe.x <= x1! && joe.y >= y0! && joe.y <= y1!);
  if (!inA) out.push(`fuera de todo suelo ${joe.x},${joe.y}`);
  for (const sp of roomOf(room)!.sprites) if (sp.person && sp.object && sp.at && world.visible(sp.object) && Math.abs(sp.at[0] - joe.x) < 10 && Math.abs(sp.at[1] - joe.y) < 5) out.push("sobre la persona " + sp.object + " en " + sp.at);
  for (let a = 1; a <= TABLES.areas[room - 1].length; a++) if (world.open(room, a)) { const [, x0, y0, x1, y1] = TABLES.areas[room - 1][a - 1]; const w = walk(world, { x: (x0 + x1) >> 1, y: (y0 + y1) >> 1 }); if (!w) out.push("sin camino al suelo " + a); }
  return out.map((s) => `${why}: ${s}`);
};
it("entradas", async () => {
  const d = await open(), { director, wait } = d, wrong: string[] = [];
  for (const r of ROOMS) {
    if (r.map || r.backstage) continue;
    await wait(director.visit(r.id));
    wrong.push(...bad(director, `visita ${r.id}`));
    const doors = director.world.objectsOf(r.id).filter((n) => director.world.visible(n) && director.world.get(n, "entry") > 0);
    for (const n of doors) {
      await wait(director.visit(r.id));
      try { await wait(director.do(VERB.WALK, n)); } catch (e) { wrong.push(`${r.id} puerta ${n}: ${e}`); continue; }
      wrong.push(...bad(director, `${r.id} por ${n} → ${director.world.room()}`));
    }
  }
  console.log("ENTRADAS\n" + wrong.join("\n"));
}, 300000);
it("escenas", async () => {
  const d = await open(), { director, wait } = d, wrong: string[] = [];
  for (const [name, { steps }] of Object.entries(SCENES)) {
    const home = steps.map(({ room }) => room).find((room) => room && !ROOMS[room - 1]!.backstage) ?? J3;
    await wait(director.visit(home)); await wait(director.play(name)); director.world.remember("bam", 0);
    wrong.push(...bad(director, `escena ${name} desde ${home}`));
  }
  console.log("ESCENAS\n" + wrong.join("\n"));
}, 300000);
