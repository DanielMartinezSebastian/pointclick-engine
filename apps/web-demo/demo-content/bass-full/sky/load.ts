// Turns the blocks made from the original scripts (industry.json, ...) into scenes, dialogues and characters of the engine. The data comes in pixels
// of the game's screen; here it goes to world coordinates.
import { act, branch, cond, otherwise, type Action, type Branch, type Condition, type DialogueDefinition, type GameRuleConfig, type GameSceneConfig, type GameSceneHotspot, type GameSceneNpc, type GameVec3, type SceneMusicConfig, type SceneSprite } from "@pointclick-engine/engine-core";
import { WALK_INTO_REACH } from "@pointclick-engine/engine-core/advanced";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { OPENING_FOSTER } from "../../bass-opening/visuals";
import { BASS_HOVER } from "../../bass-ref";
import { companionJoey, joeyZone } from "../joey";
import { FREE_GROUND } from "../machine";
import { at, FRAME, gridGround, kit, type Box } from "../room";
import fosters from "./foster.json";

const ROOT = "/assets/demos/bass-full";
const FPS = 12.5;
type Px = [number, number];
interface Verbs { look?: unknown[]; use: unknown[]; other: unknown[]; items: Record<string, unknown[]>; before?: unknown[]; stay?: boolean }
interface HotspotData extends Verbs { id: string; name: number | null; box: number[]; approach?: (number | string)[]; /** From `approach`, the way inside the gap of the door. */ door?: number[][]; /** Spots it can be reached from, if not all of them (0, the floor). */ deck?: number[]; /** The way there may end the click without using it. */ stay?: boolean; spots?: { at: string | number; box: number[]; /** Flag that says which one counts (otherwise, `at.<id>`). */ key?: string }[]; on?: number; exit?: "left" | "right" }
interface NpcData { compact: number; screen: number; at: number[]; name: number; box: number[]; color: string | null; action: number; actions: Record<string, Verbs> }
interface ActorData { size: number[]; clips: Record<string, string[]> }
export interface SkyBlock {
  id: string;
  rooms: Record<string, { background: string; outline: number[][]; small: boolean; masks: { id: string; file: string; box: number[]; baseY: number }[] }>;
  /** `floor`: its floor, which companions ask about; `near`: where they stop next to another [x0, y0, x1, y1, allowed]. */
  scenes: Record<string, { screen: number; floor?: number; /** How each special spot (`foster.deck`) is left on clicking the floor. */ leave?: { at: number; box: number[]; use: unknown[] }[]; near?: number[][]; logic: { id: string; routine?: string }[]; hotspots: HotspotData[]; order: string[] }>;
  npcs: Record<string, NpcData>;
  /** Whoever speaks without walking; `homes`, their spot in other rooms if they move. */
  statics: Record<string, { screen: number; at: number[]; box: number[]; homes?: Record<string, number[]> }>;
  colors: Record<string, string | null>;
  sprites: Record<string, Record<string, Record<string, { frames: (string | number)[][]; loop?: boolean; layer: "front" | "back" | number; fps?: number }>>>;
  characters: Record<string, ActorData | null>;
  players: Record<string, ActorData>;
  subs: Record<string, unknown[]>;
  scripts: Record<string, unknown[]>;
  dialogues: { id: string; choices: { text: string; when?: unknown; do: unknown[] }[] }[];
  seeds: Record<string, string | number | boolean>;
  items: Record<string, number>;
  /** LINC programs, with their object, and texts of the card of each thing examined there. */
  programs: Record<string, string>;
  windows: Record<string, number[]>;
  /** Which way each of LINC's eyes looks, given where Foster is (Logic::fnEyeball). */
  eyes?: Record<string, number[]>;
  /** Rooms Joey reaches, with the zones he stays in: [x0, y0, x1, y1, allowed]. */
  joey: Record<string, number[][]>;
  texts: Record<string, string>;
  tracks: string[];
  sfx: Record<string, { file: string; ms: number; loop: boolean }>;
}

export const sceneId = (screen: number | string) => (Number(screen) === 0 ? "bass-s0-low" : `bass-s${screen}`);
const EXIT_LABEL = 28673;
/** Doors, stairs and lifts with a name of their own: they are walked through, like the exits. */
const DOORS = new Set(["stairs6", "lift_s7", "reactor_door", "reich_door_20", "lamb_door_20", "lift_28", "lift_29", "sc31_lift", "sc33_shed_door", "sc67_door", "sc68_door", "sc73_big_door", "sc77_big_door"]);

/** Owner of a routine: what they say on another screen is not heard, it only lasts the same (Logic::stdSpeak). */
export interface Self { id: string; onScreen: Condition }
const CYCLE = 80;

/** Whoever speaks without walking has an invisible character that only places the text. */
export const speakerId = (id: string, block: Pick<SkyBlock, "statics">) => (block.statics[id] ? `voice:${id}` : id);
/**
 * The game's scripts dress and place Foster for the new room right before the change, when the screen is no longer painted. Here the room being left
 * is still in sight: their look changes later, and the place is that of the arrival.
 */
function leaving(list: Record<string, unknown>[]): Record<string, unknown>[] {
  const cut = list.findIndex((a) => a.changeScene !== undefined);
  if (cut < 0) return list;
  // Whoever arrives by a door first comes out of its gap.
  const out = inside(list[cut]!.via);
  const before = list.slice(0, cut), dressed = before.filter((a) => a.addFlag === "foster.set"), rest = before.filter((a) => !dressed.includes(a));
  // Between placing them and the cut there is nothing to be seen.
  const placed = rest.findLastIndex((a) => a.placePlayer !== undefined), arrives = placed >= 0 && rest.slice(placed + 1).every((a) => "setFlag" in a || "lockInput" in a || "wait" in a);
  const scene = arrives ? { ...list[cut]!, spawnPosition: rest[placed]!.placePlayer } : list[cut]!;
  return [...(arrives ? rest.filter((_, i) => i !== placed) : rest), scene, ...dressed, ...out, ...list.slice(cut + 1)];
}
/** The steps inside the gap of a door, where there is no floor: those the game takes. */
const inside = (path: unknown) => ((path ?? []) as Px[]).map((walkTo) => ({ walkTo, straight: true }));
/** Generated actions → actions of the engine: positions to world, and rooms by their id. \`here\` is the room where they were compiled. */
export function toActions(list: unknown, here: string, block: Pick<SkyBlock, "id" | "statics" | "texts">, self?: Self): Action[] {
  const all = leaving(list as Record<string, unknown>[]);
  /** The action that really follows `i`, skipping what is not seen: flags, calls, locks and waits. */
  const following = (i: number) => all.slice(i + 1).find((next) => !("setFlag" in next || "call" in next || "lockInput" in next || "wait" in next || "addFlag" in next));
  return all.map((a, i): Action => {
    const place = (p: unknown): GameVec3 => at(...(p as Px));
    const screen = (s: unknown) => (s === undefined ? undefined : s === "here" ? here : sceneId(s as number));
    // Leaving by one side of the screen and coming in by it: until they are out of sight, and from where they are.
    const beyond = (p: unknown): GameVec3 => at(offScreen((p as Px)[0]!), (p as Px)[1]!);
    if (a.straight) return act.walkTo(place(a.walkTo), { straight: true });
    if ("walkTo" in a) {
      // A walk to the edge that ends its list is a way out too: whoever contains it changes the room.
      const next = following(i);
      return act.walkTo(!next || next.changeScene !== undefined ? beyond(a.walkTo) : place(a.walkTo), { through: true });
    }
    if ("placePlayer" in a) return act.placePlayer(place(a.placePlayer));
    if ("changeScene" in a) return act.changeScene(sceneId(a.changeScene as number), a.spawnPosition ? (following(i)?.walkTo ? beyond : place)(a.spawnPosition) : undefined);
    if ("npcWalkTo" in a) return { ...a, position: place(a.position), sceneId: screen(a.sceneId), ...(a.from ? { from: place(a.from) } : {}) } as Action;
    if ("animate" in a) return { ...a, ...(a.sceneId !== undefined ? { sceneId: screen(a.sceneId) } : {}) } as Action;
    if ("startDialogue" in a) return act.startDialogue(`${block.id}.${a.startDialogue}`);
    if ("say" in a && self && a.speaker === self.id) {
      const text = block.texts[String(a.say).slice(2)] ?? "";
      return act.branch(branch(self.onScreen, act.say(a.say as string, self.id)), otherwise(act.wait((text.length + 7) * CYCLE)));
    }
    if ("say" in a && a.speaker) return act.say(a.say as string, speakerId(a.speaker as string, block));
    if ("lockInput" in a) return act.call("sky.lock", { locked: a.lockInput });
    if ("branch" in a) return { branch: (a.branch as Branch[]).map((b) => ({ ...b, do: toActions(b.do, here, block, self) })) };
    if ("loop" in a) return { ...a, loop: toActions(a.loop, here, block, self) } as Action;
    return a as unknown as Action;
  });
}
/** Goes through every action of a block. */
const walk = (node: unknown, visit: (a: Record<string, unknown>) => void): void => {
  if (Array.isArray(node)) node.forEach((x) => walk(x, visit));
  else if (node && typeof node === "object") { visit(node as Record<string, unknown>); Object.values(node).forEach((x) => walk(x, visit)); }
};

/** Music by flag: each \`fnStartMusic\` writes \`music\` = "bank-track". */
const ONE_SHOT = new Set(["1-4", "2-1", "2-4", "4-2", "4-3", "4-5", "4-6", "4-11", "5-1", "5-3", "5-4"]);
export const musicUrl = (track: string) => `${track === "1-2" ? "/assets/demos/bass-opening" : ROOT}/music/section-${track.replace("-", "-music-")}.ogg`;
const musicOf = (tracks: string[]): SceneMusicConfig => ({
  trackUrl: `${ROOT}/music/section-2-music-3.ogg`, persistAcrossScenes: true, fadeMs: 0,
  variants: [{ when: cond.flag("music", { equals: "off" }), trackUrl: null }, ...tracks.map((track) => ({
    when: cond.flag("music", { equals: track }), trackUrl: musicUrl(track), ...(ONE_SHOT.has(track) ? { loop: false } : {}),
  }))],
});

const clip = (frames: string[], loop = true): CharacterClip => ({ frames: frames.map((f) => `${ROOT}/${f}`), fps: FPS, loop });
const DIRS = { north: "up", south: "down", west: "left", east: "right" } as const;
const four = (pick: (d: string) => CharacterClip | undefined) => Object.fromEntries(Object.entries(DIRS).flatMap(([k, d]) => { const c = pick(d); return c ? [[k, c]] : []; }));
const WALK = /^(st_|talk_)?(up|down|left|right)$/;
const character = (id: string, { clips }: ActorData): CharacterDefinition => {
  const has = (name: string) => (clips[name] ? clip(clips[name]!) : undefined), rest = has("st_down") ?? clip(Object.values(clips)[0]!);
  return { id: `sky-${id}`, clips: { idle: rest, north: rest, south: rest, west: rest, east: rest, ...four((d) => has(d)) }, stand: four((d) => has(`st_${d}`)), speaking: has("talk_down") ?? has("talk_left") ?? rest,
    speakingByDirection: four((d) => has(`talk_${d}`)), actions: Object.fromEntries(Object.entries(clips).filter(([name]) => !WALK.test(name)).map(([name, frames]) => [name, clip(frames, false)])) };
};
/** Foster's looks: 0 small, 1 normal, 2 radiation suit, 3 inside LINC. */
export const FOSTERS: Record<string, CharacterDefinition> = { 1: OPENING_FOSTER, ...Object.fromEntries(Object.entries(fosters).map(([set, data]) => [set, { ...character(`foster-${set}`, data as ActorData), actions: OPENING_FOSTER.actions }])) };
const BLANK = clip(["../bass-opening/blank.png"]);
export const BLANK_CHARACTER: CharacterDefinition = { id: "sky-blank", clips: { idle: BLANK, north: BLANK, south: BLANK, west: BLANK, east: BLANK }, speaking: BLANK };

export interface SkyOptions { joeyWhen?: Condition }
const PX = (kit.standAt(1600, 0)[0] - kit.standAt(0, 0)[0]) / 320;
const clickBox = ([x0, y0, w, h]: number[], [fx, fy]: number[]): NonNullable<GameSceneNpc["clickBox"]> => ({
  halfSize: [w! / 2 * PX, kit.spriteHeight(h! * 6) / 2, 0.05], offset: [(x0! + w! / 2 - fx!) * PX, kit.spriteHeight((fy! - (y0! + h! / 2)) * 6) - 0.95, 0],
});

/** Exits in the middle of the floor, which does not end at them: which way to go to take them. */
const FACING: Record<string, "north"> = { stairs6: "north" };
/** The way out through a door without a place of use: where its script walks before changing room or, if it does not move away, the back. */
function exitSide(script: unknown, x0: number, x1: number): "west" | "east" | "north" {
  let last: number | undefined, out: number | undefined;
  walk(script, (a) => { if (Array.isArray(a.walkTo)) last = (a.walkTo as Px)[0]; if (a.changeScene !== undefined) out ??= last; });
  const shift = (out ?? (x0 + x1) / 2) - (x0 + x1) / 2;
  return Math.abs(shift) < 8 ? "north" : shift < 0 ? "west" : "east";
}
/** A point next to the side of the screen, taken outside the frame: Foster leaves whole before the cut, and comes in walking. */
const offScreen = (x: number) => (x <= 12 ? -24 : x >= 308 ? 344 : x);

export function loadSky(block: SkyBlock, { joeyWhen }: SkyOptions = {}) {
  const names: Record<string, Set<number>> = {}, npcScreens: Record<string, Set<number>> = {};
  for (const [id, npc] of Object.entries(block.npcs)) (npcScreens[id] = new Set([npc.screen]));
  walk([block.scenes, block.subs, block.scripts, block.npcs], (a) => {
    if (typeof a.setFlag === "string" && a.setFlag.startsWith("n.")) (names[a.setFlag.slice(2)] ??= new Set()).add(a.value as number);
    if (typeof a.setFlag === "string" && a.setFlag.startsWith("l.")) npcScreens[a.setFlag.slice(2)]?.add(a.value as number);
    if (typeof a.npcWalkTo === "string" && typeof a.sceneId === "number") npcScreens[a.npcWalkTo]?.add(a.sceneId);
  });
  const visible = (id: string) => cond.flag(`m.${id}`);
  const verbsOf = (v: Verbs, here: string) => {
    const click = (list: unknown[]) => (v.stay ? [{ loop: list, while: { any: [] }, label: "clic" }] : list);
    const wrap = (list: unknown[] | undefined) => [otherwise(...toActions(click([...(v.before ?? []), ...(list ?? v.use)]), here, block))];
    return { verbs: { look: wrap(v.look), use: wrap(v.use), talk: wrap(v.use) }, useItem: Object.fromEntries(Object.entries(v.items).map(([item, list]) => [item, wrap(list)])), useItemDefault: wrap(v.other) };
  };
  const hover = (scene: string, id: string, box: Box, name: number | null, exit?: "left" | "right", seen = visible(id)) => {
    if (name === null) return; // zones without a name: neither text nor cursor
    const list = (BASS_HOVER[scene] ??= []);
    for (const alt of names[id] ?? []) list.push({ box, label: `t.${alt}`, hotspotId: id, when: cond.all(visible(id), cond.flag(`n.${id}`, { equals: alt })) });
    list.push({ box, label: `t.${name ?? EXIT_LABEL}`, hotspotId: id, when: seen, ...(exit ? { exit } : {}) });
  };

  const spritesOf = (key: string): SceneSprite[] => Object.entries(block.sprites[key] ?? {}).flatMap(([name, clips]) => Object.entries(clips).flatMap(([pose, c]): SceneSprite[] => {
    const frames = c.frames.map(([image, x, y, w, h]) => ({ image: `${ROOT}/${image}`, rect: [Number(x) / 320, Number(y) / 192, Number(w) / 320, Number(h) / 192] as [number, number, number, number] }));
    // Characters with drawings of their own are sorted by where they tread, like anyone (Screen::spriteEngine).
    const feet = c.layer === "front" && name !== "foster" && block.npcs[name] ? Math.max(...c.frames.map(([, , y, , h]) => Number(y) + Number(h))) : null;
    const base = feet !== null ? { baseZ: kit.floorZ(feet * 6) } : c.layer === "front" ? { baseZ: 1000 } : c.layer === "back" ? {} : { baseZ: kit.floorZ(c.layer * 6) };
    const one = (suffix: string, list: typeof frames, loop: boolean): SceneSprite => ({ id: `${name}:${pose}${suffix}`, animation: "play", when: cond.flag(`p.${name}`, { equals: `${pose}${suffix}` }), ...base, animations: { play: { fps: c.fps ?? FPS, loop, frames: list } } });
    return frames.length > 1 && !c.loop ? [one("", frames, false), one("$", frames.slice(-1), false)] : [one("", frames, Boolean(c.loop)), ...(c.loop ? [] : [one("$", frames, false)])];
  }));

  const scenes = Object.entries(block.scenes).map(([key, data]): GameSceneConfig => {
    const id = sceneId(key), room = block.rooms[key]!, screen = Number(key);
    // Without a walkable area (cinematics, tunnels): all the visible floor.
    const outline = room.outline.length > 2 ? room.outline : [[2, 80], [318, 80], [318, 190], [2, 190]];
    const ground = gridGround(outline);
    const hotspots = data.hotspots.flatMap((h) => h.spots?.map((spot, i) => ({ ...h, id: i ? `${h.id}@${i}` : h.id, of: h.id, ...spot })) ?? [{ ...h, of: h.id, at: "", key: undefined }]).map((h): GameSceneHotspot => {
      const seen = h.at !== "" ? cond.all(visible(h.of), cond.flag(h.key ?? `at.${h.of}`, { equals: h.at })) : h.on ? cond.all(visible(h.of), cond.flag(`l.${h.of}`, { equals: h.on })) : visible(h.of);
      const reachable = h.deck ? cond.all(seen, cond.any(...h.deck.map((place) => (place ? cond.flag("foster.deck", { equals: place }) : cond.not(cond.flag("foster.deck")))))) : seen;
      const area = h.box as Box, [x0, y0, x1, y1] = [Math.max(0, area[0]), Math.max(0, area[1]), Math.min(320, Math.max(area[2], 1)), Math.min(191, Math.max(area[3], 1))];
      hover(id, h.id, area, h.name, h.exit, reachable);
      const { verbs, useItem, useItemDefault } = verbsOf(h.door ? { ...h, before: [{ lockInput: true }, ...inside(h.door), { lockInput: false }] } : h, id);
      // The threshold: where they stop to use it or, if the exit does not say, the foot of the door. An exit that takes the side of the screen is
      // crossed all along it.
      const side = h.exit && (x0 <= 12 || x1 >= 308) ? outline.filter(([x, y]) => (x === 0 || x === 320) && (x === 0) === (x0 <= 12) && y! >= y0 && y! <= y1).map(([, y]) => y!) : [];
      const [top, bottom] = [Math.min(...side), Math.max(...side)];
      const walkInto = side.length > 1
        ? { at: at(x0 <= 12 ? 0 : 320, (top + bottom) / 2), reach: [WALK_INTO_REACH[0], at(0, bottom)[2] - at(0, (top + bottom) / 2)[2] + 1] as [number, number], facing: x0 <= 12 ? "west" as const : "east" as const }
        : FACING[h.id] ? { facing: FACING[h.id] } : h.door?.length === 1 ? { facing: h.door[0]![0]! < Number(h.approach![0]) ? "west" as const : "east" as const } : h.approach ? true : { facing: exitSide([h.before, h.use, h.look], x0, x1) };
      const crossable = (h.exit || DOORS.has(h.id)) && room.outline.length > 2 && !h.deck?.some(Boolean);
      return { id: h.id, label: `t.${h.name ?? EXIT_LABEL}`, ...kit.boxOver(x0 * 5, y0 * 6, x1 * 5, y1 * 6, y1 * 6), visibleWhen: reachable, verbs, useItem, useItemDefault,
        ...(crossable ? { walkInto } : {}),
        ...(h.approach ? { approach: at(side.length > 1 ? offScreen(h.approach[0] as number) : h.approach[0] as number, h.approach[1] as number), approachExact: true, ...(h.approach[2] ? { approachFacing: h.approach[2] as "north" } : {}) } : {}) };
    });
    // From a walkway, a chair... they do not walk freely: the floor of the room is the one below.
    for (const { at: place, box: [x0, y0, x1, y1], use } of data.leave ?? []) hotspots.push({ id: `leave:${place}`, label: `t.${EXIT_LABEL}`, ...kit.boxOver(x0! * 5, y0! * 6, x1! * 5, Math.min(191, y1!) * 6, Math.min(191, y1!) * 6), visibleWhen: cond.flag("foster.deck", { equals: place }), verbs: { use: [otherwise(...toActions(use, id, block))] } });
    if (data.leave) hotspots.push({ id: "deck", label: `t.${EXIT_LABEL}`, ...kit.boxOver(0, 0, 1600, 1150, 1150), visibleWhen: cond.flag("foster.deck"), verbs: { use: [], look: [], talk: [] } });
    const walkers = Object.entries(block.npcs).filter(([name]) => name !== "joey" && block.characters[name] && npcScreens[name]!.has(screen)).map(([name, npc]): GameSceneNpc => {
      const [bx, by, bw, bh] = npc.box as [number, number, number, number];
      hover(id, name, [0, 0, 0, 0], npc.name);
      const byScript = Object.entries(npc.actions).map(([script, v]) => ({ when: Number(script) === npc.action ? undefined : cond.flag(`a.${name}`, { equals: Number(script) }), v: verbsOf(v, id) })).sort((a, b) => (a.when ? 0 : 1) - (b.when ? 0 : 1));
      const pick = (get: (v: ReturnType<typeof verbsOf>) => Branch[]) => byScript.map(({ when, v }) => (when ? branch(when, ...get(v)[0]!.do) : otherwise(...get(v)[0]!.do)));
      const items = new Set(byScript.flatMap(({ v }) => Object.keys(v.useItem)));
      return { id: name, name: `t.${npc.name}`, characterId: `sky-${block.id}-${name}`, position: at(npc.at[0]!, npc.at[1]!), facing: "south", height: kit.spriteHeight(block.characters[name]!.size[1]! * 6),
        // It goes around what cannot be trodden (the pond, the tables); if the destination is outside, the last stretch goes straight.
        navigationGround: room.outline.length > 2 ? ground : FREE_GROUND, navigationPadding: 0, hasCollision: false, castShadow: false, receivesLight: false, clickBox: clickBox([bx, by, bw, bh], [0, 0]),
        visibleWhen: cond.all(cond.flag(`l.${name}`, { equals: screen }), cond.any(visible(name), cond.not(cond.flag(`h.${name}`)))), drawnWhen: cond.not(cond.flag(`h.${name}`)), clickableWhen: visible(name),
        verbs: { look: pick((v) => v.verbs.look), use: pick((v) => v.verbs.use), talk: pick((v) => v.verbs.use) },
        useItem: Object.fromEntries([...items].map((item) => [item, pick((v) => v.useItem[item] ?? v.useItemDefault)])), useItemDefault: pick((v) => v.useItemDefault) };
    });
    // Whoever speaks without walking is a drawing of the room; their character, invisible, only places the text.
    const voices = Object.entries(block.statics).map(([name, s]) => [name, s.homes?.[key] ? { ...s, screen, box: s.homes[key] } : s] as const).filter(([, s]) => s.screen === screen).map(([name, s]): GameSceneNpc => ({
      id: `voice:${name}`, name: `t.${EXIT_LABEL}`, characterId: "sky-blank", position: at(s.box[0]! + s.box[2]! / 2, s.box[1]! + s.box[3]!), facing: "south", height: kit.spriteHeight(s.box[3]! * 6),
      hasCollision: false, castShadow: false, receivesLight: false, clickBox: { halfSize: [0.001, 0.001, 0.001], offset: [0, 50, 0] },
    }));
    const joeyData = block.npcs.joey, zones = block.joey[key], joeyVerbs = joeyData && joeyWhen && zones ? verbsOf(Object.values(joeyData.actions)[0]!, id) : null;
    const companion: GameSceneNpc[] = joeyVerbs ? [{ ...companionJoey(ground, (zones!.length ? zones! : [[48, 144, 256, 159, 1]]).map(([x0, y0, x1, y1, allow]) => joeyZone([x0!, y0!, x1!, y1!], Boolean(allow)))), ...joeyVerbs, visibleWhen: cond.all(...(joeyWhen ? [joeyWhen] : []), cond.not(cond.flag("h.joey"))) }] : [];
    const sprites = spritesOf(key);
    const [sx, sy] = outline.reduce(([x, y], p) => [x + p[0]! / outline.length, y + p[1]! / outline.length], [0, 0]);
    return {
      id, label: `sky.room.${key}`, background: room.background, ground, pixelArt: { frame: FRAME, scale: [5, 6] }, hotspotPick: "listOrder", walls: [], interactions: [], music: musicOf(block.tracks),
      planes: room.masks.map(({ id: mask, file, box: [x0, y0, x1, y1], baseY }) => ({ id: mask, image: file, rect: [x0! / 320, y0! / 192, (x1! - x0!) / 320, (y1! - y0!) / 192] as [number, number, number, number], depth: 0, baseZ: kit.floorZ(baseY * 6), receivesLight: false })),
      playerSpawn: at(sx!, sy!), depthScale: kit.depthScaleRows({ by: 80 * 6, px: 56 * 6 }, { by: 191 * 6, px: 56 * 6 }), sprites, npcs: [...companion, ...walkers, ...voices], hotspots,
    };
  });

  const characters: Record<string, CharacterDefinition> = { "sky-blank": BLANK_CHARACTER, ...Object.fromEntries(Object.entries(block.characters).flatMap(([id, data]) => (data && id !== "joey" ? [[`sky-${block.id}-${id}`, character(`${block.id}-${id}`, data)]] : []))) };
  // Foster by their look (`foster.set`), with the gestures of each room.
  const playerCharacters = Object.fromEntries(Object.entries(FOSTERS).map(([set, base]) => [set, Object.fromEntries(Object.keys(block.rooms).map((key) => {
    const own = block.players[key];
    return [sceneId(key), own ? { ...base, id: `${base.id}-${key}`, actions: { ...base.actions, ...Object.fromEntries(Object.entries(own.clips).map(([name, frames]) => [name, clip(frames, false)])) } } : base];
  }))]));
  const dialogues: DialogueDefinition[] = block.dialogues.map(({ id, choices }) => ({ id: `${block.id}.${id}`, start: "root", nodes: [{ id: "root", choices: choices.map((c) => ({ text: c.text, ...(c.when ? { when: c.when as Condition } : {}), do: toActions(c.do, "", block) })) }] }) as unknown as DialogueDefinition);
  const rules: GameRuleConfig[] = [...Object.entries(block.texts).map(([id, text]) => ({ key: `t.${id}`, phrases: [text] })), ...Object.keys(block.rooms).map((key) => ({ key: `sky.room.${key}`, phrases: [`Pantalla ${key}`] }))];
  /** Sprites of a room put together by hand that the scripts of this block use. */
  const extraSprites = (key: string) => spritesOf(key);
  const script = (name: string, here: string) => toActions(block.scripts[name]!, here, block);
  return { npcScreens, extraSprites, block, scenes, characters, playerCharacters, dialogues, rules, script };
}
export type Sky = ReturnType<typeof loadSky>;
