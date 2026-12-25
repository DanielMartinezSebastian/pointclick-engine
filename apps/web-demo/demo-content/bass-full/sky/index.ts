// Bloques generados desde los guiones originales y su conexión con la parte montada a mano (pantallas 0 a 4).
import { act, branch, cond, getWorldState, type Action, type GameRuntime } from "@pointclick-engine/engine-core";
import { BASS_ITEM_LOOK } from "../../bass-ref";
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
export const SKIES = [INDUSTRY, BELLE, load(park), load(under), load(linc)];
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
/** Guion 40: Foster sale del horno por la escalera; Joey lo sigue volando. */
export const CLIMB_UP: Action[] = [
  act.branch(branch(cond.not(cond.flag("v.joey_section")), act.setFlag("v.joey_section", 1))), act.setFlag(JOEY_UP), ...INDUSTRY.script("upstairs", S3),
];
/** Guion 51: con el garfio, Foster se columpia desde la cornisa hasta el cuartel de Seguridad. */
export const SWING: Action[] = INDUSTRY.script("swing", S1);
/** Sprites de la sala de la cornisa que añade la ampliación (la cinemática del salto). */
export const LEDGE_SPRITES = INDUSTRY.extraSprites("1");
/** Al mirar un objeto del inventario (guion 14, fnLookAt). */
const LOOKS: Record<string, number> = { bar: 147, sandwich: 487, spanner: 488, "joey-board": 489, card: 490, shades: 491, putty: 492, bulb: 493, skey: 494, wd40: 495, secateurs: 496, plaster: 497, brick: 498, "anita-card": 499, anchor: 500, magazine: 501, tape: 502, tongs: 503, glass: 504, ticket: 505, cable: 506, grapple: 507, "dog-food": 508, "club-card": 509 };
Object.assign(BASS_ITEM_LOOK, Object.fromEntries(Object.entries(LOOKS).map(([id, text]) => [id, `t.${text}`])));
export const installSkies = (runtime: GameRuntime) => installSky(runtime, SKIES, { joeyWhen: () => [2, 3].includes(Number(getWorldState().flags["v.joey_section"])) && !getWorldState().flags["k.joey"] });
