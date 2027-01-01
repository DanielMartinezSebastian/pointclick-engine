// Who has volume: what each clip of a model is for, and how they are written in the game and put in its rooms. Pure.
import type { GameCharacter, GameSceneHotspot, GameSceneNpc, GameVec3, SceneAuthoring, SceneModel } from "@pointclick-engine/engine-core";
import { done, failed, type Result } from "../result";
import { pathOf, readAt, type ContentTree } from "./content";
import { freeId, madeThing, type Made } from "./making";
import type { Change } from "./room";
import { touchesOf } from "./touches";

/** A clip of a model, by its name in the file. */
export interface Clip { name: string; seconds: number }
/** Somebody that has been opened: their file in the game, what it can do, and how it walks. */
export interface Brought { name: string; src: string; clips: Clip[]; pace?: number; turn?: number; /** Next to somebody: whoever is longer than tall is not as tall. */ scale?: number }

/** The same, as it is told: without the name of the skeleton, and in small letters. */
const plain = (name: string) => name.split("|").filter((part) => !/^(armature|layer\d*|baselayer|root)$/i.test(part)).join(" ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
const WORDS = { idle: [/\b(idle|parado|quiet[oa]|reposo)\b/, /\b(stand(ing)?|rest(ing)?|breath\w*|survey|wait(ing)?)\b/], walk: [/\b(walk(ing)?|andar|andando|caminar|caminando)\b/, /\b(walk\w*|stroll\w*|jog\w*|run(ning)?|correr)\b/], talk: [/\b(talk(ing)?|hablar|hablando)\b/, /\b(talk\w*|speak\w*|explain\w*|convers\w*)\b/] } as const;
/** Which clip looks like the one of each moment. The shortest name wins: `Walk` before `Walk_Backwards`. */
export function clipsFor(names: readonly string[]): NonNullable<GameCharacter["clips"]> {
  const out: NonNullable<GameCharacter["clips"]> = {};
  for (const [moment, tries] of Object.entries(WORDS) as [keyof typeof WORDS, readonly RegExp[]][]) for (const words of tries) { const found = names.filter((name) => words.test(plain(name).replace(/_/g, " "))).sort((a, b) => a.length - b.length)[0]; if (found !== undefined) { out[moment] = found; break; } }
  return out;
}
/** What a script calls a clip. */
export const gestureName = (clip: string, taken: Iterable<string>): string => freeId(plain(clip), taken);

const known = (tree: ContentTree) => (tree.characters ?? {}) as unknown as Record<string, GameCharacter>;
export const castOf = (tree: ContentTree | null): GameCharacter[] => (tree ? Object.values(known(tree)) : []);

/** Somebody new, that the game knows by that name from then on. */
export function madeCharacter(tree: ContentTree, { name, src, clips, pace, turn, scale }: Brought, { id: wished, name: called }: { id?: string; name?: string } = {}): Result<Made> {
  const taken = Object.keys(known(tree)), id = wished ?? freeId(called ?? name, taken); if (taken.includes(id)) return failed("id-taken", `There is already a character "${id}".`, "`characters.list` tells them.");
  return done({ id, path: pathOf("characters", id), changes: [[pathOf("characters", id), { id, src, clips: clipsFor(clips.map((clip) => clip.name)), ...(turn ? { turn } : {}), ...(pace ? { pace } : {}), ...(scale ? { scale } : {}), actions: {} }]] });
}
/** With another file, that has more clips: those that were chosen stay, and the moments that had none look for theirs. */
export function withFile(tree: ContentTree, id: string, { src, clips, pace, turn }: Brought): Result<Change[]> {
  const one = known(tree)[id]; if (!one) return nobody(tree, id); const names = clips.map((clip) => clip.name), kept = Object.fromEntries(Object.entries(one.clips ?? {}).filter(([, clip]) => names.includes(clip))), fresh = one.clips?.walk === undefined || !names.includes(one.clips.walk);
  const at = (key: string, value: unknown): Change => [pathOf("characters", id, key), value]; return done([at("src", src), at("clips", { ...clipsFor(names), ...kept }), ...(fresh && pace ? [at("pace", pace)] : []), ...(fresh && turn !== undefined ? [at("turn", turn)] : [])]);
}
/** Who is played: only one. `on: false`, whoever the game had. */
export function ledBy(tree: ContentTree, id: string, on = true): Result<Change[]> {
  if (!known(tree)[id]) return nobody(tree, id); return done(castOf(tree).flatMap((one): Change[] => { const wanted = on && one.id === id; return Boolean(one.lead) === wanted ? [] : [[pathOf("characters", one.id, "lead"), wanted]]; }));
}
/** In a room, as somebody to talk to. */
export function placed(tree: ContentTree, room: string, id: string, kit: SceneAuthoring, wants: { name?: string; place?: GameVec3; at?: readonly [number, number] }, locale: string): Result<Made> {
  if (!known(tree)[id]) return nobody(tree, id); return madeThing(tree, room, "npcs", kit, { name: wants.name ?? id.replace(/-/g, " ").replace(/^./, (first) => first.toUpperCase()), character: id, ...(wants.place ? { place: wants.place } : {}), ...(wants.at ? { at: [...wants.at] } : {}) }, locale);
}
/** What somebody keeps of what was touched of them when they were a thing. */
const KEPT = ["visibleWhen", "approach", "approachFacing", "verbs", "defaultVerb", "withItem", "useItem", "useItemDefault"] as const satisfies readonly (keyof GameSceneHotspot & keyof GameSceneNpc)[];
/** What was a thing of the room is somebody from now on, in the same place and looking the same way. What happened when it was touched happens with them. */
export function personFrom(tree: ContentTree, room: string, model: SceneModel, brought: Brought, kit: SceneAuthoring, locale: string): Result<Made> {
  const made = madeCharacter(tree, brought, { name: model.id }); if (!made.ok) return made; const there = { ...tree, characters: { ...tree.characters, [made.value.id]: made.value.changes[0]![1] as Record<string, unknown> } }, put = placed(there, room, made.value.id, kit, { place: model.position }, locale); if (!put.ok) return put;
  const angle = (((model.rotation?.[1] ?? 0) - (brought.turn ?? 0)) % 360 + 360) % 360, facing = (["south", "east", "north", "west"] as const)[Math.round(angle / 90) % 4]!;
  const [touch] = touchesOf(tree, room, model.id), own = { facing, ...(touch ? { name: touch.label, ...Object.fromEntries(KEPT.flatMap((key) => (touch[key] === undefined ? [] : [[key, touch[key]]]))) } : {}) };
  return done({ ...put.value, changes: [...made.value.changes, ...put.value.changes.filter(([path]) => !touch || !path.startsWith("texts/")).map(([path, value]): Change => (path === put.value.path ? [path, { ...(value as object), ...own }] : path === pathOf("scenes", room, "npcs") ? [path, (value as GameSceneNpc[]).map((one) => (one.id === put.value.id ? { ...one, ...own } : one))] : [path, value]))] });
}
/** Where somebody is used: the rooms, and whether they are played. */
export const usesOf = (tree: ContentTree, id: string): string[] => Object.values(tree.scenes).flatMap((scene) => (((scene.npcs ?? []) as GameSceneNpc[]).some(({ characterId }) => characterId === id) ? [String(scene.id)] : []));
/** What the scripts can ask of whoever is called that in a room, or of who is played. */
export function gesturesOf(tree: ContentTree, who: string): string[] {
  const worn = who === "player" ? castOf(tree).find(({ lead }) => lead)?.id : Object.values(tree.scenes).flatMap((scene) => (scene.npcs ?? []) as GameSceneNpc[]).find((one) => one.id === who)?.characterId; return worn === undefined ? [] : Object.keys(known(tree)[worn]?.actions ?? {});
}
const nobody = (tree: ContentTree, id: string) => failed("no-such-character", `There is no character "${id}" written in the game.`, readAt(tree, "characters") && castOf(tree).length ? `There are: ${castOf(tree).map((one) => one.id).join(", ")}.` : "Bring one first: `characters.new`.");
