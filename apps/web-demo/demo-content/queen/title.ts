// Joe on his own on the title screen: he strolls around the jungle pond and passes the time. Pure: at each step of the game it says which drawing
// goes, and where.
import data from "./title.json";

/** [x on the sheet, width, height, resting point x, y]. */
export type Cut = [number, number, number, number, number];
export const TITLE = data as unknown as { joe: Record<string, Cut>; scenery: Record<string, Cut>; /** `draws`: [drawing, steps it lasts, x, y]. */ pieces: { foot: number; draws: [string, number, number, number][] }[] };
/** The pond: columns and rows. */
export const TITLE_SIZE: [number, number] = [320, 150];

/** Where he strolls, from end to end: the shore, the stones of the stream and the slope at the back. */
const PATH: [number, number][] = [[22, 146], [62, 147], [104, 146], [124, 141], [180, 141], [280, 141], [301, 131], [309, 118], [299, 101], [262, 92], [241, 66], [227, 45]];
/** How tall he is on each row, in per cent. */
const SIZES: [number, number][] = [[45, 50], [59, 50], [67, 65], [88, 75], [109, 92], [130, 100]];
export function sizeAt(y: number): number {
  const i = SIZES.findIndex(([row]) => row >= y);
  if (i === 0) return SIZES[0]![1];
  if (i < 0) return SIZES.at(-1)![1];
  const [y0, a] = SIZES[i - 1]!, [y1, b] = SIZES[i]!;
  return a + ((b - a) * (y - y0)) / (y1 - y0);
}

type Beat = [pose: string, ticks: number];
const swing = (a: string, b: string, times: number, ticks = 2): Beat[] => Array.from({ length: times }, () => [[a, ticks], [b, ticks]] as Beat[]).flat();
/** What he does when he stops. `side`: half turned, towards where he was walking. */
const DEEDS: Record<string, { side?: boolean; beats: Beat[] }> = {
  waits: { side: true, beats: [["1", 6], ["1+45", 34], ["1", 4]] },
  pockets: { side: true, beats: [["1+46", 30], ["1+16", 8], ["1+46", 14]] },
  hips: { side: true, beats: [["1+47", 26], ["1", 4]] },
  shrugs: { side: true, beats: [["1", 6], ["1+50", 12], ["1", 8]] },
  sweats: { side: true, beats: [["1", 4], ...swing("1+48", "1+49", 5), ["1", 10]] },
  hitchhikes: { side: true, beats: [["1", 4], ...swing("1+51", "1+52", 6), ["1", 6]] },
  writes: { side: true, beats: [["1", 4], ["1+54", 2], ["1+55", 2], ["1+57", 3], ["1+56", 22], ["1+56+12", 10], ["1+56", 16], ["1+57", 3], ["1+55", 2], ["1+54", 2], ["1", 6]] },
  picks: { side: true, beats: [["1", 4], ["8", 9], ["1", 3], ["1+18", 12], ["1", 4]] },
  waves: { beats: [["3", 5], ...swing("4", "3", 4, 3), ["3", 12]] },
  looks: { beats: [["3", 8], ["3+29", 6], ["3+28", 8], ["3+30", 6], ["3", 6]] },
  gazes: { beats: [["5", 34]] },
  points: { beats: [["5", 14], ["7", 12], ["5", 10]] },
};
/** From behind he looks at the waterfall: it only makes sense from the shore. */
const SHORE = new Set(["gazes", "points"]), SHORE_ROW = 138;

export interface JoeNow { pose: string; x: number; y: number; /** In per cent. */ size: number; flip: boolean }
/** Columns he covers per step sideways and, going up or down, rows. */
const PACE = { across: 5, along: 3 }, SIDE_STEPS = 8, OTHER_STEPS = 6, FRONT = 9, BACK = 15;

/** `random`: from 0 to 1. */
export function createStroll(random: () => number = Math.random) {
  let at = 4, [x, y] = PATH[at]!, flip = false, goal = at, step = 0, last = "", first = 0, end = PATH.length - 1, hidden: [number, number] = [0, 0];
  let deed: { beats: Beat[]; side: boolean; i: number; left: number } | null = null;
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]!;
  const start = (name: string) => { last = name; const { beats, side = false } = DEEDS[name]!; deed = { beats, side, i: 0, left: beats[0]![1] }; };
  start("looks");
  return {
    /** The columns that are seen: he does not leave them. He does not stop in those the menu covers (`covered`), if he has anywhere else. */
    see(from: number, to: number, covered: [number, number] = [0, 0]) {
      hidden = covered;
      const seen = PATH.flatMap(([column], i) => (column >= from && column <= to ? [i] : []));
      // The longest unbroken stretch that goes along the shore.
      first = seen.find((i) => PATH[i]![1] > SHORE_ROW) ?? 4; end = first;
      while (seen.includes(end + 1)) end++;
      if (at < first || at > end) { at = goal = Math.min(end, Math.max(first, at)); [x, y] = PATH[at]!; }
      goal = Math.min(end, Math.max(first, goal));
    },
    /** A step of the game. */
    tick(): JoeNow {
      if (deed) {
        const pose = deed.beats[deed.i]![0], side = deed.side;
        if (--deed.left <= 0) { deed.i++; if (deed.i < deed.beats.length) deed.left = deed.beats[deed.i]![1]; else { deed = null; const others = Array.from({ length: end - first + 1 }, (_, i) => first + i).filter((i) => i !== at), clear = others.filter((i) => PATH[i]![0] < hidden[0] || PATH[i]![0] > hidden[1]); if (others.length) goal = pick(clear.length ? clear : others); else start(pick(Object.keys(DEEDS).filter((n) => n !== last))); } }
        return { pose, x, y, size: sizeAt(y), flip: side && flip };
      }
      const next = at === goal ? at : at + Math.sign(goal - at), [tx, ty] = PATH[next]!, dx = tx - x, dy = ty - y, sideways = Math.abs(dx) >= Math.abs(dy), scale = sizeAt(y) / 100;
      const pace = (sideways ? PACE.across : PACE.along) * scale, far = Math.max(Math.abs(dx), Math.abs(dy));
      if (sideways && dx) flip = dx < 0;
      if (far <= pace) {
        x = tx; y = ty; at = next;
        if (at === goal) start(pick(Object.keys(DEEDS).filter((n) => n !== last && (y > SHORE_ROW || !SHORE.has(n)))));
      } else { x += (dx * pace) / far; y += (dy * pace) / far; }
      step++;
      const pose = sideways ? `w${1 + (step % SIDE_STEPS)}` : `w${(dy < 0 ? BACK : FRONT) + (step % OTHER_STEPS)}`;
      return { pose, x, y, size: sizeAt(y), flip: sideways && flip };
    },
  };
}
/** Every drawing it can ask for. */
export const POSES = [...new Set([...Object.values(DEEDS).flatMap(({ beats }) => beats.map(([pose]) => pose)), ...Array.from({ length: 20 }, (_, i) => `w${i + 1}`)])];
