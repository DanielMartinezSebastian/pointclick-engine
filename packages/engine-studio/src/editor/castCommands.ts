// The orders for who has volume: bringing them, saying what each movement is for, putting them in a room, and playing with them.
import { act, getGameRuntime, getPartyState, type GameVec3, type SceneModel } from "@pointclick-engine/engine-core";
import { done, failed, type Result } from "../result";
import { kitOf, type AdventureDesk } from "./adventureCommands";
import type { Args, Command } from "./command";
import { castOf, gestureName, ledBy, madeCharacter, personFrom, placed, usesOf, withFile } from "./cast";
import { namesOf, pathOf, readAt, type ContentTree } from "./content";
import { stopScripts } from "./live";
import type { Change } from "./room";
import { touchesOf } from "./touches";

const isPoint = (value: unknown, length: number): value is number[] => Array.isArray(value) && value.length === length && value.every((n) => typeof n === "number" && Number.isFinite(n));

export function castCommands(desk: AdventureDesk): Command[] {
  const { t, stage, view, setView, sceneId, locale } = desk, tree = () => stage.content(), noGame = desk.written ? undefined : t("No hay ninguna partida en marcha."), none = () => failed("no-game", "There is no game under way.", "Begin it first.");
  const write = (changes: Result<Change[]>): Result => { if (!changes.ok) return changes; const put = changes.value.length ? stage.editAll(changes.value) : done(undefined); return put.ok ? done(undefined) : put; }, show = (who: string) => { setView({ who }); desk.showPanel("people", true); };
  const order = (id: string, args: string, run: Command["run"]): Command => ({ id, menu: "room", section: "orders", label: id, args, silent: true, run });
  /** The one that is told, or the one that is seen in their window. */
  const onOne = (what: (tree: ContentTree, id: string, args: Args) => Result<unknown> | Promise<Result<unknown>>) => (args: Args) => { const now = tree(); if (!now) return none(); const all = castOf(now), id = String(args.id ?? view.who ?? all[0]?.id ?? ""); return all.some((one) => one.id === id) ? what(now, id, args) : failed("no-such-character", id ? `There is no character "${id}" written in the game.` : "The game has no characters of its own yet.", all.length ? `There are: ${all.map((one) => one.id).join(", ")}.` : "Bring one first: `characters.new`."); };
  const model = view.thing && /\/models\//.test(view.thing) ? (readAt(tree() ?? {}, view.thing) as SceneModel | undefined) : undefined;

  return [
    { id: "characters.new", menu: "room", section: "Más", label: t("Traer un personaje 3D"), why: noGame, args: "{ url?, name?, id?, lead?: true, room?: where they are put } → { id, path, clips }: their model and their movements, in one file or in several with the same skeleton", run: async ({ url, name, id, lead, room }) => {
      if (!tree()) return none(); const brought = await desk.bringCharacter?.(typeof url === "string" ? url : undefined); if (!brought) return done(null); if (!brought.ok) return brought;
      const made = madeCharacter(tree()!, brought.value, { ...(typeof id === "string" ? { id } : {}), ...(typeof name === "string" ? { name } : {}) }); if (!made.ok) return made; const own = made.value.id;
      const put = await stage.batch(async () => { const first = write(done(made.value.changes)); if (!first.ok) return first; if (lead === true) { const led = write(ledBy(tree()!, own)); if (!led.ok) return led; } if (typeof room === "string") { const there = tree()!.scenes[room] ? placed(tree()!, room, own, kitOf(tree()!, room), {}, locale) : failed("no-such-room", `There is no room "${room}".`); return there.ok ? write(done(there.value.changes)) : there; } return first; });
      if (!put.ok) return put; show(own); return done({ id: own, path: made.value.path, clips: brought.value.clips });
    } },
    { id: "models.person", menu: "room", section: "Lo elegido", label: t("Que sea un personaje"), why: noGame ?? (model?.src ? undefined : t("Elige antes un modelo.")), args: "{ id? } → { path }: a model of a room is somebody from now on, in the same place, and what happened when it was touched happens with them", run: async ({ id }) => {
      const now = tree(); if (!now) return none(); const asked = String(id ?? view.thing ?? ""), path = asked.includes("/") ? asked : pathOf("scenes", sceneId, "models", asked), [, room = ""] = namesOf(path), one = readAt(now, path) as SceneModel | undefined; if (!one?.src) return failed("no-model", "That is not a model that was brought.", "`space.list` tells what there is.");
      const brought = await desk.bringCharacter?.(one.src); if (!brought) return done(null); if (!brought.ok) return brought; const made = personFrom(tree()!, room, one, brought.value, kitOf(tree()!, room), locale); if (!made.ok) return made;
      const put = await stage.batch(async () => { const first = write(done(made.value.changes)); if (!first.ok) return first; for (const touch of touchesOf(now, room, one.id)) { const part = stage.drop(pathOf("scenes", room, "hotspots", touch.id)); if (!part.ok) return part; } const gone = stage.drop(path); return gone.ok ? done(undefined) : gone; }); if (!put.ok) return put;
      setView({ thing: made.value.path }); show(String((readAt(tree()!, made.value.path) as { characterId: string }).characterId)); return done({ path: made.value.path });
    } },

    order("characters.list", "() → who is written in the game with a 3D model: their clips, who is played and the rooms where they are", () => { const now = tree(); return now ? done(castOf(now).map((one) => ({ ...one, lead: Boolean(one.lead), rooms: usesOf(now, one.id) }))) : none(); }),
    order("characters.open", "{ id? }: shows them in their window", onOne((_, id) => { show(id); return done(undefined); })),
    order("characters.more", "{ id?, url? } → { clips }: more movements, from files with the same skeleton", onOne(async (now, id, { url }) => {
      const brought = await desk.bringCharacter?.(typeof url === "string" ? url : undefined, castOf(now).find((one) => one.id === id)!.src); if (!brought) return done(null); if (!brought.ok) return brought; const put = write(withFile(tree()!, id, brought.value)); return put.ok ? done({ clips: brought.value.clips }) : put;
    })),
    order("characters.clip", "{ id?, moment: idle, walk or talk, clip: its name | null }: which of its clips is seen then", onOne((now, id, { moment, clip }) => {
      if (!["idle", "walk", "talk"].includes(String(moment)) || (clip !== null && typeof clip !== "string")) return failed("bad-value", "It needs `moment` (idle, walk or talk) and `clip`."); const { [String(moment) as "idle"]: _, ...rest } = castOf(now).find((one) => one.id === id)!.clips ?? {}; return write(done([[pathOf("characters", id, "clips"), { ...rest, ...(clip ? { [String(moment)]: clip } : {}) }]]));
    })),
    order("characters.gesture", "{ id?, clip, seconds, name? | name, remove: true } → { name }: something that the scripts can ask for (`animate`)", onOne((now, id, { clip, seconds, name, remove }) => {
      const had = castOf(now).find((one) => one.id === id)!.actions ?? {}, path = pathOf("characters", id, "actions"); if (remove === true) { const { [String(name)]: gone, ...rest } = had; return gone ? write(done([[path, rest]])) : failed("no-such-gesture", `"${id}" has no "${String(name)}".`, `It has: ${Object.keys(had).join(", ")}.`); }
      if (typeof clip !== "string" || typeof seconds !== "number" || !(seconds > 0)) return failed("bad-value", "It needs `clip` and how many `seconds` it lasts."); const called = typeof name === "string" && name ? name : gestureName(clip, Object.keys(had)), put = write(done([[path, { ...had, [called]: { clip, seconds } }]])); return put.ok ? done({ name: called }) : put;
    })),
    order("characters.lead", "{ id?, on?: false }: who is played from the beginning", onOne((now, id, { on }) => (getPartyState().active !== null ? failed("has-players", "This game says who is played on its own (`players`).", "Somebody with the same name as one of them is seen instead of them.") : write(ledBy(now, id, on !== false))))),
    order("characters.place", "{ id?, room?, place?: [x, y, z] on its floor | at?: [x, y] in its pixels, name? } → { id, path }: in a room, to be talked to", onOne((now, id, { room = sceneId, place, at, name }) => {
      if (!now.scenes[String(room)]) return failed("no-such-room", `There is no room "${String(room)}".`); const made = placed(now, String(room), id, kitOf(now, String(room)), { ...(isPoint(place, 3) ? { place: place as unknown as GameVec3 } : {}), ...(isPoint(at, 2) ? { at: at as [number, number] } : {}), ...(typeof name === "string" ? { name } : {}) }, locale); if (!made.ok) return made;
      const put = write(done(made.value.changes)); if (!put.ok) return put; if (room === sceneId) { setView({ thing: made.value.path, room: true }); desk.showPanel("room", true); } return done({ id: made.value.id, path: made.value.path });
    })),
    order("characters.play", "{ id?, name }: does one of its gestures, in the room that is seen", onOne((now, id, { name }) => {
      const one = castOf(now).find((each) => each.id === id)!, runtime = getGameRuntime(); if (!runtime) return none(); if (!one.actions?.[String(name)]) return failed("no-such-gesture", `"${id}" has no "${String(name)}".`, `It has: ${Object.keys(one.actions ?? {}).join(", ")}.`);
      const there = (now.scenes[sceneId]?.npcs as { id: string; characterId: string }[] | undefined)?.find(({ characterId }) => characterId === id), who = (getPartyState().active ?? (one.lead ? id : null)) === id ? "player" : there?.id; if (!who) return failed("not-here", `"${id}" is not in this room, and is not who is played.`, "`characters.place` puts them in it."); stopScripts(); runtime.runScript([act.animate(who, String(name), { wait: true })], { interrupt: true }); return done({ who });
    })),
    order("characters.remove", "{ id }: out of the game. Not if somebody of a room wears it", onOne((now, id) => { const rooms = usesOf(now, id); if (rooms.length) return failed("in-use", `"${id}" is in: ${rooms.join(", ")}.`, "Take them out of there first, or give them another look."); const gone = stage.drop(pathOf("characters", id)); if (gone.ok) setView({ who: null }); return gone; })),
  ];
}
