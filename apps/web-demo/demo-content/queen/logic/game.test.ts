import { describe, expect, it } from "vitest";
import { explore } from "./explorer";
import { createGame, SCENES, type Stage } from "./game";
import { DIALOGUES } from "./talk";
import { createWorld, memoryStore, TABLES, TEXTS, VERB } from "./world";

const FINAL_FIGHT = 69, CREDITS = 110;
/** Una partida que apunta lo que Joe dice y las escenas que pasan; en las conversaciones elige la última respuesta. */
function play(from?: Iterable<[string, number]>) {
  const store = memoryStore(from), world = createWorld(store), said: string[] = [], nothing = async () => {};
  const stage: Stage = { say: async (_, text) => void said.push(text), comment: async (text) => void said.push(text), scene: async (name) => void said.push(name), walk: nothing, grab: nothing, room: nothing, song: () => {}, end: () => {}, random: () => 0, choose: async (options) => options.at(-1)!.index };
  return { store, world, said, game: createGame(world, stage) };
}

describe("el juego entero", () => {
  it.each([23, 15, 12])("se termina sin conocer la solución (semilla %i)", async (seed) => {
    const { ended, rooms } = await explore(seed, 30000);
    expect(ended).toBe(true);
    expect([rooms.size, rooms.has(FINAL_FIGHT), rooms.has(CREDITS)]).toEqual([90, true, true]);
  }, 20000);

  it("todas las escenas y conversaciones a las que se llama existen", () => {
    const names = [...TEXTS.descriptions, ...Object.values(DIALOGUES).map(({ cut }) => cut?.[2] ?? ""), ...Object.values(SCENES).map(({ talk }) => talk ?? "")].map((s) => s.toUpperCase());
    expect(names.filter((s) => (/^[^ ]+\.CUT$/.test(s) && !SCENES[s]) || (/^[^ ]+\.DOG$/.test(s) && !DIALOGUES[s]))).toEqual([]);
  });
});

describe("órdenes", () => {
  it("abrir una puerta la abre también por el otro lado", async () => {
    const { game, world } = play(), door = 241, other = 244;
    await game.enter(32, door);
    expect([world.get(door, "entry"), world.get(other, "entry")]).toEqual([-other, -door]);
    await game.do(VERB.WALK, door); expect(world.room()).toBe(32);
    await game.do(VERB.OPEN, door); expect([world.get(door, "entry"), world.get(other, "entry")]).toEqual([other, door]);
    await game.do(VERB.WALK, door); expect(world.room()).toBe(33);
  });

  it("lo que no tiene orden recibe la respuesta de siempre", async () => {
    const { game, said } = play(), book = 242;
    await game.enter(33, 244); await game.do(VERB.OPEN, book); await game.do(VERB.MOVE, book);
    expect(said).toEqual([TEXTS.joe[0], TEXTS.joe[2]]);
  });

  it("coger algo lo quita de la sala, y cortarlo da lo que esconde", async () => {
    const { game, world } = play(), book = 242, ITEM = { knife: 3, key: 30, book: 31 };
    await game.enter(33, 244); await game.do(VERB.PICK_UP, book);
    expect([world.visible(book), world.has(ITEM.book), world.has(ITEM.key)]).toEqual([false, true, false]);
    world.give(ITEM.knife); await game.do(VERB.USE, -ITEM.knife, -ITEM.book);
    expect(world.has(ITEM.key)).toBe(true);
  });

  it("una partida guardada sigue igual", async () => {
    const first = play(); await first.game.start(); await first.game.do(VERB.WALK, first.world.objectsOf(73).find((n) => first.world.visible(n) && first.world.get(n, "entry") > 0)!);
    const second = play(first.store.all);
    expect([second.world.room(), second.world.joe(), second.world.inventory()]).toEqual([first.world.room(), first.world.joe(), first.world.inventory()]);
    expect(TABLES.commands).toHaveLength(866);
  });
});
