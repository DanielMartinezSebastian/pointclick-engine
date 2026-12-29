// A player who does not know the solution: they do whatever they have tried least of what can be done in each room. It is for checking that the game
// can be finished with its logic alone, without shortcuts.
import { createGame, type Stage } from "./game";
import { createWorld, memoryStore, TABLES, VERB, type QueenVerb } from "./world";

/** Azar repetible. */
const randomFrom = (seed: number) => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
/** Now and then they repeat something already tried: some puzzles ask for going back to the same thing. */
const REPEAT = 0.15, LOCAL = 0.05;

/** With `until`, it stops on reaching that room. */
export async function explore(seed: number, maxTurns: number, until = 0) {
  const next = randomFrom(seed), pick = <T,>(list: T[]) => list[Math.floor(next() * list.length)]!, store = memoryStore(), world = createWorld(store);
  const rooms = new Set<number>(), /** Where the player has control. */ acted = new Set<number>(), scenes = new Set<string>(), told = new Map<string, number>(), tried = new Map<string, number>(), nothing = async () => {};
  let ended = false, turns = 0;
  const stage: Stage = {
    say: nothing, comment: nothing, walk: nothing, grab: nothing, song: () => {}, end: () => { ended = true; }, random: (max) => Math.floor(next() * (max + 1)),
    scene: async (name) => void scenes.add(name), room: async (room) => void rooms.add(room),
    choose: async (options) => {
      const times = ({ text }: { text: string }) => told.get(text) ?? 0, least = Math.min(...options.map(times)), option = pick(options.filter((o) => times(o) === least));
      told.set(option.text, least + 1);
      return option.index;
    },
  };
  const game = createGame(world, stage);
  await game.start();
  for (; turns < maxTurns && !ended && !rooms.has(until); turns++) {
    const room = world.room(); acted.add(room);
    const here = world.objectsOf(room).filter(world.visible), can = (s: number) => !s || (s < 0 ? world.has(-s) : here.includes(s));
    const moves = new Map<string, [QueenVerb, number, number]>(TABLES.commands.filter(({ a, b }) => can(a) && can(b)).map(({ verb, a, b }) => [`${verb},${a},${b}`, [verb, a, b]]));
    for (const n of here) if (world.get(n, "entry") > 0) moves.set(`${VERB.WALK},${n},0`, [VERB.WALK, n, 0]);
    // What was no use in one room may be in another: at times only what has been tried here counts.
    const where = next() < LOCAL ? `${room}:` : "", times = (key: string) => tried.get(where + key) ?? 0, least = Math.min(...[...moves.keys()].map(times)), limit = least + (next() < REPEAT ? 3 : 0);
    const [key, [verb, a, b]] = pick([...moves].filter(([k]) => times(k) <= limit));
    for (const k of [key, `${room}:${key}`]) tried.set(k, (tried.get(k) ?? 0) + 1);
    await game.do(verb, a, b);
  }
  return { ended, arrived: rooms.has(until), turns, rooms, acted, scenes, world, store };
}
