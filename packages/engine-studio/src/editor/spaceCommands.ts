// The orders of the view in three dimensions: how the room is looked at, and where each thing is in the world.
import type { GameScene, GameVec3, SceneCameraView, SceneModel } from "@pointclick-engine/engine-core";
import { done, failed, type Result } from "../result";
import { kitOf, nameOf, type AdventureDesk } from "./adventureCommands";
import type { Args, Command } from "./command";
import { pathOf, readAt, type ContentTree } from "./content";
import { approachedFrom, bodiesOf, carried, grown, hasVolume, reshaped, rotated, type Body } from "./space";
import type { Change } from "./room";
import { boxAround, touchesOf } from "./touches";
import type { Grip, SpaceLayer, SpaceView } from "./view";

/** Who looks at the room from wherever one wants. */
export interface SpaceHands {
  /** Where it is, and where it looks; `null`, the view is not open. */
  eye(): SceneCameraView | null;
  /** Goes until that is seen whole; without it, the whole room. */
  fit(path: string | null): void;
}
export const SPACE_VIEWS: readonly (readonly [SpaceView, string, string])[] = [["free", "Girar libremente", "5"], ["top", "Desde arriba", "7"], ["front", "De frente", "1"], ["side", "De lado", "3"], ["game", "La cámara del juego", "0"]];
export const GRIPS: readonly (readonly [Grip, string, string])[] = [["move", "Mover", "W"], ["turn", "Girar", "E"], ["size", "Cambiar el tamaño", "R"]];
export const SPACE_LAYERS: readonly (readonly [SpaceLayer, string])[] = [["floor", "Suelo y alturas"], ["walls", "Muros y colisiones"], ["things", "Cosas, personajes y salidas"], ["lights", "Luces y partículas"], ["planes", "Lo pintado"], ["models", "Modelos 3D"], ["game", "Lo que verá quien juegue"]];

const isPoint = (value: unknown): value is GameVec3 => Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === "number" && Number.isFinite(n));
const nice = (n: number) => Math.round(n * 100) / 100;

export function spaceCommands(desk: AdventureDesk): Command[] {
  const { t, stage, view, setView, sceneId, locale } = desk, tree = () => stage.content(), noGame = desk.written ? undefined : t("No hay ninguna partida en marcha."), notOpen = view.space ? undefined : t("Abre antes la vista 3D."), none = () => failed("no-game", "There is no game under way.", "Begin it first.");
  const key = (name: string) => (view.space ? { keys: name, near: "room" as const } : {});
  const look = (space: SpaceView | null) => { setView({ space, ...(space ? { room: true } : {}) }); if (space) desk.showPanel("room", true); return done(undefined); };
  const write = (changes: Change[], stroke = ""): Result => { const put = stage.editAll(changes, stroke); return put.ok ? done(undefined) : put; };
  /** One of the things of a room, by its path or by its name; without it, the one that is selected. */
  const onBody = (what: (tree: ContentTree, room: string, body: Body, args: Args) => Result<unknown>) => (args: Args) => {
    const now = tree(); if (!now) return none(); const asked = String(args.id ?? view.thing ?? ""), room = asked.startsWith("scenes/") ? asked.split("/")[1]!.replace(/~1/g, "/").replace(/~0/g, "~") : sceneId; if (!now.scenes[room]) return failed("no-such-room", `There is no room "${room}".`);
    const all = bodiesOf(now, room, kitOf(now, room)), body = all.find(({ path }) => path === asked) ?? all.find(({ id }) => id === asked); return body ? what(now, room, body, args) : failed("no-such-thing", asked ? `There is no "${asked}" in "${room}".` : "Nothing is selected in the room.", "`space.list` tells what there is.");
  };
  const order = (id: string, args: string, run: Command["run"]): Command => ({ id, menu: "room", section: "orders", label: id, args, silent: true, run });
  const scene = tree()?.scenes[sceneId], camera = (scene as Partial<GameScene> | undefined)?.camera;

  return [
    { id: "space.open", menu: "view", section: "Vista 3D", label: t("Vista 3D de la sala"), keys: "Shift+D", on: view.space !== null, why: noGame, args: "{ on? }: the room from any side, with its depth, its floor and what closes the way", run: ({ on }) => look((typeof on === "boolean" ? on : !view.space) ? view.space ?? "free" : null) },
    ...SPACE_VIEWS.map(([id, label, name]): Command => ({ id: `space.view.${id}`, menu: "view", section: "Vista 3D", label: t(label), on: view.space === id, why: noGame, ...key(name), run: () => look(id) })),
    { id: "space.fit", menu: "view", section: "Vista 3D", label: t("Encuadrar lo elegido"), why: notOpen, ...key("F"), args: "{ id? }: until it is seen whole; if nothing is selected, the whole room", run: ({ id }) => { desk.space?.fit(typeof id === "string" ? id : view.thing); return done(undefined); } },
    ...GRIPS.map(([id, label, name]): Command => ({ id: `space.grip.${id}`, menu: "view", section: "Con las flechas", label: t(label), on: view.grip === id, why: notOpen, ...key(name), run: () => { setView({ grip: id }); return done(undefined); } })),
    { id: "space.snap", menu: "view", section: "Con las flechas", label: t("De cuarto en cuarto y de 15 en 15 grados"), on: view.snap, why: notOpen, ...key("X"), args: "{ on? }", run: ({ on }) => { setView({ snap: typeof on === "boolean" ? on : !view.snap }); return done(undefined); } },
    ...SPACE_LAYERS.map(([id, label]): Command => ({ id: `space.show.${id}`, menu: "view", section: "Qué se ve en 3D", label: t(label), on: !view.unseen.includes(id), why: notOpen, args: "{ on? }", run: ({ on }) => { const shown = typeof on === "boolean" ? on : view.unseen.includes(id); setView({ unseen: shown ? view.unseen.filter((one) => one !== id) : [...new Set([...view.unseen, id])] }); return done(undefined); } })),
    { id: "room.camera.here", menu: "room", section: "Cámara", label: t("Poner aquí la cámara del juego"), why: notOpen ?? (view.space === "free" ? undefined : t("Primero, elige «Girar libremente».")), run: () => { const eye = desk.space?.eye(); return eye ? write([[pathOf("scenes", sceneId, "camera"), { ...camera, view: { ...camera?.view, position: eye.position.map(nice) as GameVec3, target: eye.target.map(nice) as GameVec3, fov: nice(eye.fov ?? 42) } }]]) : failed("not-open", "The view in three dimensions is not open.", "`space.view.free` opens it."); } },

    order("room.camera", "{ room?, position?: [x, y, z], target?: [x, y, z], fov?: degrees, follow?: { x?, z?, smoothing? } | null }: the camera in perspective of a room with volume. What is not said stays. `{ off: true }`: the fixed one, for painted rooms", ({ room = sceneId, position, target, fov, follow, off }) => {
      const now = tree(), one = now?.scenes[String(room)] as unknown as GameScene | undefined; if (!now) return none(); if (!one) return failed("no-such-room", `There is no room "${String(room)}".`); const path = pathOf("scenes", String(room), "camera"), { view: had, ...rest } = one.camera ?? {};
      if (off === true) return !had ? done(undefined) : one.background ? write([[path, rest]]) : failed("always-there", "This room has no painted background: without its camera nothing would be seen."); if ((position !== undefined && !isPoint(position)) || (target !== undefined && !isPoint(target)) || (fov !== undefined && typeof fov !== "number")) return failed("bad-value", "`position` and `target` are [x, y, z], and `fov` some degrees.");
      const next = { position: [0, 5, 11] as GameVec3, target: [0, 1, 0] as GameVec3, ...had, ...(position ? { position: position as GameVec3 } : {}), ...(target ? { target: target as GameVec3 } : {}), ...(fov !== undefined ? { fov: fov as number } : {}), ...(follow ? { follow: follow as SceneCameraView["follow"] } : {}) }; if (follow === null) delete next.follow; return write([[path, { ...rest, view: next }]]);
    }),
    order("space.list", "{ room? } → everything there is in a room, in the world: where it is, which way it is turned and what it takes. x goes to the right, y up and z towards whoever looks", ({ room = sceneId }) => {
      const now = tree(); if (!now) return none(); const one = now.scenes[String(room)] as unknown as GameScene | undefined; if (!one) return failed("no-such-room", `There is no room "${String(room)}".`); const kit = kitOf(now, String(room));
      return done({ volume: hasVolume(one), feet: nice(one.ground.y + 0.2), ground: { x: [one.ground.minX, one.ground.maxX], z: [one.ground.minZ, one.ground.maxZ] }, things: bodiesOf(now, String(room), kit).map(({ kind, id, path, at, turn, form, moves, turns, sizes, approach, conditional }) => ({ path, kind, id, name: kind === "target" || kind === "piece" ? id : nameOf(now, { kind, id, path }, locale), at: at.map(nice), ...(turn.some(Boolean) ? { turn: turn.map(nice) } : {}), ...(form.what === "box" ? { half: form.half } : form.what === "outline" ? { points: form.points, heights: form.heights.map(nice), closed: form.closed } : form.what === "model" ? { closes: form.outline } : form.what === "person" ? { height: nice(form.height) } : {}), ...(approach ? { approach: approach.map(nice) } : {}), can: [...(moves.some(Boolean) ? ["move"] : []), ...(turns.some(Boolean) ? ["turn"] : []), ...(sizes.some(Boolean) ? ["size"] : [])], conditional })) });
    }),
    order("space.move", "{ id?, to: [x, y, z] | by: [x, y, z] }: in the world. Who stands goes by the feet, a model by its foot and the rest by the middle", onBody((now, room, body, { to, by }) => (isPoint(to) || isPoint(by) ? write(carried(now, room, body, isPoint(to) ? to : (body.at.map((n, i) => n + (by as GameVec3)[i]!) as GameVec3), kitOf(now, room)), `move ${body.path}`) : failed("bad-value", "`to` and `by` are [x, y, z].")))),
    order("space.turn", "{ id?, to: [x, y, z] }: degrees around each axis. Models turn around the three, things to touch and walls around y, and a light that is a cone from where it points now", onBody((now, _, body, { to }) => (!isPoint(to) ? failed("bad-value", "`to` is [x, y, z], in degrees.") : body.turns.some(Boolean) ? write(rotated(now, body, to), `turn ${body.path}`) : failed("cannot-turn", "That does not turn.")))),
    order("space.size", "{ id?, by: number | [x, y, z] }: as many times as big", onBody((now, _, body, { by }) => { const times = typeof by === "number" ? ([by, by, by] as GameVec3) : by; return !isPoint(times) || times.some((n) => n <= 0) ? failed("bad-value", "`by` is a number, or [x, y, z], greater than 0.") : body.sizes.some(Boolean) ? write(grown(now, body, times), `size ${body.path}`) : failed("no-size", "That has no size of its own."); })),
    order("space.points", "{ id?, points: [[x, z], …] }: the outline of a floor, a hole, an area, or of what a model closes", onBody((now, room, body, { points }) => (!Array.isArray(points) || points.length < 3 || !points.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) ? failed("bad-value", "`points` is a list of at least three places: [[x, z], …].") : body.form.what === "outline" || body.kind === "models" ? write(reshaped(now, room, body, points as [number, number][], kitOf(now, room)), `points ${body.path}`) : failed("no-outline", "That has no corners.")))),
    order("space.approach", "{ id?, at: [x, y, z] }: where one goes before using it", onBody((_, __, body, { at }) => { const changes = isPoint(at) ? approachedFrom(body, at) : []; return !isPoint(at) ? failed("bad-value", "`at` is [x, y, z].") : changes.length ? write(changes, `approach ${body.path}`) : failed("no-approach", "Only what is used or talked to has one."); })),
    { id: "models.touch", menu: "room", section: "Lo elegido", label: t("Que se pueda tocar"), why: noGame ?? (view.thing && /\/models\//.test(view.thing) ? undefined : t("Elige antes un modelo.")), args: "{ id?, name? } → { path }: something to touch as big as a model, in its place, that goes with it from then on. If it already has one, that one", run: onBody((now, room, body, { name }) => {
      if (body.form.what !== "model") return failed("no-model", "That is not a model."); const [had] = touchesOf(now, room, body.id); if (had) { const path = pathOf("scenes", room, "hotspots", had.id); if (room === sceneId) setView({ thing: path, room: true }); return done({ path }); } const ends = [0, 1, 2].map((i) => { const all = (body.form as { corners: readonly GameVec3[] }).corners.map((p) => p[i]!); return [Math.min(...all), Math.max(...all)] as const; }), front = ends[2]![1];
      const made = desk.addThing("hotspots", { room, place: [ends[0]!.reduce((a, b) => a + b) / 2, ends[1]![0], ends[2]!.reduce((a, b) => a + b) / 2], name: typeof name === "string" ? name : body.id }); if (!made.ok) return made; const path = made.value.path, { position, halfSize, rotationY } = boxAround(readAt(now, body.path) as SceneModel), feet = (now.scenes[room] as unknown as GameScene).ground.y + 0.2;
      const put = stage.editAll([[`${path}/model`, body.id], [`${path}/position`, position], [`${path}/halfSize`, halfSize], ...(rotationY ? [[`${path}/rotationY`, rotationY] as const] : []), [`${path}/approach`, [nice((ends[0]![0] + ends[0]![1]) / 2), nice(feet + 0.95), nice(front + 0.7)]]]); return put.ok && readAt(tree(), path) !== undefined ? done({ path }) : put;
    }) },
  ];
}
