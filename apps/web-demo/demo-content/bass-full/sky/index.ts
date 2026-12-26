// Bloques generados desde los guiones originales y su conexión con la parte montada a mano (pantallas 0 a 4).
import { act, branch, cond, getWorldState, otherwise, type Action, type Branch, type GameRuntime } from "@pointclick-engine/engine-core";
import { BASS_ITEM_LOOK, BASS_ITEM_USE } from "../../bass-ref";
import { S1 } from "../../bass-opening";
import { JOEY_UP, S3 } from "../ids";
import belle from "./belle.json";
import industry from "./industry.json";
import linc from "./linc.json";
import { loadSky, type SkyBlock } from "./load";
import park from "./park.json";
import { installSky } from "./runtime";
import under from "./under.json";

/** `joey_section`: el nivel en el que está Joey (2, industrial; 3, Belle Vue). */
const joeyIn = (section: number) => cond.all(cond.flag("v.joey_section", { equals: section }), cond.not(cond.flag("k.joey")));
const load = (data: unknown, options?: Parameters<typeof loadSky>[1]) => loadSky(data as SkyBlock, options);
export const INDUSTRY = load(industry, { joeyWhen: joeyIn(2) });
const BELLE = load(belle, { joeyWhen: joeyIn(3) });
const LINC = load(linc);
export const SKIES = [INDUSTRY, BELLE, load(park), load(under), LINC];
/** Objetos del inventario que dan estos bloques: id y texto de su nombre. */
export const SKY_ITEMS = Object.assign({}, ...SKIES.map((sky) => sky.block.items)) as Record<string, number>;
export const SKY_SCENES = SKIES.flatMap((sky) => sky.scenes);
export const SKY_DIALOGUES = SKIES.flatMap((sky) => sky.dialogues);
export const SKY_CHARACTERS = Object.assign({}, ...SKIES.map((sky) => sky.characters)) as (typeof INDUSTRY)["characters"];
/** Por aspecto y por sala. */
export const SKY_PLAYER_SETS = Object.fromEntries(["0", "1", "2", "3"].map((set) => [set, Object.assign({}, ...SKIES.map((sky) => sky.playerCharacters[set]))])) as (typeof INDUSTRY)["playerCharacters"];
export const SKY_COLORS = Object.fromEntries(SKIES.flatMap(({ block }) => Object.entries(block.colors)).flatMap(([id, color]) => (color ? [[id, color], [`voice:${id}`, color]] : [])));
/** Textos de todos los bloques, una vez cada uno. */
export const skyRules = (taken: ReadonlySet<string>) => [...new Map(SKIES.flatMap((sky) => sky.rules).filter((rule) => !taken.has(rule.key)).map((rule) => [rule.key, rule])).values()];
/** Guion 40: Foster sale del horno por la escalera; Joey lo sigue volando. `seen_lock` lo pone la cerradura del horno (guion 4210): sin él, la escalera cree que la partida empezó aquí. */
export const CLIMB_UP: Action[] = [
  act.branch(branch(cond.not(cond.flag("v.joey_section")), act.setFlag("v.joey_section", 1))), act.setFlag(JOEY_UP), act.setFlag("v.seen_lock", 42), ...INDUSTRY.script("upstairs", S3),
];
/** Guion 51: con el garfio, Foster se columpia desde la cornisa hasta el cuartel de Seguridad. */
export const SWING: Action[] = INDUSTRY.script("swing", S1);
/** Sprites de la sala de la cornisa que añade la ampliación (la cinemática del salto). */
export const LEDGE_SPRITES = INDUSTRY.extraSprites("1");
/** Al mirar un objeto del inventario (guion 14, fnLookAt). */
const LOOKS: Record<string, number> = { bar: 147, sandwich: 487, spanner: 488, "joey-board": 489, card: 490, shades: 491, putty: 492, bulb: 493, skey: 494, wd40: 495, secateurs: 496, plaster: 497, brick: 498, "anita-card": 499, anchor: 500, magazine: 501, tape: 502, tongs: 503, glass: 504, ticket: 505, cable: 506, grapple: 507, "dog-food": 508, "club-card": 509 };
Object.assign(BASS_ITEM_LOOK, Object.fromEntries(Object.entries(LOOKS).map(([id, text]) => [id, `t.${text}`])));
/** Dentro de LINC los objetos son programas: juntarlos los usa entre sí (guiones 24579 a 24584). */
const PROGRAMS = LINC.block.programs;
const program = (id: number) => PROGRAMS[id]!;
const [INFO, DISCONNECT, JOIN, COMPRESSED, DECRYPT] = [24581, 24582, 24584, 24629, 24631].map(program) as [string, string, string, string, string];
/** Descifrar un documento lo cambia por su versión legible en la tarjeta que lo lleva. */
const decrypt = (sets: string[], from: number, to: number): Action[] => sets.map((name) => act.branch(branch(cond.flag(`v.${name}`, { equals: from }), act.setFlag(`v.${name}`, to))));
export const LINC_ITEMS: Record<string, { combine?: Record<string, Branch[]>; use?: Branch[] }> = {
  [DISCONNECT]: { use: [otherwise(act.call("sky.sub", { id: "foster", script: "24591:foster" }))] },
  [JOIN]: { combine: { [COMPRESSED]: [otherwise(act.setFlag("v.k5", 24626), act.setFlag("v.k6", 24627), act.setFlag("v.k8", 0))] } },
  [DECRYPT]: { combine: {
    [program(24630)]: [otherwise(...decrypt(["k3", "a3", "g3"], 24630, 24828))],
    [program(24732)]: [otherwise(...decrypt(["k7", "a7", "g7"], 24732, 24829))],
    [program(24643)]: [otherwise(...decrypt(["k11", "a11", "g11"], 24643, 24830))],
  } },
  [INFO]: { combine: Object.fromEntries(Object.entries(PROGRAMS).filter(([id]) => LINC.block.windows[id]).map(([id, item]) => [item, [otherwise(act.call("sky.window", { subject: Number(id) }))]])) },
};
BASS_ITEM_USE.add(DISCONNECT);
export const installSkies = (runtime: GameRuntime) => installSky(runtime, SKIES, { joeyWhen: () => [2, 3].includes(Number(getWorldState().flags["v.joey_section"])) && !getWorldState().flags["k.joey"] });
