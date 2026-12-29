// What the generated scripts ask of the game: routines of each character in its queue, notices between them, sounds and the mouse lock.
import { act, cond, getInventoryState, getSceneState, getWorldState, type GameRuntime, type GameVec3, type NpcFacing, type ScriptRun } from "@pointclick-engine/engine-core";
import { npcMotionKey, useNpcMotionStore } from "@pointclick-engine/engine-core/advanced";
import { OPENING_DEATH } from "../../bass-opening";
import { at } from "../room";
import { sceneId, toActions as convert, type Self, type Sky } from "./load";
import { lincTerminal } from "./terminal";

const CYCLE = 80;
const NEVER = act.waitUntil(cond.any());
interface Lane { base?: ScriptRun; baseKey?: string; sub?: ScriptRun; subKey?: string; running: boolean; /** Number of the current routine and interruption: a notice only wakes up the one that is running. */ turn?: number; subTurn?: number }
/** Before saving, the game emits this notice so that each routine writes down where it is. */
export const SKY_SAVE = "sky.save";
type Saved = { base?: [string, number[]]; sub?: [string, number[]] };

export function installSky(runtime: GameRuntime, skies: Sky[], { joeyWhen }: { joeyWhen?: () => boolean } = {}): () => void {
  const flags = () => getWorldState().flags;
  const set = (name: string, value: string | number | boolean) => { if (flags()[name] !== value) runtime.executeCommand({ type: "state:setFlag", name, value }); };
  const logic = new Map(skies.flatMap(({ block }) => Object.entries(block.scenes).map(([key, s]) => [sceneId(key), s.logic] as const)));
  const joeyScenes = new Set(skies.flatMap(({ scenes }) => scenes.filter((s) => s.npcs?.some((n) => n.id === "joey")).map((s) => s.id)));
  // The block of the current room decides who is only a voice and where their dialogues come from.
  const blockAt = new Map(skies.flatMap(({ block }) => Object.keys(block.scenes).map((key) => [sceneId(key), block] as const)));
  const owner = new Map(skies.flatMap(({ block }) => Object.keys(block.subs).map((key) => [key, block] as const)));
  const selves = new Map<string, Self>();
  for (const { npcScreens } of skies) for (const [id, screens] of Object.entries(npcScreens)) if (id !== "joey") {
    const known = selves.get(id), here = [...screens].map((n) => cond.all(cond.flag(`l.${id}`, { equals: n }), cond.inScene(sceneId(n))));
    selves.set(id, { id, onScreen: cond.any(...(known ? [known.onScreen] : []), ...here) });
  }
  const toActions = (key: string, scene: string) => { const block = blockAt.get(scene); return convert(subs[key], scene, block?.subs[key] ? block : owner.get(key)!, selves.get(key.split(":")[1]!)); };
  const subs = Object.assign({}, ...skies.map(({ block }) => block.subs)) as Record<string, unknown[]>;
  const sounds = Object.assign({}, ...skies.map(({ block }) => block.sfx)) as Sky["block"]["sfx"];
  const files = Object.assign({}, ...skies.map(({ block }) => block.programs)) as Sky["block"]["programs"];
  const windows = Object.assign({}, ...skies.map(({ block }) => block.windows)) as Sky["block"]["windows"];
  const byScene = <T,>(pick: (s: Sky["block"]["scenes"][string]) => T | undefined) => new Map(skies.flatMap(({ block }) => Object.entries(block.scenes).flatMap(([key, s]) => { const value = pick(s); return value === undefined ? [] : [[sceneId(key), value] as const]; })));
  const floorAt = byScene((s) => s.floor), nearAt = byScene((s) => s.near), beside = new Map<string, string>();
  const eyes = Object.assign({}, ...skies.map(({ block }) => block.eyes ?? {})) as Record<string, number[]>;
  const lanes = new Map<string, Lane>();
  let turns = 0, main: number | undefined; // `main`: the main script under way, Foster's
  const here = () => getSceneState().sceneId;
  const lane = (id: string) => { let l = lanes.get(id); if (!l) lanes.set(id, l = { running: false }); return l; };
  // Foster's pocket is bottomless: with the default nine slots, what does not fit is lost (in games already saved too).
  const POCKET = 30;
  const seed = () => { if (getInventoryState().slotCount < POCKET) getInventoryState().setSlotCount(POCKET); for (const { block } of skies) for (const [name, value] of Object.entries(block.seeds)) if (flags()[name] === undefined) set(name, value); if (flags()["foster.set"] === undefined) set("foster.set", 1); };

  // ── Rutinas ──
  let restore = new Map<string, Saved>();
  const remember = () => {
    // What was loaded from the saved game and has not been visited yet is still pending.
    const all: Record<string, Saved> = Object.fromEntries(restore);
    for (const [id, l] of lanes) {
      const base = l.running && l.base?.position(), sub = l.sub?.position();
      if (base || sub) all[id] = { ...(base ? { base: [l.baseKey!, base] } : {}), ...(sub ? { sub: [l.subKey!, sub] } : {}) };
    }
    remembered = JSON.stringify(all); set("sky.routines", remembered);
  };
  let remembered = "";
  const recall = () => { remembered = String(flags()["sky.routines"] || ""); restore = new Map(Object.entries(JSON.parse(remembered || "{}") as Record<string, Saved>)); };
  const start = (id: string) => {
    const l = lane(id), key = (flags()[`b.${id}`] as string | undefined) || logic.get(here())?.find((x) => x.id === id)?.routine;
    if (flags()[`k.${id}`]) return;
    const saved = restore.get(id);
    // Quien no tiene rutina (Joey) puede haberse guardado a mitad de un encargo.
    if (!key || !subs[key]) { if (saved?.sub) { restore.delete(id); interrupt(id, saved.sub[0], saved.sub[1]); } return; }
    restore.delete(id); l.turn = ++turns;
    const run = runtime.runScript(toActions(key, here()), { lane: `sky.${id}`, interrupt: true, ...(saved?.base?.[0] === key ? { from: saved.base[1] } : {}) });
    l.base = run; l.baseKey = key; l.running = true;
    if (saved?.sub) interrupt(id, saved.sub[0], saved.sub[1]);
    void run.done.then(() => { if (l.base === run) l.running = false; });
  };
  const visit = () => {
    const present = new Set(logic.get(here())?.map((x) => x.id));
    for (const [id, l] of lanes) if (!present.has(id)) { l.base?.pause(); l.sub?.pause(); }
    for (const id of present) { const l = lane(id); if (l.sub) l.sub.resume(); else if (l.running) l.base?.resume(); else start(id); }
    if (restore.has("joey")) start("joey"); // it is in no room: it goes with Foster
  };
  const release = () => { void runtime.runScript([act.npcWalkTo("joey", null, { sceneId: here() }), act.npcWalkTo("joey", null)], { lane: "sky.joey.follow" }); };
  /** Interrupts someone with another script; at the end, they go on with what they were doing. */
  const interrupt = (id: string, key: string, from?: number[]) => {
    if (!subs[key]) return;
    if (id === "foster") { void runtime.runScript(toActions(key, here()), { interrupt: true }); return; }
    // A new interruption replaces the one they had written down in the loaded game.
    const saved = restore.get(id); if (saved?.sub) restore.set(id, { ...(saved.base ? { base: saved.base } : {}) });
    const l = lane(id); l.sub?.cancel(); l.base?.pause(); l.subTurn = ++turns;
    const run = runtime.runScript(toActions(key, here()), { lane: `sky.${id}.sub`, interrupt: true, ...(from ? { from } : {}) });
    l.sub = run; l.subKey = key;
    void run.done.then((result) => {
      if (l.sub !== run) return;
      l.sub = undefined; l.subTurn = undefined; if (result !== "finished") return;
      if (id === "joey") release(); else if (l.running && (flags()[`b.${id}`] ?? l.baseKey) === l.baseKey) l.base?.resume(); else start(id);
    });
  };

  // ── Notices (`fnSendSync`): one mailbox per character; in the original they last a cycle, here they expire if nobody picks them up soon ──
  // On looking every cycle (`sky.clear`, wait, `sky.poll`), whatever arrived while they were busy is thrown away.
  const EXPIRES = 1; // turns of the `tick` clock, one per cycle
  // In a scene without control the notice waits for whoever is still on the way: if the phrases are skipped, whoever tells gets ahead.
  const PATIENCE = 250;
  // Whoever was waiting with a script that has been cancelled does not count: they would keep the notice of the one that replaces it.
  const running = (id: string) => (id === "foster" ? main : lanes.get(id)?.subTurn ?? lanes.get(id)?.turn);
  const waiters = new Map<string, Map<() => void, number | undefined>>(), mail = new Map<string, { value: number; until: number; scene: boolean }[]>(), looked = new Map<string, number>();
  const collect = (id: string) => {
    const letters = (mail.get(id) ?? []).filter((l) => now <= l.until), letter = letters.shift(); mail.set(id, letters.filter((l) => l.scene)); looked.set(id, now);
    const value = letter?.value ?? 0; set(`y.${id}`, value);
    return value;
  };
  const sync = (id: string, value: number, repeat = false) => {
    // LINC's terminal tells Foster when it closes; the retina scanner just takes a while to answer.
    if (id === "foster" && lincTerminal.get().open) { lincTerminal.close(); return; }
    if (id === "retina_scan") { void runtime.runScript([act.wait(1500)], { lane: "sky.retina" }).done.then(() => sync("full_screen", 1)); return; }
    const l = lanes.get(id), scene = Boolean(lock) && !repeat && id !== "joey" && id !== "foster" && !held.has(id) && Boolean(l?.sub ?? l?.running);
    mail.set(id, [...(mail.get(id) ?? []).filter((x) => x.scene), { value, until: now + (scene ? PATIENCE : EXPIRES), scene }]);
    if (held.delete(id)) { if (l?.sub) l.sub.resume(); else if (l?.running) l.base?.resume(); }
    const list = waiters.get(id), awake = [...(list ?? [])].filter(([, turn]) => turn === running(id)); if (!awake.length) return;
    collect(id); for (const [wake] of awake) wake();
  };
  const held = new Set<string>();
  const position = (id: string): GameVec3 | undefined => id === "foster" ? getSceneState().playerPosition : useNpcMotionStore.getState().actors[npcMotionKey(here(), id)]?.position ?? getSceneState().npcPositions[id] ?? getSceneState().scene.npcs?.find((n) => n.id === id || n.id === `voice:${id}`)?.position;
  const toward = (from: GameVec3, to: GameVec3): NpcFacing => Math.abs(to[0] - from[0]) >= Math.abs(to[2] - from[2]) / 2 ? (to[0] > from[0] ? "east" : "west") : to[2] > from[2] ? "south" : "north";

  // ── Looped sounds by channel ──
  const channels = new Map<number, ScriptRun>();
  const silence = (channel: number) => { channels.get(channel)?.cancel(); channels.delete(channel); };
  const play = ({ sample, volume, channel, delay = 0 }: { sample: string; volume: number; channel: number; delay?: number }) => {
    const sound = sounds[sample]; if (!sound) return;
    silence(channel);
    const once = () => runtime.executeCommand({ type: "audio:playSfx", soundUrl: `/assets/demos/bass-full/${sound.file}`, volume });
    const scene = here(), again = () => {
      if (here() !== scene) return;
      once(); if (!sound.loop) return;
      const run = runtime.runScript([act.wait(sound.ms)], { lane: `sky.fx.${channel}`, interrupt: true });
      channels.set(channel, run); void run.done.then((result) => { if (result === "finished" && channels.get(channel) === run) again(); });
    };
    if (!delay) again(); else void runtime.runScript([act.wait(delay * CYCLE)], { lane: `sky.fx.${channel}`, interrupt: true }).done.then((r) => { if (r === "finished") again(); });
  };

  let lock: ScriptRun | undefined, stopped = false;
  type Args = { line: number; repeat?: boolean; table: number; on: boolean; id: string; script: string; value: number; flag: string; to: string; from: string; add: number; channel: number; locked: boolean; held: number; pos: number; text: number; button: number; plus?: string; subject: number };
  const handlers: Record<string, (args: Args) => void | Promise<void>> = {
    "sky.window": ({ subject }) => lincTerminal.window(windows[Number(subject)] ?? null),
    "sky.lock": ({ locked }) => { if (locked) lock ??= runtime.runScript([act.lockInput(true), NEVER], { lane: "sky.lock" }); else if (!stopped) { lock?.cancel(); lock = undefined; } },
    // `fnSetStop`: until `fnClearStop` no script gives control back (guided tours).
    "sky.stop": ({ on }) => { stopped = on; },
    // `repeat`: it is sent in a loop until it takes effect; there is no need to save it.
    "sky.sync": ({ id, value, repeat }) => sync(id, value, repeat),
    "sky.await": ({ id }) => new Promise<void>((resolve) => {
      if (collect(id)) { resolve(); return; }
      const list = waiters.get(id) ?? new Map<() => void, number | undefined>(); waiters.set(id, list);
      const wake = () => { list.delete(wake); resolve(); }; list.set(wake, running(id));
    }),
    "sky.clear": ({ id }) => { if (now - (looked.get(id) ?? -9) > 1) mail.set(id, (mail.get(id) ?? []).filter((l) => l.scene)); },
    "sky.linc": async ({ held: card }) => {
      set("v.object_held", card); set("v.enter_digits", 0);
      const music = flags().music; set("music", "off");
      const run = runtime.runScript(toActions("94:full_screen", here()), { lane: "sky.linc", interrupt: true });
      await new Promise<void>((resolve) => lincTerminal.open(resolve, (name, value) => { set(name, value); }));
      run.cancel(); set("music", music ?? "off");
    },
    "sky.credit": ({ text, line }) => lincTerminal.credit(text, line),
    "sky.linc.clear": () => lincTerminal.clear(),
    "sky.linc.line": ({ pos, text, button, plus }) => lincTerminal.line(pos, text + (plus ? Number(flags()[plus] ?? 0) : 0), button),
    "sky.poll": ({ id }) => { collect(id); },
    "sky.sub": ({ id, script }) => interrupt(id, script),
    "sky.base": ({ id, script }) => { if (id === "foster") { interrupt(id, script); return; } set(`b.${id}`, script); restore.delete(id); const l = lane(id); l.sub?.cancel(); l.sub = undefined; l.subTurn = undefined; start(id); },
    // Whoever asks for it changes script: the loose routine if that is what is running, or the interruption it is in.
    "sky.goto": ({ id, script }) => { if (lane(id).sub) interrupt(id, script); else { set(`b.${id}`, script); start(id); } },
    "sky.kill": ({ id }) => { restore.delete(id); const l = lane(id); l.sub?.cancel(); l.base?.cancel(); lanes.delete(id); },
    "sky.hold": ({ id }) => {
      const l = lanes.get(id); (l?.sub ?? l?.base)?.pause(); held.add(id);
      const npc = position(id), foster = position("foster");
      if (npc && foster && id !== "joey") void runtime.runScript([act.npcWalkTo(id, npc, { sceneId: here(), facing: toward(npc, foster) })], { lane: `sky.${id}.face`, interrupt: true });
    },
    "sky.face": ({ id }) => { const npc = position(id), foster = position("foster"); if (npc && foster) void runtime.runScript([act.face(toward(foster, npc))], { lane: "sky.foster.face", interrupt: true }); },
    // Companions move close to whoever they follow if they have moved, to a random point among those allowed.
    "sky.near": async ({ id, to }) => {
      const goal = position(to), ground = nearAt.get(here()), key = goal && `${here()} ${goal[0].toFixed(1)} ${goal[2].toFixed(1)}`;
      if (!goal || !ground || flags()[`l.${id}`] !== Number(here().replace("bass-s", "")) || beside.get(id) === key) return;
      const [px, py] = pixel(goal), x = px + 32 - Math.floor(Math.random() * 64), y = py + 16 - Math.floor(Math.random() * 32);
      if (!ground.reduce((ok, [x0, y0, x1, y1, allow]) => (x >= x0! && x < x1! && y >= y0! && y < y1! ? Boolean(allow) : ok), false)) return;
      beside.set(id, key!);
      await runtime.runScript([act.npcWalkTo(id, at(x, y), { sceneId: here(), wait: true, speed: 4.2 })], { lane: `sky.${id}.near`, interrupt: true }).done;
    },
    "sky.eyeball": ({ table }) => { set("v.result", (eyes[table]?.[((Number(flags()["v.player_x"]) - 168) >> 3) + ((Number(flags()["v.player_y"]) - 256) << 2)] ?? 6) + 5824); },
    "sky.follow": ({ id }) => { if (id === "joey") release(); },
    "sky.copy": ({ to, from, add }) => { const value = flags()[from]; set(to, (typeof value === "number" ? value : value ? 1 : 0) + add); },
    "sky.toggle": ({ flag }) => set(flag, !flags()[flag]),
    "sky.pause": ({ flag }) => runtime.runScript([act.wait(Number(flags()[flag] ?? 0) * CYCLE)], { lane: `sky.pause.${flag}.${Math.random()}` }).done.then(() => undefined),
    "sky.fx": (args) => play(args as unknown as Parameters<typeof play>[0]),
    "sky.stopFx": ({ channel }) => silence(channel),
    // Counters of "there is someone at this spot" (fnArrived / fnLeaving).
    "sky.arrived": ({ id, flag }) => { if (flags()[`w.${id}`]) return; set(`w.${id}`, flag); runtime.executeCommand({ type: "state:setFlag", name: flag, value: Number(flags()[flag] ?? 0) + 1 }); },
    "sky.leaving": ({ id }) => { const flag = flags()[`w.${id}`]; if (typeof flag !== "string" || !flag) return; set(`w.${id}`, false); set(flag, Math.max(0, Number(flags()[flag] ?? 0) - 1)); },
    "sky.death": ({ script }) => runtime.emit({ type: "custom", name: OPENING_DEATH, payload: { reason: `sky.${script}` } }),
  };

  // Foster's position for the scripts that look at it (`player_x`, `player_y`): pixels of the game.
  const x0 = at(0, 150)[0], dx = (at(320, 150)[0] - x0) / 320, rows = Array.from({ length: 193 }, (_, y) => at(0, y)[2]);
  const pixel = ([x, , z]: GameVec3): [number, number] => { let row = 0; while (row < 192 && Math.abs(rows[row + 1]! - z) < Math.abs(rows[row]! - z)) row++; return [Math.round((x - x0) / dx), row]; };
  let cameFrom = 0; // the previous floor: whoever looks through a grille has not moved from there
  const track = () => {
    if (!logic.has(here())) return;
    const [x, y] = pixel(getSceneState().playerPosition);
    set("v.player_screen", Number(here().replace(/[^0-9]/g, ""))); set("v.player_x", x + 128); set("v.player_y", y + 128); if (floorAt.has(here()) && !flags()["v.look_through"] && flags()["f.foster.place"] !== floorAt.get(here())) { cameFrom = Number(flags()["f.foster.place"] ?? 0); set("f.foster.place", floorAt.get(here())!); }
  };
  let ticking = true, now = 0;
  // Loading a game cuts every script, this clock too: it is started again.
  let clock = 0;
  const tick = async () => { const mine = ++clock; while (ticking && mine === clock) { if (await runtime.runScript([act.wait(CYCLE)], { lane: "sky.track" }).done !== "finished") { await new Promise((resolve) => setTimeout(resolve, 0)); continue; } now++; track(); } };

  // Inside LINC (screens 90 to 96) Foster carries other objects: each side keeps its own.
  const swapBags = () => {
    const inside = /^bass-s9[0-6]$/.test(here()), was = Boolean(flags()["bag.linc"]); if (inside === was) return;
    if (inside) { set("bag.outside", JSON.stringify(carried())); set("bag.linc", true); void carry(programs()); }
    else { set("bag.linc", false); void carry(JSON.parse(String(flags()["bag.outside"] || "[]")) as string[]); }
  };
  const carried = () => getInventoryState().slots.flatMap((slot) => (slot ? [slot.id] : []));
  // One change at a time, and always towards the last thing asked for: on leaving LINC the programs are asked for and, right away, what is outside.
  let wantedBag: string[] | null = null, packing = false;
  const carry = async (wanted: string[]) => {
    wantedBag = wanted; if (packing) return; packing = true;
    while (wantedBag) {
      const goal: string[] = wantedBag; wantedBag = null;
      const now = carried(), out = now.filter((id) => !goal.includes(id)), add = goal.filter((id) => !now.includes(id));
      if (out.length || add.length) await runtime.runScript([...out.map((id) => act.removeItem(id)), ...add.map((id) => act.giveItem(id))], { lane: "sky.bag" }).done;
    }
    packing = false;
  };
  /** The programs of the card that was used to get in (`first_icon`: k, Reich's; a, Anita's; g, Gallagher's). */
  const programs = () => {
    const set1 = ({ 2048: "k", 2168: "a", 2288: "g" } as Record<number, string>)[Number(flags()["v.first_icon"])] ?? "k";
    return Array.from({ length: 30 }, (_, i) => flags()[`v.${set1}${i}`]).flatMap((id) => { const p = typeof id === "number" && id ? files[id] : undefined; return p ? [p] : []; });
  };
  const presence = () => set("joey.here", joeyScenes.has(here()) && (joeyWhen?.() ?? true) && !flags()["h.joey"]);
  const reset = () => { for (const l of lanes.values()) { l.sub?.cancel(); l.base?.cancel(); } lanes.clear(); waiters.clear(); mail.clear(); held.clear(); lock?.cancel(); lock = undefined; stopped = false; for (const c of [...channels.keys()]) silence(c); };
  const offs = [
    runtime.on("script:started", (event) => { if (!event.lane) main = event.id; }),
    runtime.on("script:finished", (event) => { if (!event.lane && main === event.id) main = undefined; }),
    ...Object.entries(handlers).map(([name, fn]) => runtime.registerHandler(name, (args) => fn((args ?? {}) as Args))),
    runtime.on("scene:changed", () => { if (getInventoryState().slotCount < POCKET) getInventoryState().setSlotCount(POCKET); swapBags(); if (String(flags()["sky.routines"] || "") !== remembered) { reset(); recall(); } for (const c of [...channels.keys()]) silence(c); track(); presence(); visit(); }),
    // If Foster starts walking after a gesture that left them sitting or on the floor, they are standing again.
    runtime.on("player:walkStarted", () => { if (flags()["h.foster"]) { set("p.foster", false); set("h.foster", false); } }),
    runtime.on("game:loaded", (event) => { if (event.applied) { reset(); void tick(); recall(); seed(); if (!flags()["p.foster"]) set("h.foster", false); presence(); visit(); } }),
    runtime.on("custom", (event) => { if (event.name === SKY_SAVE) remember(); }),
    runtime.on("state:flagChanged", (event) => { if (flags()["bag.linc"] && /^v\.([kag]\d+|first_icon)$/.test(event.name)) void carry(programs()); }),
    // The original asks here for a number of the printed manual (copy protection), and ScummVM takes it as good; in the reactor, it is always denied
    // (Logic::checkProtection).
    runtime.on("state:flagChanged", (event) => { if (event.name === "v.enter_digits" && event.value) void runtime.runScript([act.wait(2 * CYCLE)], { lane: "sky.digits", interrupt: true }).done.then((r) => { if (r === "finished") { set("v.enter_digits", 0); set("v.fs_command", Number(flags()["v.console_type"]) === 5 ? 240 : 337); } }); }),
    // On looking through a grille (`look_through`) a click uses nothing: it tells Foster, who comes back.
    runtime.on("state:flagChanged", (event) => { if (event.name === "v.look_through" && event.value) set("f.foster.place", cameFrom); if (event.name === "v.look_through") lincTerminal.look(event.value ? () => sync("foster", 1) : null); }),
    // A restart can start a routine that was stopped.
    runtime.on("state:flagChanged", (event) => { if (event.name.startsWith("k.") && event.value === false) { const id = event.name.slice(2); if (logic.get(here())?.some((x) => x.id === id) && !lane(id).running) start(id); } }),
    runtime.on("state:flagChanged", (event) => { if (event.name === "h.joey" || event.name === "walkway.joey") presence(); }),
  ];
  recall(); seed(); presence(); visit(); void tick();
  return () => { ticking = false; lincTerminal.look(null); offs.forEach((off) => off()); reset(); };
}
