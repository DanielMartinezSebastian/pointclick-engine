// Los actores de las escenas y de las conversaciones. El juego original mueve «figuras» a diez pasos por segundo: cada una
// tiene un fotograma, un sitio y a veces un bucle o un destino. Aquí se calculan igual y el motor las dibuja con `setPoses`.
import { act, getSceneState, type GameRuntime, type NpcFacing, type SpritePose } from "@pointclick-engine/engine-core";
import { depthRatioAt, getSceneAnimationState, toneAt } from "@pointclick-engine/engine-core/advanced";
import data from "./acting.json";
import { ASSETS, BEHIND, COATS, placeOf, roomOf, TONES, VIEW, type RoomSprite } from "./index";
import { TABLES } from "./logic/world";

/** Un gesto al hablar: cuerpo, primera cabeza, cuántas más al azar, salto a las alternas, animación previa y cierre. */
interface Gesture { state: number; dir: number; body: number; bf: number; rf: number; af: number; torso?: boolean; anim?: number[]; close: number }
/** Fotograma de una escena: [figura, dibujo, pasos, banco, destino x, y, sitio x, y, escala, sonido]. */
type ActFrame = [number, number, number, number, number, number, number, number, number, number?];
export interface ActStep { to?: number[]; at?: number[]; scale?: number; type?: number; special?: number; ink?: string; people?: number[]; frames?: ActFrame[] }
interface Act { banks: string[]; steps: ActStep[] }
const ACTS = data.scenes as unknown as Record<string, Act>, /** Tamaño y punto de apoyo de cada dibujo. Si sus colores se mueven solos: cuántos pasos tardan en repetirse y cada cuántos cambian. */
  FRAMES = data.frames as unknown as Record<string, [number, number, number, number, number?, number?]>, SPEECH = data.speech as unknown as Record<string, Gesture[]>;
/** Dónde va cada objeto según el aspecto que tenga. */
const SPOTS = data.spots as unknown as Record<string, Record<string, [number, number]>>, WALKS = data.walks as unknown as Record<string, number[]>;
/** Tres figuras por instante [x, y, dibujo], y un sonido. La persecución y la pelea final. */
type BamBeat = [[number, number, number], [number, number, number], [number, number, number], number];
const BAM = data.bam as unknown as Record<number, { sfx: number; runs: BamBeat[][] }>;
export const CREDITS = data.credits as unknown as Record<string, { wait?: number; lines: [number, number, string, string][] }[]>;
export const actOf = (scene: string): Act | undefined => ACTS[scene];

/** Un paso del juego. */
export const TICK_MS = 100;
const LANE = "queen.troupe", BAM_LANE = "queen.bam", OIL = 594, OIL_BEAT = 60, CABIN = 108, JOE = 0, SCENERY = -1000, FIRST_STILL = 20, BOMB_AT = 136, BOMB_FROM = 272, ROOM_BANK = 0, JOE_BANK_SLOT = 13, FAST_MS = 20;
/** Joe tiene un dibujo de pie y gestos propios de lado, de frente y de espaldas. */
const SIDE: Record<NpcFacing, { dir: number; body: number }> = { east: { dir: 1, body: 1 }, west: { dir: 1, body: 1 }, south: { dir: 3, body: 3 }, north: { dir: 4, body: 5 } };
/** Coger algo a media altura o del suelo: de lado, de frente y de espaldas. Arriba, siempre de espaldas. */
const GRAB: Record<"up" | "mid" | "down", Record<number, number[]>> = { up: { 1: [5, 7, 7], 3: [5, 7, 7], 4: [5, 7, 7] }, mid: { 1: [2, 2], 3: [4, 4], 4: [6, 6] }, down: { 1: [8, 8, 8], 3: [8, 8, 8], 4: [9, 9, 9] } };

interface Figure { x: number; y: number; /** Dónde estaba al empezar: sin fotograma propio se ve su dibujo de siempre, corrido desde aquí. */ from: [number, number]; scale: number; flip: boolean; bank: string; chain: string | null; shown: boolean; loop: { frames: [string, number][]; i: number; left: number } | null; going: { x: number; y: number; speed: number; done: () => void } | null }
export type Troupe = ReturnType<typeof createTroupe>;
export interface TroupeUi { /** Descarga dibujos por adelantado. */ preload(urls: string[]): Promise<void>; /** Se está saltando la escena. */ hurry(): boolean; song(id: number): void; /** Un efecto por su número. */ noise(id: number): void; shake(): void }
export interface TroupeJoe { at(): { x: number; y: number }; facing(): NpcFacing; /** Qué ropa lleva. */ coat(): number; place(x: number, y: number): Promise<void> }

/** La ropa de Joe tiene sus dibujos; los demás van con los colores de cada sala. Lo que pasa «donde esté Joe» va con los de la primera. */
const JOE_FILE = /^(joe[du]?)_[ab]$/;
function frameKey(room: number, bank: string, chain: string): string {
  const file = bank.replace(/\..*/, "").toLowerCase(), coat = JOE_FILE.exec(file)?.[1];
  if (coat) { const key = `${coat}/${file}-${chain}`; return FRAMES[key] ? key : `joe/joe_b-${chain}`; }
  const key = `r${room}/${file}-${chain}`;
  return FRAMES[key] ? key : `r1/${file}-${chain}`;
}
/** El dibujo, con los colores que le tocan en ese paso del juego. */
const urlOf = (key: string, tick = 0) => { const [, , , , period = 1, every = 1] = FRAMES[key]!, turn = Math.floor((tick % period) / every) * every; return `${ASSETS}/frames/${key}${turn ? `_${turn}` : ""}.png`; };
const urlsOf = (key: string) => { const [, , , , period = 1, every = 1] = FRAMES[key]!; return Array.from({ length: Math.ceil(period / every) }, (_, i) => urlOf(key, i * every)); };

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

export function createTroupe(runtime: GameRuntime, ui: TroupeUi, joe: TroupeJoe, /** El aspecto que tiene ahora un objeto. */ lookOf: (n: number) => number) {
  const figures = new Map<number, Figure>();
  let room = 0, drawn: string[] = [], ticks = 0;
  /** A quién sigue la cámara (una figura), o la columna en la que se ha quedado. */
  let camera: { figure: number } | { scroll: number; /** Va a la par con piezas del decorado: sin suavizar. */ exact?: boolean } = { figure: JOE };
  /** La animación de fondo de la sala, si la tiene en marcha: sigue sola, también mientras se juega. */
  let bam: { run: BamBeat[]; i: number; stopping: boolean; done: (() => void) | null } | null = null, acting = 0;
  /** En la cabina del zepelín Joe es una cabeza grande, con sus propios gestos. */
  const bigHead = () => room === CABIN;
  const joeStands = () => (bigHead() ? "1" : `${SIDE[joe.facing()].body}`);
  const joeBank = () => bigHead() ? "JOE_E.ACT" : `${COATS[joe.coat()]!.toUpperCase()}_B.BBK`;
  const sprites = () => roomOf(room)?.sprites ?? [], name = () => roomOf(room)?.name ?? "";
  /** El actor que hace de un objeto; si hay varios, el que se ve ahora. */
  let casting: (candidates: RoomSprite[]) => RoomSprite | undefined = (all) => all[0];
  /** Las piezas fijas del decorado también se mueven en algunas escenas. Son figuras con número negativo: su sitio en la lista de dibujos. */
  const scenery = (n: number) => (n <= SCENERY ? sprites()[SCENERY - n] : undefined);
  const actor = (n: number) => casting(sprites().filter((s) => s.person && s.object === n));

  /** Cuánto se encoge alguien en un punto del suelo (en tanto por ciento). */
  const scaleAt = (x: number, y: number) => {
    const areas = TABLES.areas[room - 1] ?? [], i = areas.findIndex(([, x0, y0, x1, y1]) => x >= x0! && x <= x1! && y >= y0! && y <= y1!), scale = roomOf(room)?.scales[i];
    if (i < 0 || !scale) return 100;
    const [y0, a, y1, b] = scale as [number, number, number, number];
    return Math.round(a + ((b - a) * (y - y0)) / Math.max(1, y1 - y0));
  };
  /** El tamaño de Joe es el que le da el motor al andar: así no cambia al pararse a hablar. */
  const joeScale = ({ x, y }: { x: number; y: number }) => { if (roomOf(room)?.backstage) return scaleAt(x, y); const [wx, , z] = placeOf(room).at(x, y); return depthRatioAt(getSceneState().scene.depthScale, z, wx) * 100; };
  const figure = (n: number): Figure => {
    const known = figures.get(n);
    if (known) return known;
    const blank = { flip: false, shown: true, loop: null, going: null, scale: 100 }, played = n ? actor(n) : undefined;
    const spots = SPOTS[n] ?? {}, spot = spots[lookOf(n)] ?? Object.values(spots)[0] ?? [0, 0];
    const piece = scenery(n);
    const made: Figure = piece ? { ...blank, from: [0, 0], x: 0, y: piece.foot!, bank: "", chain: null } : n === JOE ? { ...blank, from: [0, 0], ...joe.at(), scale: joeScale(joe.at()), flip: joe.facing() === "west", bank: joeBank(), chain: joeStands() }
      : played ? { ...blank, from: [0, 0], x: played.at![0]!, y: played.at![1]!, scale: played.scale!, flip: TABLES.objects[n - 1]![7] === -3, bank: played.bank!, chain: `${played.stands}` }
        : { ...blank, from: [...spot], x: spot[0], y: spot[1], bank: `${name()}.BBK`, chain: null };
    figures.set(n, made);
    return made;
  };

  /** Un objeto que una escena mueve sin darle otro dibujo: el suyo, con su animación. */
  const drawUsual = (n: number, f: Figure, poses: Record<string, SpritePose | null | undefined>) => {
    const usual = sprites().find((s) => s.object === n && s.look === lookOf(n));
    if (!usual) return;
    const [columns, rows] = roomOf(room)?.size ?? VIEW, k = f.scale / 100, [fromX, fromY] = f.from;
    let left = ticks % usual.draws.reduce((sum, [, hold]) => sum + hold, 0);
    const [image, , x, y, w, h] = usual.draws.find(([, hold]) => (left -= hold) < 0)!;
    poses[usual.id] = { image: `${ASSETS}/r${room}/${image}.png`, rect: [(f.x + (x - fromX) * k) / columns, (f.y + (y - fromY) * k) / rows, (w * k) / columns, (h * k) / rows], ...(usual.foot === undefined ? {} : { baseZ: placeOf(room).depthOf(f.y + BEHIND) }) };
  };
  /** Lleva las figuras a la pantalla. Una sustituye al jugador o a los dibujos de su objeto. */
  const draw = () => {
    const poses: Record<string, SpritePose | null | undefined> = Object.fromEntries(drawn.map((id) => [id, undefined]));
    const [columns, rows] = roomOf(room)?.size ?? VIEW;
    // Los colores de la ropa de Joe son los mismos en todos sus dibujos: cambian con el suelo que pisa él.
    const lit = figures.get(JOE) ?? joe.at(), tones = TONES[room], tone = tones && toneAt(tones, lit.x, lit.y);
    for (const [n, f] of figures) {
      const piece = scenery(n);
      if (piece) {
        // Lo que se guarda de ella es cuánto se ha corrido.
        const [image, , x, y, w, h] = piece.draws[0]!;
        poses[piece.id] = f.shown ? { image: `${ASSETS}/r${room}/${image}.png`, rect: [(x + f.x) / columns, y / rows, w / columns, h / rows], baseZ: placeOf(room).depthOf(f.y + BEHIND) } : null;
        continue;
      }
      const played = n ? actor(n) : undefined, id = n === JOE ? "player" : played?.id ?? `figure-${n}`, size = f.chain ? FRAMES[frameKey(room, f.bank, f.chain)] : undefined;
      if (n && !played) for (const s of sprites()) if (s.object === n) poses[s.id] = null;
      if (!f.shown) { poses[id] = null; continue; }
      if (!size) { if (n && !played && !f.chain) drawUsual(n, f, poses); continue; }
      const [w, h, hx, hy] = size, k = f.scale / 100;
      poses[id] = { image: urlOf(frameKey(room, f.bank, f.chain!), ticks), rect: [Math.round(f.x - (f.flip ? w - hx : hx) * k) / columns, Math.round(f.y - hy * k) / rows, (w * k) / columns, (h * k) / rows], baseZ: placeOf(room).depthOf(f.y + (n === JOE ? 0 : BEHIND)), ...(f.flip ? { flip: true } : {}), ...(tone && JOE_FILE.test(f.bank.split(".")[0]!.toLowerCase()) ? { tone } : {}) };
    }
    drawn = Object.keys(poses).filter((id) => poses[id] !== undefined);
    getSceneAnimationState().setPoses(poses);
  };
  const [TRUCK, RIDER, SPARKS] = [5, 6, 7];
  const bamStep = () => {
    if (!bam) return;
    const [a, b, c, sound] = bam.run[bam.i]!;
    for (const [id, [x, y, drawn]] of [[TRUCK, a], [RIDER, b], [SPARKS, c]] as const) { const f = numbered(id); if (f) Object.assign(f, { x, y, chain: drawn ? `${Math.abs(drawn)}` : f.chain, flip: drawn < 0, shown: drawn !== 0, bank: `${name()}.BBK`, loop: null, going: null }); }
    if (!ui.hurry()) { if (sound < 0) ui.song(-sound); if (sound === 2 || sound === 3) ui.noise(BAM[room]!.sfx); if (sound === 1 || sound === 3) ui.shake(); }
    if (sound !== 99 && bam.i + 1 < bam.run.length) { bam.i++; return; }
    const { runs } = BAM[room]!;
    bam.i = 0; bam.run = runs[Math.floor(Math.random() * runs.length)]!;
    if (bam.stopping) { const { done } = bam; bam = null; done?.(); }
  };
  /** Un paso: avanza bucles y recorridos. */
  const advance = () => {
    ticks++;
    bamStep();
    for (const f of figures.values()) {
      if (f.loop && --f.loop.left <= 0) { f.loop.i = (f.loop.i + 1) % f.loop.frames.length; [f.chain, f.loop.left] = f.loop.frames[f.loop.i]!; }
      if (f.going) {
        const { x, y, speed, done } = f.going, dx = x - f.x, dy = y - f.y, far = Math.max(Math.abs(dx), Math.abs(dy));
        if (far <= speed) { f.x = x; f.y = y; f.going = null; done(); } else { f.x += (dx * speed) / far; f.y += (dy * speed) / far; }
      }
    }
    draw();
  };
  const wait = async (ticks: number, ms = TICK_MS) => { acting++; for (let i = 0; i < ticks; i++) { advance(); if (!ui.hurry()) await runtime.runScript([act.wait(ms)]).done; } acting--; };
  /** Mientras dura algo que hace el motor (una frase, un paseo), la compañía sigue moviéndose. `each` corre antes de cada paso. */
  const during = async (what: Promise<unknown>, each: (tick: number) => void = () => {}) => {
    let over = false;
    acting++;
    const end = what.finally(() => { over = true; acting--; });
    void (async () => { for (let tick = 0; !over; tick++) { each(tick); advance(); if (await runtime.runScript([act.wait(TICK_MS)], { lane: LANE, interrupt: true }).done === "cancelled") return; } })();
    await end;
  };

  const speaker = (n: number) => (n === JOE ? (bigHead() ? "JOE-E" : "JOE") : actor(n)?.person ?? "");
  const step = async (scene: string, index: number, sound: (id: number) => void): Promise<void> => {
    const scripted = ACTS[scene], now = scripted?.steps[index];
    if (!scripted || !now?.frames) return;
    const bankOf = (b: number) => (b === ROOM_BANK ? `${name()}.BBK` : b === JOE_BANK_SLOT ? joeBank() : scripted.banks[b - 1] ?? ""), first = figure(now.frames[0]![0]), moves: Promise<void>[] = [];
    if (now.at) { [first.x, first.y] = now.at as [number, number]; first.shown = true; if (now.frames[0]![0] === JOE) first.scale = now.scale || joeScale(first); }
    if (now.type === 1) {
      // Un bucle que sigue solo mientras pasan otras cosas.
      const [, drawn, , bank] = now.frames[0]!, frames = now.frames.map(([, n, ticks]) => [`${Math.abs(n)}`, ticks] as [string, number]);
      Object.assign(first, { bank: bankOf(bank), flip: drawn < 0, shown: true, chain: frames[0]![0], loop: { frames, i: 0, left: frames[0]![1] } });
    }
    for (const [n, , , , x, y] of now.frames) if (x || y) { const f = figure(n); f.going?.done(); moves.push(new Promise((done) => { f.going = { x, y, speed: now.special || 4, done }; f.shown = true; })); }
    if (now.type !== 1) {
      for (const [n, drawn, ticks, bank, mx, my, x, y, , song] of now.frames) {
        const f = figure(n), walks = mx > 0 || my > 0, person = n > 0 && !!actor(n);
        f.loop = null; f.shown = drawn !== 0;
        if (!drawn) { draw(); continue; }
        if (!(walks && person)) { f.bank = bankOf(bank); f.chain = `${Math.abs(drawn)}`; if (n === JOE) f.scale = now.scale || joeScale(f); f.flip = drawn < 0; }
        if (x || y) { f.x = x; f.y = y; }
        await wait(ticks);
        if (song && !ui.hurry()) sound(song);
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
    const who = speaker(n), dir = n === JOE && !bigHead() ? SIDE[joe.facing()].dir : 0, plan = gestureOf(who, state, dir);
    // Fuera de plano se le oye, pero no se le ve.
    if (!plan || (n === JOE && figures.get(JOE)?.shown === false)) { if (what) await during(what()); return; }
    if (ui.hurry()) return;
    const f = figure(n), bank = f.bank = n === JOE ? joeBank() : actor(n)!.bank!, chains = [...plan.anim, plan.rest, ...plan.heads, ...plan.others, ...(plan.close ? [plan.close] : [])];
    f.loop = null; f.shown = true;
    if (n === JOE) f.flip = joe.facing() === "west";
    await ui.preload(chains.map((chain) => frameKey(room, bank, chain)).filter((key) => FRAMES[key]).flatMap(urlsOf));
    f.chain = plan.anim[0] ?? plan.rest;
    // La cabeza cambia cada dos pasos y, una de cada dos veces, a las alternas.
    const pose = (tick: number) => {
      if (plan.anim.length) f.chain = plan.anim[Math.min(tick, plan.anim.length - 1)]!;
      else if (tick % 2 === 0) { const list = plan.others.length && tick % 4 === 0 ? plan.others : plan.heads; f.chain = talks && list.length ? list[Math.floor(Math.random() * list.length)]! : plan.rest; }
    };
    if (what) await during(what(), pose);
    else for (let tick = 0; tick < Math.max(1, plan.anim.length); tick++) { pose(tick); await wait(1); }
    if (n !== JOE) f.chain = plan.close ?? plan.rest; else if (what) f.chain = joeStands();
    draw();
  };

  /** Las figuras tienen número: 1 a 3, las personas; desde 5, lo que se mueve; desde 20, lo quieto. Es como las nombra el código del juego. */
  const numbered = (wanted: number): Figure | null => {
    const start = TABLES.roomStart[room - 1]! + 1, end = TABLES.roomStart[room] ?? TABLES.objects.length, all = sprites().filter((s) => !s.object && s.foot !== undefined);
    const quiet = (s: RoomSprite) => s.still || s.draws.length === 1, fixed = all.filter(quiet)[wanted - FIRST_STILL];
    if (fixed) return figure(SCENERY - sprites().indexOf(fixed));
    let person = 0, moving = 4 + all.filter((s) => !quiet(s)).length, still = 19 + all.filter(quiet).length;
    for (let n = start; n <= end; n++) {
      const image = TABLES.objects[n - 1]![7]!, drawing = image <= -10 ? -(image + 10) : image > 0 ? image % 5000 : 0;
      const number = image === -3 || image === -4 ? ++person : image === -1 || (drawing && TABLES.still[drawing - 1]) ? ++still : image === -2 || drawing ? ++moving : 0;
      if (number === wanted) return figure(n);
    }
    return null;
  };
  /** Lleva la cámara a una columna, sin seguir a nadie. `each` mueve a la vez lo que haga falta. */
  const pan = async (to: number, speed: number, ms = TICK_MS, each: () => void = () => {}) => {
    let at = Math.min(Math.max(0, api.camera() - VIEW[0] / 2), (roomOf(room)?.size[0] ?? VIEW[0]) - VIEW[0]);
    while (at !== to) { at = at < to ? Math.min(to, at + speed) : Math.max(to, at - speed); camera = { scroll: at, exact: ms === FAST_MS }; each(); await wait(1, ms); }
    camera = { scroll: to, exact: ms === FAST_MS };
  };
  const grow = async (f: Figure | null, from: number, to: number, by: number, rise = 0) => { if (f) for (let k = from; by > 0 ? k <= to : k >= to; k += by) { f.scale = k; f.y -= rise; f.shown = true; await wait(1); } };
  /** Pone en marcha (o para) la animación de fondo de la sala. */
  const setBam = (on: boolean) => {
    if (!on) { bam = null; return; }
    if (bam || !BAM[room]) return;
    bam = { run: BAM[room].runs[0]!, i: 0, stopping: false, done: null };
    const mine = bam;
    // Si nadie está actuando, avanza sola.
    void (async () => { while (bam === mine) { if (!acting) advance(); if (await runtime.runScript([act.wait(TICK_MS)], { lane: BAM_LANE }).done === "cancelled") return; } })();
  };
  /** Movimientos que el original lleva escritos en código. */
  const special = async (n: number): Promise<void> => {
    if (n === 7 || n === 9) setBam(true);
    else if (n === 8) { setBam(false); figure(OIL).shown = false; const sparks = numbered(SPARKS); if (sparks) sparks.shown = false; }
    else if (n === 10) { if (bam) { const stopping = bam; stopping.stopping = true; while (bam === stopping) await wait(1); } }
    else if (n === 31) { while (bam && bam.i !== OIL_BEAT) await wait(1); }
    else if (n === 15) { await pan(320, 16); camera = { figure: TABLES.objects.findIndex((_, i) => figures.get(i + 1) === numbered(1)) + 1 }; }
    else if (n === 16) camera = { figure: JOE };
    else if (n === 17) await pan(285, 1, FAST_MS);
    else if (n === 18) await pan(0, 4, FAST_MS);
    else if (n === 20) await pan(320, 16);
    else if (n === 24) { await pan(Math.min(320, Math.max(0, Math.round((figures.get(JOE)?.x ?? joe.at().x) - VIEW[0] / 2))), 16); camera = { figure: JOE }; }
    else if (n === 26) await pan(144, 8);
    else if (n === 27) { const azura = numbered(5), love = numbered(6); await pan(320, 8, TICK_MS, () => { if (!azura || !love) return; const apart = love.x - azura.x > 128; azura.x += apart ? 10 : 8; love.x += apart ? 6 : 8; }); }
    else if (n === 11 || n === 12) { const f = numbered(5); if (!f) return; Object.assign(f, { x: 160, y: 200, chain: "1", bank: `${name()}.BBK`, loop: null }); await grow(f, 10, 100, 4); await wait(20); }
    else if (n === 13) await grow(numbered(6), 100, 35, -5);
    else if (n === 34) { const f = numbered(5); if (f) { Object.assign(f, { x: 161, y: 200, loop: null }); await grow(f, 5, 100, 5, 4); } }
    else if (n === 29) {
      // El zepelín se aleja mientras pasan los créditos.
      const blimp = numbered(7); if (!blimp) return;
      let { x } = blimp; const { y } = blimp;
      for (let z = 256; x > 0 && !ui.hurry(); z++) { Object.assign(blimp, { x: (x * 256) / z + 150, y: (y * 256) / z + 112, scale: (100 * 256) / z, shown: true }); if (z % 6 === 0) x--; await wait(1); }
    }
    else if (n === 30) { const blimp = numbered(7), f = numbered(20); if (blimp) blimp.shown = false; if (f) { Object.assign(f, { x: 160, y: 100 }); await grow(f, 5, 100, 5); } await wait(50); }
    else if (n === 36) {
      const shift = (list: [number, number][], by: number) => { for (const [id, dx] of list) { const f = numbered(id); if (f) f.x += dx * by; } };
      shift([[20, 115], [21, 160], [22, 160], [1, 320], [23, 320], [24, 320], [25, 480], [26, 480]], 1);
      await pan(160, 8, FAST_MS, () => shift([[20, 16], [21, 16], [22, 16], [1, 24], [23, 24], [24, 24], [25, 32], [26, 32]], -1));
    } else if (n === 38) {
      const box = numbered(20), beam = numbered(21), crate = numbered(22), clock = numbered(23), hands = numbered(24); if (box) box.x += 560; if (beam) beam.x += 30; if (crate) crate.x += 540;
      await pan(290, 1, FAST_MS, () => { for (const [f, by] of [[box, 2], [beam, 1], [crate, 3], [clock, 2], [hands, 2]] as const) if (f) f.x -= by; });
    } else if (n === 39) { const bomb = numbered(21), other = numbered(22); 
      // La bomba aparece cuando la cámara ya ha empezado, y sigue hasta su sitio aunque la cámara haya llegado.
      let scroll = Math.max(0, api.camera() - VIEW[0] / 2);
      while (scroll > 0 || (bomb && bomb.x < BOMB_AT)) {
        scroll = Math.max(0, scroll - 5); camera = { scroll, exact: true };
        if (bomb && scroll < BOMB_FROM && bomb.x < BOMB_AT) bomb.x += 2;
        if (other) other.x += 5;
        await wait(1, FAST_MS);
      }
    }
    else if (n === 28) {
      // El rayo que derriba el avión.
      const plane = numbered(5), bolt = numbered(20), fire = numbered(6); if (!plane) return;
      let swing = 0, up = -1; Object.assign(plane, { y: 135, scale: 20, shown: true });
      for (let x = 660; x > 163; x -= 6) { plane.x = x; plane.y = 135 + swing; swing -= up; if (Math.abs(swing) > 9) up = -up; plane.scale = Math.min(100, plane.scale + 1); camera = { scroll: Math.min(320, x - 163) }; await wait(1); }
      camera = { scroll: 0 }; plane.scale = 100; plane.x += 8; plane.y += 6;
      if (bolt) Object.assign(bolt, { x: 160, y: 0, chain: "18", bank: `${name()}.BBK`, shown: true, loop: null });
      Object.assign(plane, { chain: "4", bank: `${name()}.BBK`, loop: null }); if (fire) Object.assign(fire, { x: plane.x, y: plane.y + 10, chain: "19", bank: `${name()}.BBK`, shown: true, loop: null });
      await wait(1);
      for (let x = 163, k = 20, j = 1; x > -30; x -= 10) { plane.y += 4; plane.x = x; plane.chain = `${j}`; if (fire) { fire.y += 4; fire.x = x; fire.chain = `${k}`; } k++; j = j % 3 + 1; await wait(1); }
      camera = { figure: JOE };
    }
  };

  const api = {
    /** Se está en otra sala. */
    enter(id: number, cast: typeof casting) { if (id !== room) { camera = { figure: JOE }; bam = null; } room = id; casting = cast; figures.clear(); draw(); },
    step, walkPerson, gesture, during, wait,
    speaker,
    /** Se gira una persona. */
    turn(n: number, facing: NpcFacing) { if (n !== JOE) figure(n).flip = facing === "west"; else { const f = figures.get(JOE); if (f) { f.flip = facing === "west"; f.chain = joeStands(); f.bank = joeBank(); } } draw(); },
    /** Coloca a alguien (o lo quita) sin que ande. */
    stand(n: number, at: number[] | null) { const f = figure(n); if (at) [f.x, f.y] = at as [number, number]; f.shown = at !== null; if (n === JOE && at) f.scale = joeScale(f); draw(); },
    async grab(how: "down" | "up" | "mid") { const f = figure(JOE); f.bank = joeBank(); for (const n of GRAB[how][SIDE[joe.facing()].dir]!) { f.chain = `${n}`; await wait(1); } f.chain = joeStands(); draw(); },
    /** Dónde tiene alguien la cabeza, y su altura de pies. */
    headOf(n: number): [number, number] { if (n === JOE && figures.get(JOE)?.shown === false) return [95, 40]; const f = figure(n), size = f.chain ? FRAMES[frameKey(room, f.bank, f.chain)] : undefined; return [f.x, f.y - ((size?.[3] ?? 40) * f.scale) / 100]; },
    /** Joe vuelve a ser el jugador del motor, donde lo haya dejado la escena. */
    async releaseJoe() {
      const f = figures.get(JOE);
      if (!f) return;
      figures.delete(JOE);
      if (f.shown) await joe.place(Math.round(f.x), Math.round(f.y));
      draw();
    },
    /** Todos vuelven a lo suyo. */
    dismiss() { figures.clear(); camera = { figure: JOE }; draw(); },
    special, setBam,
    /** La escena lleva la cámara: se ve la pantalla de 320 columnas que mostraba el original, y `exact`, sin suavizarla. */
    framing: () => ("scroll" in camera ? { exact: camera.exact === true } : null),
    /** La columna que debe quedar en el centro de la vista. */
    camera() {
      if ("scroll" in camera) return camera.scroll + VIEW[0] / 2;
      const f = figures.get(camera.figure);
      return f ? (f.shown ? f.x : 0) : camera.figure === JOE ? joe.at().x : 0;
    },
    /** Un objeto deja de estar en manos de la escena: vuelve a verse como diga la partida. */
    drop(n: number) { if (figures.delete(n)) draw(); },
    joeAt: () => { const f = figures.get(JOE); return f?.shown ? { x: Math.round(f.x), y: Math.round(f.y) } : null; },
    /** Los dibujos de una escena en esta sala. */
    preload(scene: string, upTo: { room?: number }[]) {
      const scripted = ACTS[scene], urls = new Set<string>(); let where = room;
      scripted?.steps.forEach((s, i) => { where = upTo[i]?.room || where; for (const [, n, , b] of s.frames ?? []) { const key = frameKey(where, b === ROOM_BANK ? `${roomOf(where)!.name}.BBK` : b === JOE_BANK_SLOT ? joeBank() : scripted.banks[b - 1] ?? "", `${Math.abs(n)}`); if (n && FRAMES[key]) for (const url of urlsOf(key)) urls.add(url); } });
      return ui.preload([...urls]);
    },
  };
  return api;
}
