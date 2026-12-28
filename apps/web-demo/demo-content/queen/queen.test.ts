import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { getSceneState, validateContent } from "@pointclick-engine/engine-core";
import { characterHeightAt, depthRatioAt, getSceneAnimationState, useSceneAnimationStore } from "@pointclick-engine/engine-core/advanced";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { collectImageUrls } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { afterEach, expect, it } from "vitest";
import { beatsOf, createDirector, type Director, type Line, type Saved } from "./director";
import JUNGLE from "./jungle.json";
import { ASSETS, JOES, placeOf, QUEEN_CONTENT, roomOf, ROOMS, sceneOf, TONES, VIEW, VOICES } from "./index";
import { SCENES } from "./logic/game";
import { TABLES, VERB } from "./logic/world";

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

it("las salas son válidas y están todas sus imágenes", () => {
  expect(validateContent(QUEEN_CONTENT).filter((issue) => issue.severity === "error")).toEqual([]);
  const root = path.join(process.cwd(), "public"), { packs } = JSON.parse(readFileSync(path.join(root, ASSETS, "packs/index.json"), "utf8")) as { packs: { base?: string; files: string[] }[] };
  const packed = new Set(packs.flatMap(({ base = "", files }) => files.map((file) => base + file)));
  expect([...collectImageUrls([...scenes, ...JOES])].filter((file) => !packed.has(file) && !existsSync(path.join(root, file)))).toEqual([]);
});

it("Joe mide la mitad arriba de la cascada que abajo", () => {
  const { depthScale } = scenes.find(({ id }) => id === sceneOf(J4))!, { at } = placeOf(J4);
  expect(characterHeightAt(depthScale!, at(215, 28)[2]) / characterHeightAt(depthScale!, at(60, 146)[2])).toBeCloseTo(0.5, 1);
});

it("un sitio de la pantalla y los pies de Joe son lo mismo", () => {
  for (const room of [J4, 7, 17]) { const { at, footAt } = placeOf(room); expect(footAt(at(120, 97))).toEqual({ x: 120, y: 97 }); }
});

it("cada frase se parte en gestos, y cada uno encuentra su voz", () => {
  expect(beatsOf("*FLWhat the...*03Ouch", "C6C__03")).toEqual([{ text: "", cue: "FL", voice: "C6C__031" }, { text: "What the...", cue: "03", voice: "C6C__032" }, { text: "Ouch", cue: "", voice: "C6C__033" }]);
  expect(VOICES).toContain("JOE00011");
});

it("se cruza de sala en sala con las salidas del juego", async () => {
  const { director, wait, playthrough } = await open();
  expect(playthrough.state().sceneId).toBe(sceneOf(J3));
  await wait(director.do(VERB.WALK, find(director, J4)));
  expect([director.world.room(), playthrough.state().sceneId]).toEqual([J4, sceneOf(J4)]);
  await wait(director.do(VERB.WALK, find(director, J3)));
  expect(playthrough.state().sceneId).toBe(sceneOf(J3));
});

it("las 301 escenas se representan enteras y dejan las figuras recogidas", async () => {
  const { director, lines, wait } = await open(), played: string[] = [];
  for (const [name, { steps }] of Object.entries(SCENES)) {
    const home = steps.map(({ room }) => room).find((room) => room && !ROOMS[room - 1]!.backstage) ?? J3;
    await wait(director.visit(home)); await wait(director.play(name));
    director.world.remember("bam", 0);
    // En los mapas no se ve a Joe.
    expect([name, Object.entries(getSceneAnimationState().poses).filter(([id, pose]) => id !== "player" || pose)]).toEqual([name, []]);
    played.push(name);
  }
  expect(played).toHaveLength(301);
  // Los rótulos se leen, pero nadie los dice, y a unas pocas frases les falta la grabación en el propio juego.
  expect(lines.filter(({ text, voice }) => /[a-z]{3}/i.test(text) && !VOICES.includes(voice)).length).toBeLessThan(45);
}, 60000);

it("mirar, probar lo que no se puede y coger, con todas las cosas de cada sala", async () => {
  const { director, lines, wait } = await open(), { world } = director, silent: number[] = [];
  for (const room of ROOMS.filter(({ backstage, map }) => !backstage && !map).map(({ id }) => id)) {
    await wait(director.visit(room));
    for (const n of world.objectsOf(room).filter(world.visible)) for (const verb of [VERB.LOOK, VERB.MOVE]) { if (!world.visible(n) || world.room() !== room) continue; const before = lines.length; await wait(director.do(verb, n)); if (lines.length === before) silent.push(n); }
  }
  // Entrando de golpe en una sala, a algunas cosas no se llega (una puerta cerrada, un suelo cortado): no se dice nada.
  expect(silent.length / lines.length).toBeLessThan(0.05);
  const spoken = lines, mute = spoken.filter(({ voice }) => !VOICES.includes(voice));
  expect(spoken.length).toBeGreaterThan(80);
  expect(mute.length).toBeLessThan(3); // alguna no está grabada en el propio juego
}, 60000);

it("la luz de cada sala sobre Joe cubre la sala entera", () => {
  for (const [id, { cell: [w, h], columns, map, tones }] of Object.entries(TONES)) {
    const [width, height] = roomOf(Number(id))!.size;
    expect([id, columns * w >= width, (map.length / columns) * h >= Math.min(height, VIEW[1]), /^[0-7]+$/.test(map), tones.length]).toEqual([id, true, true, true, 8]);
  }
});

it("ninguna pieza queda fuera de su sala", () => {
  const FAR = 400;
  expect(ROOMS.flatMap(({ id, size: [w, h], sprites }) => sprites.filter(({ draws }) => draws.some(([, , x, y]) => Math.abs(x) > w + FAR || Math.abs(y) > h + FAR)).map((s) => `${id}:${s.id}`))).toEqual([]);
});

it("Joe mide lo que dice la zona del suelo que pisa, también donde se cruzan varias", () => {
  const room = 6, STAIRS = [126, 95, 46], { at } = placeOf(room), { depthScale } = scenes.find(({ id }) => id === sceneOf(room))!, [x, y, percent] = STAIRS as [number, number, number], [wx, , z] = at(x, y);
  expect(depthRatioAt(depthScale, z, wx) * 100).toBeCloseTo(percent + 1.6, -1);
});

it("una partida guardada con Joe fuera del suelo lo devuelve a él", async () => {
  const { director, wait } = await open(), OUTSIDE = 62;
  await wait(director.load([["q.room", 70], ["q.joe.x", OUTSIDE], ["q.joe.y", 107]]));
  await wait(director.walkTo(150, 130));
  expect(director.joeAt()).toEqual({ x: 150, y: 130 });
});

it("cuando la cámara pasa a Hugh, su cuerpo y su cabeza van juntos", async () => {
  const { director, wait } = await open(), ROOM = 120, BODY = "f660", HEAD = "a135", from = Object.fromEntries(roomOf(ROOM)!.sprites.map((s) => [s.id, s.draws[0]![2]])), at: Record<string, number> = {};
  const stop = useSceneAnimationStore.subscribe(({ poses }) => { if (director.view().room?.id === ROOM) for (const id of [BODY, HEAD]) if (poses[id]) at[id] = poses[id]!.rect[0] * roomOf(ROOM)!.size[0]; });
  await wait(director.play("CDINT.CUT"));
  stop();
  // El original los deja 160 columnas a la izquierda.
  expect(Math.round(at[BODY]! - from[BODY]!)).toBe(-160);
  expect(Math.abs(at[HEAD]! - at[BODY]!)).toBeLessThan(5);
}, 60000);

it("en el beso del final, los dos van con la cámara hasta el otro lado", async () => {
  const { director, wait } = await open(), ROOM = 109, COUPLE = ["o753-630", "o754-631"], seen: number[][] = [];
  const stop = useSceneAnimationStore.subscribe(({ poses }) => { if (director.view().room?.id === ROOM && COUPLE.some((id) => id in poses)) seen.push(COUPLE.map((id) => poses[id]?.rect[0] ?? NaN)); });
  await wait(director.play("C69G.CUT"));
  stop();
  expect(seen.length).toBeGreaterThan(30);
  expect(seen.flat().every(Number.isFinite)).toBe(true);
  expect(seen.at(-1)![0]! - seen[0]![0]!).toBeGreaterThan(0.4);
}, 60000);

it("las escenas que acaban en conversación dejan a Joe en su sitio antes de hablar, también desde otra sala", async () => {
  const CELLAR = 71, NEAR = 3, { director, wait } = await open(), wrong: string[] = [];
  for (const [name, { talk, joe }] of Object.entries(SCENES)) {
    const [room, x, y] = joe as [number, number, number];
    if (!talk || !x || roomOf(room)!.backstage) continue;
    await wait(director.visit(CELLAR));
    let first: { x: number; y: number } | null = null;
    asked = () => { first ??= director.joeAt(); };
    await wait(director.play(name));
    asked = null;
    const at = first as { x: number; y: number } | null;
    if (at && (Math.abs(at.x - x) > NEAR || Math.abs(at.y - y) > NEAR)) wrong.push(`${name}: ${at.x},${at.y} en vez de ${x},${y}`);
  }
  expect(wrong).toEqual([]);
}, 60000);

it("Joe habla con la luz del sitio donde está", async () => {
  const { director, wait } = await open(), CAVE = 48, seen = new Set<string>();
  await wait(director.visit(CAVE));
  const stop = useSceneAnimationStore.subscribe(({ poses }) => { if (poses.player) seen.add(String(poses.player.tone)); }), { world } = director;
  await wait(director.do(VERB.LOOK, world.objectsOf(CAVE).find((n) => world.visible(n) && !world.get(n, "entry"))!));
  stop();
  expect([...seen]).toEqual(["-56,-56,-16"]);
});

/** Cuánto se ha metido un punto en suelo cerrado, en píxeles: 0 si también pisa suelo abierto. */
function trespass({ world }: Director, room: number, { x, y }: { x: number; y: number }) {
  const inside = TABLES.areas[room - 1]!.flatMap(([, x0, y0, x1, y1], i) => (x >= x0! && x <= x1! && y >= y0! && y <= y1! ? [{ open: world.open(room, i + 1), deep: Math.min(x - x0!, x1! - x, y - y0!, y1! - y) }] : []));
  return inside.some(({ open }) => open) ? 0 : Math.max(0, ...inside.map(({ deep }) => deep));
}
/** Rozar el borde al cruzar una esquina no es entrar. */
const GRAZE = 2;

it("andando no se pisa el suelo cerrado en ninguna sala", async () => {
  const { director, playthrough } = await open(), { world } = director, wrong: string[] = [], checked: number[] = [];
  for (const { id, map, backstage } of ROOMS) {
    const areas = TABLES.areas[id - 1] ?? [];
    if (map || backstage || areas.every((_, i) => world.open(id, i + 1))) continue;
    checked.push(id);
    world.setRoom(id); playthrough.runtime.executeCommand({ type: "scene:set", sceneId: sceneOf(id) });
    const place = placeOf(id), middles = areas.map(([, x0, y0, x1, y1]) => ({ x: (x0! + x1!) >> 1, y: (y0! + y1!) >> 1 }));
    for (const from of middles.filter((_, i) => world.open(id, i + 1))) for (const to of middles) {
      const start = world.onFloor(from);
      world.placeJoe(start.x, start.y);
      const way = world.walk(to);
      if (!way?.via.length) continue;
      getSceneState().placePlayer(place.at(start.x, start.y));
      playthrough.runtime.executeCommand({ type: "player:walkTo", position: place.at(way.to.x, way.to.y), through: true });
      const path = getSceneState().playerWalkingState?.pathPoints ?? [];
      const deepest = Math.max(0, ...path.slice(1).flatMap((b, i) => Array.from({ length: 21 }, (_, k) => { const a = path[i]!, t = k / 20; return trespass(director, id, place.footAt([a[0] + (b[0] - a[0]) * t, a[1], a[2] + (b[2] - a[2]) * t])); })));
      if (deepest > GRAZE) wrong.push(`${id}: ${start.x},${start.y} → ${to.x},${to.y} (${deepest} px)`);
    }
  }
  expect(checked).toContain(71);
  expect(wrong).toEqual([]);
});

it("en el sótano del hotel solo se llega a lo alto con la escalera puesta", async () => {
  const CELLAR = 71, SHELF = 9, [AWAY, READY] = [550, 562], HIGH = [553, 556, 557, 558], { director, wait } = await open(), { world } = director;
  await wait(director.visit(CELLAR));
  const safe = () => expect(trespass(director, CELLAR, director.joeAt())).toBeLessThanOrEqual(GRAZE);
  const carried = world.inventory().length;
  for (const n of HIGH) for (const verb of [VERB.PICK_UP, VERB.LOOK, VERB.WALK, VERB.MOVE, VERB.USE]) { await wait(director.do(verb, n)); safe(); }
  expect(world.inventory()).toHaveLength(carried);
  await wait(director.do(VERB.MOVE, AWAY));
  expect(world.open(CELLAR, SHELF)).toBe(true);
  await wait(director.do(VERB.WALK, HIGH[0]!));
  expect(director.joeAt().y).toBeLessThan(110);
  // Quitarla estando arriba: antes baja.
  await wait(director.do(VERB.WALK, HIGH[2]!));
  await wait(director.do(VERB.MOVE, READY));
  expect(world.open(CELLAR, SHELF)).toBe(false);
  safe();
  for (const n of HIGH) { await wait(director.walkTo(230, 142)); safe(); await wait(director.do(VERB.PICK_UP, n)); safe(); }
  expect(world.inventory()).toHaveLength(carried);
});
