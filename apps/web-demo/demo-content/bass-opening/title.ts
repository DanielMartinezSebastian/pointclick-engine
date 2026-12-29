// Foster and Joey on their own on the title screen: they come and go along the walkway, chat and pass the time. Pure: at each step it says which
// drawing goes, and where.
import data from "./title.json";

export const TITLE = data as { foster: { size: number[]; frames: string[] }; joey: { size: number[]; frames: string[] } };
/** Room 6, next to Security: columns and rows. */
export const TITLE_SIZE: [number, number] = [320, 192];
/** The game runs at twelve and a half drawings per second. */
export const TITLE_FPS = 12.5;

/** The spots of the walkway where they stop, from end to end; to the right of `LADDER`. */
const SPOTS: [number, number][] = [[88, 124], [102, 119], [118, 127], [134, 121], [150, 126], [170, 120], [194, 127], [222, 120], [250, 126], [284, 121]];
/** The ladder in the foreground: nobody stays behind it. */
const LADDER: [number, number] = [18, 68];
const PACE = 3.6, JOEY_PACE = 4.2, GAP = 32, STEPS = { foster: 10, joey: 8 };
/** How far Joey keeps from the walkway, in rows: he goes slightly closer to whoever is watching. */
const JOEY_LOWER = 3;

type Side = "left" | "right";
type Beat = [frame: string, ticks: number];
/** `turned`: the drawing only exists facing right. `shift`: columns it has to be moved so that it does not jump. */
interface Deed { beats: Beat[]; turned?: boolean; shift?: number; joeyTalks?: boolean }
const run = (name: string, from: number, to: number, ticks = 1): Beat[] => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => [`${name}-${from + Math.sign(to - from) * i}`, ticks]);
const FRONT = "walk-41", CHAT = Array.from({ length: 12 }, (_, i) => 1 + i * 6), JOEY_CHAT = Array.from({ length: 12 }, (_, i) => 1 + i * 2);
const DEEDS: Record<string, Deed> = {
  waits: { beats: [[FRONT, 26]] },
  gazes: { beats: [["talk_up-1", 38]] },
  shrugs: { beats: [[FRONT, 5], ...run("shrug", 1, 6), ["shrug-6", 9], ...run("shrug", 6, 1), [FRONT, 8]] },
  turns: { beats: [[FRONT, 8], ...run("walk", 41, 48, 2), [FRONT, 12]] },
  leans: { beats: [[FRONT, 6], ...run("push_globe", 1, 5, 2), ["push_globe-4", 14], ...run("push_globe", 5, 1, 2), [FRONT, 6]] },
  crouches: { turned: true, shift: -12, beats: [["get_anchor-1", 5], ...run("get_anchor", 2, 5, 2), ["get_anchor-6", 14], ["get_anchor-7", 6], ...run("get_anchor", 8, 9, 2), ["get_anchor-1", 6]] },
  reads: { turned: true, beats: [["get_ticket-1", 4], ["give_mag-1", 26], ["give_mag-2", 6], ["give_mag-3", 16], ["give_mag-1", 14], ["get_ticket-1", 5]] },
  offers: { turned: true, beats: [["give_mag-1", 8], ...run("give_mag", 2, 5, 2), ["give_mag-6", 22], ...run("give_mag", 5, 1, 2), ["get_ticket-1", 6]] },
  talks: { beats: CHAT.map((n) => [`talk_down-${n}`, 3] as Beat) },
};
/** With Joey beside them: one speaks and then the other. */
const CHATS = ["chats", "listens"] as const;

/** From one column to another. */
export type Span = [number, number];
export interface TitleActor { frame: string; x: number; y: number; flip: boolean }
/** `random`: from 0 to 1. */
export function createPair(random: () => number = Math.random) {
  const foster = { x: 134, y: 121, side: "right" as Side }, joey = { x: 102, y: 124, side: "right" as Side };
  let goal: [number, number] | null = null, step = 0, last = "", from = 0, to = TITLE_SIZE[0], covered: readonly Span[] = [];
  const free = ([x]: [number, number]) => covered.every(([a, b]) => x < a || x > b);
  let deed: (Deed & { i: number; left: number }) | null = null;
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]!, near = () => Math.abs(foster.x - joey.x) < GAP + 6;
  const start = (name: string) => {
    last = name;
    // To speak they turn towards Joey; the same if they offer him something.
    if (name === "chats" || name === "listens" || name === "offers") foster.side = joey.x < foster.x ? "left" : "right";
    const made: Deed = name === "chats" ? { beats: CHAT.map((n) => [`talk_${foster.side}-${n}`, 3]) } : name === "listens" ? { joeyTalks: true, beats: [[foster.side === "left" ? "walk-21" : "walk-31", 40]] } : DEEDS[name]!;
    deed = { ...made, i: 0, left: made.beats[0]![1] };
  };
  const next = () => {
    const names = [...Object.keys(DEEDS).filter((n) => n !== "offers" || near()), ...(near() ? CHATS : [])];
    // A quien le hablan, contesta.
    start(last === "chats" && near() ? "listens" : pick(names.filter((n) => n !== last)));
  };
  start("waits");
  const walkJoey = (): TitleActor => {
    const away = foster.x - joey.x, side: Side = away < 0 ? "left" : "right", wanted = foster.y + JOEY_LOWER;
    // Still, he looks at Foster; if they go away, he follows until he catches up. He does not stay behind the ladder.
    const hidden = joey.x > LADDER[0] - 14 && joey.x < LADDER[1] + 8 && !(foster.x > LADDER[0] - 14 && foster.x < LADDER[1] + 8);
    joey.side = side;
    if (Math.abs(away) > GAP + 2 || hidden) {
      const pace = Math.min(JOEY_PACE, Math.max(1, hidden ? JOEY_PACE : Math.abs(away) - GAP));
      joey.x += side === "left" ? -pace : pace; joey.y += Math.sign(wanted - joey.y) * Math.min(1, Math.abs(wanted - joey.y));
      return { frame: `${side}-${1 + (step % STEPS.joey)}`, x: joey.x, y: joey.y, flip: false };
    }
    const talking = deed?.joeyTalks;
    return { frame: talking ? `talk_${side}-${JOEY_CHAT[Math.floor(step / 3) % JOEY_CHAT.length]}` : `st_${side}-1`, x: joey.x, y: joey.y, flip: false };
  };
  const walkFoster = (): TitleActor => {
    if (deed) {
      const { beats, turned = false, shift = 0 } = deed, frame = beats[deed.i]![0], flip = turned && foster.side === "left";
      if (--deed.left <= 0) {
        if (++deed.i < beats.length) deed.left = beats[deed.i]![1];
        else {
          deed = null;
          const seen = SPOTS.filter(([x]) => x >= from && x <= to && Math.abs(x - foster.x) > 8), clear = seen.filter(free);
          if ((clear.length || seen.length) && !(last === "chats" && near()) && random() < WANDER) goal = pick(clear.length ? clear : seen); else next();
        }
      }
      return { frame, x: foster.x + (flip ? -shift : shift), y: foster.y, flip };
    }
    const [tx, ty] = goal!, dx = tx - foster.x, dy = ty - foster.y, far = Math.hypot(dx, dy);
    if (dx) foster.side = dx < 0 ? "left" : "right";
    if (far <= PACE) { [foster.x, foster.y] = [tx, ty]; goal = null; next(); } else { foster.x += (dx * PACE) / far; foster.y += (dy * PACE) / far; }
    return { frame: `walk-${(foster.side === "left" ? 21 : 31) + (step % STEPS.foster)}`, x: foster.x, y: foster.y, flip: false };
  };
  return {
    /** The columns that are seen, and those the title and the menu cover: they do not stop there, if they have anywhere else. */
    see(first: number, end: number, hidden: readonly Span[] = []) {
      from = first; to = end; covered = hidden;
      const inside = SPOTS.filter(([x]) => x >= from && x <= to), clear = inside.filter(free), spots = clear.length ? clear : inside;
      if (!spots.length || spots.some(([x]) => Math.abs(x - foster.x) < 1)) return;
      if (foster.x < from || foster.x > to) { [foster.x, foster.y] = spots.at(-1)!; goal = null; joey.x = foster.x - GAP; joey.y = foster.y + JOEY_LOWER; }
      if (goal && !spots.includes(goal)) goal = spots.at(-1)!;
    },
    /** A drawing of the game. */
    tick(): { foster: TitleActor; joey: TitleActor } { step++; return { foster: walkFoster(), joey: walkJoey() }; },
  };
}
/** How often, on finishing something, they go somewhere else instead of staying. */
const WANDER = 0.55;
