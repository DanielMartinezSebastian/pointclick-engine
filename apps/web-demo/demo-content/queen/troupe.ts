// Los actores de las escenas y de las conversaciones. El juego original mueve «figuras» a diez pasos por segundo: cada una
// tiene un fotograma, un sitio y a veces un bucle o un destino. Aquí se calculan igual y el motor las dibuja con `setPoses`.
import { act, getSceneAnimationState, type GameRuntime, type NpcFacing, type SpritePose } from "@pointclick-engine/engine-core";
import data from "./acting.json";
import { depthOf, NATIVE, roomOf, type RoomSprite } from "./index";
import { TABLES } from "./logic/world";

/** Un gesto al hablar: cuerpo, primera cabeza, cuántas más al azar, salto a las alternas, animación previa y cierre. */
interface Gesture { state: number; dir: number; body: number; bf: number; rf: number; af: number; torso?: boolean; anim?: number[]; close: number }
/** Fotograma de una escena: [figura, dibujo, pasos, banco, destino x, y, sitio x, y, escala]. */
type ActFrame = [number, number, number, number, number, number, number, number, number];
export interface ActStep { to?: number[]; at?: number[]; scale?: number; type?: number; special?: number; ink?: string; people?: number[]; frames?: ActFrame[] }
interface Act { banks: string[]; steps: ActStep[] }
const ACTS = data.scenes as unknown as Record<string, Act>, FRAMES = data.frames as unknown as Record<string, [number, number, number, number]>, SPEECH = data.speech as unknown as Record<string, Gesture[]>;
const SPOTS = data.spots as unknown as Record<string, [number, number]>, WALKS = data.walks as unknown as Record<string, number[]>;
export const actOf = (scene: string): Act | undefined => ACTS[scene];

/** Un paso del juego. */
export const TICK_MS = 100;
const LANE = "queen.troupe", JOE = 0, JOE_BANK = "JOE_B.BBK", ROOM_BANK = 0, JOE_BANK_SLOT = 13;
/** Joe tiene un dibujo de pie y gestos propios de lado, de frente y de espaldas. */
const SIDE: Record<NpcFacing, { dir: number; body: number }> = { east: { dir: 1, body: 1 }, west: { dir: 1, body: 1 }, south: { dir: 3, body: 3 }, north: { dir: 4, body: 5 } };
/** Coger algo a media altura o del suelo: de lado, de frente y de espaldas. Arriba, siempre de espaldas. */
const GRAB: Record<"up" | "mid" | "down", Record<number, number[]>> = { up: { 1: [5, 7, 7], 3: [5, 7, 7], 4: [5, 7, 7] }, mid: { 1: [2, 2], 3: [4, 4], 4: [6, 6] }, down: { 1: [8, 8, 8], 3: [8, 8, 8], 4: [9, 9, 9] } };

interface Figure { x: number; y: number; scale: number; flip: boolean; bank: string; chain: string | null; shown: boolean; loop: { frames: [string, number][]; i: number; left: number } | null; going: { x: number; y: number; speed: number; done: () => void } | null }
export type Troupe = ReturnType<typeof createTroupe>;
export interface TroupeUi { /** Descarga dibujos por adelantado. */ preload(urls: string[]): Promise<void> }

const frameKey = (room: string, bank: string, chain: string) => `${bank.startsWith("JOE") ? "joe" : room.toLowerCase()}/${bank.replace(/\..*/, "").toLowerCase()}-${chain}`;
const urlOf = (key: string) => `/assets/demos/queen/frames/${key}.png`;

/** El gesto `state` de alguien; si no lo tiene, el de hablar normal. */
const find = (name: string, state: number, dir: number) => { const all = SPEECH[name] ?? []; return all.find((g) => g.state === state && g.dir === dir) ?? all.find((g) => g.state === 0 && g.dir === dir); };
/** Las composiciones de un gesto: una animación, un cuerpo quieto y las cabezas con que se habla. */
export function gestureOf(name: string, state: number, dir: number) {
  const g = find(name, state, dir);
  if (!g) return null;
  const body = `${g.body}`, over = (n: number) => `${body}+${n}`, close = g.close ? over(g.close) : null;
  if (g.anim) { const anim = g.anim.map((n) => (g.torso ? over(n % 500) : `${n % 500}`)); return { anim, rest: anim.at(-1)!, heads: [] as string[], others: [] as string[], close }; }
  const torso = g.rf < 0, base = torso ? over(g.bf) : body, head = torso ? find(name, g.rf === -1 ? 0 : 14, dir)! : g;
  const heads = head.bf > 0 ? Array.from({ length: Math.max(0, head.rf) + 1 }, (_, i) => head.bf + i) : [];
  return { anim: [] as string[], rest: base, heads: heads.map((n) => `${base}+${n}`), others: head.af ? heads.map((n) => `${base}+${head.af + n}`) : [], close: g.close ? `${base}+${g.close}` : null };
}

export function createTroupe(runtime: GameRuntime, ui: TroupeUi, joe: { at(): { x: number; y: number }; facing(): NpcFacing; place(x: number, y: number): Promise<void> }) {
  const figures = new Map<number, Figure>();
  let room = 0, drawn: string[] = [];
  const sprites = () => roomOf(room)?.sprites ?? [], name = () => roomOf(room)?.name ?? "";
  /** El actor que hace de un objeto; si hay varios, el que se ve ahora. */
  let casting: (candidates: RoomSprite[]) => RoomSprite | undefined = (all) => all[0];
  const actor = (n: number) => casting(sprites().filter((s) => s.person && s.object === n));

  /** Cuánto se encoge alguien en un punto del suelo (en tanto por ciento). */
  const scaleAt = (x: number, y: number) => {
    const areas = TABLES.areas[room - 1] ?? [], i = areas.findIndex(([, x0, y0, x1, y1]) => x >= x0! && x <= x1! && y >= y0! && y <= y1!), scale = roomOf(room)?.scales[i];
    if (i < 0 || !scale) return 100;
    const [y0, a, y1, b] = scale as [number, number, number, number];
    return Math.round(a + ((b - a) * (y - y0)) / Math.max(1, y1 - y0));
  };
  const figure = (n: number): Figure => {
    const known = figures.get(n);
    if (known) return known;
    const blank = { flip: false, shown: true, loop: null, going: null, scale: 100 }, played = n ? actor(n) : undefined;
    const spot = SPOTS[n] ?? [0, 0];
    const made: Figure = n === JOE ? { ...blank, ...joe.at(), scale: scaleAt(joe.at().x, joe.at().y), flip: joe.facing() === "west", bank: JOE_BANK, chain: `${SIDE[joe.facing()].body}` }
      : played ? { ...blank, x: played.at![0]!, y: played.at![1]!, scale: played.scale!, flip: TABLES.objects[n - 1]![7] === -3, bank: played.bank!, chain: `${played.stands}` }
        : { ...blank, x: spot[0], y: spot[1], bank: `${name()}.BBK`, chain: null };
    figures.set(n, made);
    return made;
  };

  /** Lleva las figuras a la pantalla. Una sustituye al jugador o a los dibujos de su objeto. */
  const draw = () => {
    const poses: Record<string, SpritePose | null | undefined> = Object.fromEntries(drawn.map((id) => [id, undefined]));
    for (const [n, f] of figures) {
      const played = n ? actor(n) : undefined, id = n === JOE ? "player" : played?.id ?? `figure-${n}`, size = f.chain ? FRAMES[frameKey(name(), f.bank, f.chain)] : undefined;
      if (n && !played) for (const s of sprites()) if (s.object === n) poses[s.id] = null;
      if (!f.shown) { poses[id] = null; continue; }
      if (!size) continue;
      const [w, h, hx, hy] = size, k = f.scale / 100;
      poses[id] = { image: urlOf(frameKey(name(), f.bank, f.chain!)), rect: [(f.x - (f.flip ? w - hx : hx) * k) / NATIVE[0], (f.y - hy * k) / NATIVE[1], (w * k) / NATIVE[0], (h * k) / NATIVE[1]], baseZ: depthOf(f.y), ...(f.flip ? { flip: true } : {}) };
    }
    drawn = Object.keys(poses).filter((id) => poses[id] !== undefined);
    getSceneAnimationState().setPoses(poses);
  };
  /** Un paso: avanza bucles y recorridos. */
  const advance = () => {
    for (const f of figures.values()) {
      if (f.loop && --f.loop.left <= 0) { f.loop.i = (f.loop.i + 1) % f.loop.frames.length; [f.chain, f.loop.left] = f.loop.frames[f.loop.i]!; }
      if (f.going) {
        const { x, y, speed, done } = f.going, dx = x - f.x, dy = y - f.y, far = Math.max(Math.abs(dx), Math.abs(dy));
        if (far <= speed) { f.x = x; f.y = y; f.going = null; done(); } else { f.x += (dx * speed) / far; f.y += (dy * speed) / far; }
      }
    }
    draw();
  };
  const wait = async (ticks: number) => { for (let i = 0; i < ticks; i++) { advance(); await runtime.runScript([act.wait(TICK_MS)]).done; } };
  /** Mientras dura algo que hace el motor (una frase, un paseo), la compañía sigue moviéndose. `each` corre antes de cada paso. */
  const during = async (what: Promise<unknown>, each: (tick: number) => void = () => {}) => {
    let over = false;
    const end = what.finally(() => { over = true; });
    void (async () => { for (let tick = 0; !over; tick++) { each(tick); advance(); if (await runtime.runScript([act.wait(TICK_MS)], { lane: LANE, interrupt: true }).done === "cancelled") return; } })();
    await end;
  };

  const speaker = (n: number) => (n === JOE ? "JOE" : actor(n)?.person ?? "");
  const step = async (scene: string, index: number): Promise<void> => {
    const scripted = ACTS[scene], now = scripted?.steps[index];
    if (!scripted || !now?.frames) return;
    const bankOf = (b: number) => (b === ROOM_BANK ? `${name()}.BBK` : b === JOE_BANK_SLOT ? JOE_BANK : scripted.banks[b - 1] ?? ""), first = figure(now.frames[0]![0]), moves: Promise<void>[] = [];
    if (now.at) { [first.x, first.y] = now.at as [number, number]; first.shown = true; if (now.frames[0]![0] === JOE) first.scale = now.scale || scaleAt(first.x, first.y); }
    if (now.type === 1) {
      // Un bucle que sigue solo mientras pasan otras cosas.
      const [, drawn, , bank] = now.frames[0]!, frames = now.frames.map(([, n, ticks]) => [`${Math.abs(n)}`, ticks] as [string, number]);
      Object.assign(first, { bank: bankOf(bank), flip: drawn < 0, shown: true, chain: frames[0]![0], loop: { frames, i: 0, left: frames[0]![1] } });
    }
    for (const [n, , , , x, y] of now.frames) if (x || y) { const f = figure(n); moves.push(new Promise((done) => { f.going = { x, y, speed: now.special || 4, done }; f.shown = true; })); }
    if (now.type !== 1) {
      for (const [n, drawn, ticks, bank, mx, my, x, y] of now.frames) {
        const f = figure(n), walks = mx > 0 || my > 0, person = n > 0 && !!actor(n);
        f.loop = null; f.shown = drawn !== 0;
        if (!drawn) { draw(); continue; }
        if (!(walks && person)) { f.bank = bankOf(bank); f.chain = `${Math.abs(drawn)}`; if (n === JOE) f.scale = now.scale || scaleAt(f.x, f.y); f.flip = drawn < 0; }
        if (x || y) { f.x = x; f.y = y; }
        await wait(ticks);
      }
    }
    if (moves.length) { let there = false; void Promise.all(moves).then(() => { there = true; }); while (!there) await wait(1); }
    draw();
  };

  /** Alguien anda hasta un punto, con sus propios pasos. */
  const walkPerson = async (n: number, to: number[]) => {
    const f = figure(n), w = WALKS[speaker(n)], [x, y] = to as [number, number], dx = x - f.x, dy = y - f.y;
    if (!w) return;
    const [left, leftEnd, right, rightEnd, back, backEnd, front, frontEnd, stand, standBack, animSpeed, speed] = w as [number, number, number, number, number, number, number, number, number, number, number, number];
    const upright = Math.abs(dy) > Math.abs(dx), range = upright && dy < 0 && back ? [back, backEnd] : upright && dy > 0 && front ? [front, frontEnd] : dx < 0 ? [left, leftEnd] : [right, rightEnd];
    const frames = Array.from({ length: Math.abs(range[1]! - range[0]!) + 1 }, (_, i) => [`${Math.abs(range[0]!) + i}`, animSpeed] as [string, number]);
    f.flip = range[0]! < 0; f.shown = true; f.chain = frames[0]![0]; f.loop = { frames, i: 0, left: animSpeed };
    let there = false;
    f.going = { x, y, speed: Math.max(1, (f.scale * speed) / (upright ? 200 : 100)), done: () => { there = true; } };
    while (!there) { f.scale = scaleAt(f.x, f.y); await wait(1); }
    f.loop = null; f.chain = `${range[0] === back ? standBack : stand}`; draw();
  };

  /** Alguien hace el gesto `state` mientras suena `what`; sin `what`, solo el gesto. */
  const gesture = async (n: number, state: number, what: (() => Promise<void>) | null, talks: boolean) => {
    const who = speaker(n), dir = n === JOE ? SIDE[joe.facing()].dir : 0, plan = gestureOf(who, state, dir);
    if (!plan) { if (what) await during(what()); return; }
    const f = figure(n), bank = f.bank = n === JOE ? JOE_BANK : actor(n)!.bank!, chains = [...plan.anim, plan.rest, ...plan.heads, ...plan.others, ...(plan.close ? [plan.close] : [])];
    f.loop = null; f.shown = true;
    if (n === JOE) f.flip = joe.facing() === "west";
    await ui.preload(chains.map((chain) => frameKey(name(), bank, chain)).filter((key) => FRAMES[key]).map(urlOf));
    f.chain = plan.anim[0] ?? plan.rest;
    // La cabeza cambia cada dos pasos y, una de cada dos veces, a las alternas.
    const pose = (tick: number) => {
      if (plan.anim.length) f.chain = plan.anim[Math.min(tick, plan.anim.length - 1)]!;
      else if (tick % 2 === 0) { const list = plan.others.length && tick % 4 === 0 ? plan.others : plan.heads; f.chain = talks && list.length ? list[Math.floor(Math.random() * list.length)]! : plan.rest; }
    };
    if (what) await during(what(), pose);
    else for (let tick = 0; tick < Math.max(1, plan.anim.length); tick++) { pose(tick); await wait(1); }
    if (n !== JOE) f.chain = plan.close ?? plan.rest; else if (what) f.chain = `${SIDE[joe.facing()].body}`;
    draw();
  };

  return {
    /** Se está en otra sala. */
    enter(id: number, cast: typeof casting) { room = id; casting = cast; figures.clear(); draw(); },
    step, walkPerson, gesture, during, wait,
    speaker,
    /** Se gira una persona. */
    turn(n: number, facing: NpcFacing) { if (n !== JOE) figure(n).flip = facing === "west"; else { const f = figures.get(JOE); if (f) { f.flip = facing === "west"; f.chain = `${SIDE[facing].body}`; f.bank = JOE_BANK; } } draw(); },
    /** Coloca a alguien (o lo quita) sin que ande. */
    stand(n: number, at: number[] | null) { const f = figure(n); if (at) [f.x, f.y] = at as [number, number]; f.shown = at !== null; if (n === JOE && at) f.scale = scaleAt(f.x, f.y); draw(); },
    async grab(how: "down" | "up" | "mid") { const f = figure(JOE); f.bank = JOE_BANK; for (const n of GRAB[how][SIDE[joe.facing()].dir]!) { f.chain = `${n}`; await wait(1); } f.chain = `${SIDE[joe.facing()].body}`; draw(); },
    /** Dónde tiene alguien la cabeza, y su altura de pies. */
    headOf(n: number): [number, number] { const f = figure(n), size = f.chain ? FRAMES[frameKey(name(), f.bank, f.chain)] : undefined; return [f.x, f.y - ((size?.[3] ?? 40) * f.scale) / 100]; },
    /** Joe vuelve a ser el jugador del motor, donde lo haya dejado la escena. */
    async releaseJoe() {
      const f = figures.get(JOE);
      if (!f) return;
      figures.delete(JOE);
      if (f.shown) await joe.place(Math.round(f.x), Math.round(f.y));
      draw();
    },
    /** Todos vuelven a lo suyo. */
    dismiss() { figures.clear(); draw(); },
    /** Un objeto deja de estar en manos de la escena: vuelve a verse como diga la partida. */
    drop(n: number) { if (figures.delete(n)) draw(); },
    joeAt: () => { const f = figures.get(JOE); return f?.shown ? { x: Math.round(f.x), y: Math.round(f.y) } : null; },
    /** Los dibujos de una escena en esta sala. */
    preload(scene: string, upTo: { room?: number }[]) {
      const scripted = ACTS[scene], urls = new Set<string>(); let where = name();
      scripted?.steps.forEach((s, i) => { where = roomOf(upTo[i]?.room ?? 0)?.name ?? where; for (const [, n, , b] of s.frames ?? []) { const key = frameKey(where, b === ROOM_BANK ? `${where}.BBK` : b === JOE_BANK_SLOT ? JOE_BANK : scripted.banks[b - 1] ?? "", `${Math.abs(n)}`); if (n && FRAMES[key]) urls.add(urlOf(key)); } });
      return ui.preload([...urls]);
    },
  };
}
