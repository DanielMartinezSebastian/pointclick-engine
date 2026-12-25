// JOEY_RECYCLE (4267), módulo 1, PC 16658–17641. Los textos vienen del CD local.
import { act, branch, cond, dialogue, otherwise, DEFAULT_SCENE_CAMERA, sceneAuthoring, type Action, type DialogueChoice, type FollowParkZone, type GameSceneGround, type GameSceneNpc } from "@pointclick-engine/engine-core";
import { BAR } from "../bass-opening";
import { BULB, CARD, JOEY_MISSION, LOADER_ALIVE, PUTTY, SANDWICH, SHADES, SPANNER } from "./ids";
import { REPAIR_LOADER } from "./machine";
import { JOEY_CANVAS_HEIGHT } from "./machineVisuals";

const line = (speaker: "player" | "joey", id: number) => act.say(`t.${id}`, speaker);
const lines = (...list: ["player" | "joey", number][]): Action[] => list.map(([speaker, id]) => line(speaker, id));
const ask = (id: number, options: Omit<DialogueChoice, "text"> = {}) =>
  dialogue.choice(`t.${id}`, { next: "root", ...options, do: [line("player", id), ...(options.do ?? [])] });
const mood = (value: number) => act.setFlag("joey.mood", value);

export const JOEY_WELCOME = dialogue.define("bass.joey-welcome", "welcome", dialogue.node("welcome", {
  do: [
    ...lines(["player", 4345], ["joey", 4346], ["player", 4344], ["joey", 4438], ["player", 4347],
      ["player", 4165], ["player", 4166], ["player", 4167], ["joey", 4335], ["joey", 4336], ["player", 4338], ["player", 4350]),
    mood(3), act.setFlag("joey.greeted"),
  ],
}));

// Pregunta 4375 (knows_transporter 1 y 2): Joey solo puede arrancarlo si Hobbins ya ha dicho qué le pasa (jobs_loc2 = 5).
const diagnose = act.branch(
  branch(cond.flag("loader.diagnosed"), ...lines(["player", 4577], ["joey", 4578]), act.setFlag(JOEY_MISSION, "repair")),
  branch(cond.flag("loader.asked"), line("player", 4580)),
);
const ASK_REPAIR = [act.branch(
  branch(cond.all(cond.flag("loader.asked"), cond.flag("joey.mood")), line("joey", 4378)),
  branch(cond.flag("loader.asked"), ...lines(["joey", 4376], ["joey", 4579]), diagnose),
  branch(cond.flag("joey.mood"), ...lines(["joey", 4413], ["joey", 4414])),
  otherwise(...lines(["joey", 4575], ["joey", 4414]), diagnose),
), act.setFlag("loader.asked")];

export const JOEY_TALK = dialogue.define("bass.joey-recycle", "root",
  dialogue.node("root", { choices: [
    ask(4357, { when: cond.all(cond.not(cond.flag("joey.positionAsked")), cond.not(cond.flag("joey.mood"))), do: [
      ...lines(["joey", 4358], ["joey", 4359], ["player", 4360], ["joey", 4361]), act.setFlag("joey.positionAsked"),
    ] }),
    ask(4363, { when: cond.all(cond.flag("joey.positionAsked"), cond.not(cond.flag("joey.factoryAsked")), cond.not(cond.flag("joey.mood"))), do: [
      ...lines(["joey", 4364], ["player", 4365], ["joey", 4366], ["player", 4367]), act.setFlag("joey.factoryAsked"),
    ] }),
    ask(4375, { when: cond.all(cond.inScene("bass-s2"), cond.flag("loader.seen"), cond.not(cond.flag(LOADER_ALIVE))), do: ASK_REPAIR, next: undefined }),
    ask(4354, { when: cond.all(cond.inScene("bass-s2"), cond.not(cond.flag("joey.humansAsked"))), do: [
      ...lines(["joey", 4355], ["joey", 4356]), act.setFlag("joey.humansAsked"),
    ] }),
    ask(4557, { when: cond.flag("joey.mood", { equals: 3 }), do: [...lines(["joey", 4373], ["joey", 4558]), mood(2)] }),
    ask(4368, { when: cond.flag("joey.mood", { equals: 2 }), do: [...lines(["joey", 4369]), mood(1)] }),
    ask(4370, { when: cond.flag("joey.mood", { equals: 1 }), do: [
      ...lines(["joey", 4371], ["player", 4483], ["player", 4484], ["player", 4485], ["player", 4486]), mood(0),
    ] }),
    ask(4348, { when: cond.not(cond.flag("joey.toolsAsked")), do: [
      ...lines(["joey", 4349], ["joey", 4352], ["joey", 4353]), act.setFlag("joey.toolsAsked"),
    ] }),
    ask(4464, { when: cond.all(cond.flag("joey.toolsAsked"), cond.not(cond.flag("joey.homeAsked"))),
      do: lines(["joey", 4244]), next: "home" }),
    ask(4555, { next: undefined }),
    ask(4357, { when: cond.all(cond.not(cond.flag("joey.positionAsked")), cond.flag("joey.mood")),
      do: [...lines(["joey", 4553]), act.setFlag("joey.positionAsked")] }),
    ask(4363, { when: cond.all(cond.flag("joey.positionAsked"), cond.not(cond.flag("joey.factoryAsked")), cond.flag("joey.mood")),
      do: [...lines(["joey", 4554]), act.setFlag("joey.factoryAsked")] }),
  ] }),
  dialogue.node("home", { choices: [
    ask(4462, { do: [...lines(["joey", 4461], ["joey", 4460]), act.setFlag("joey.homeAsked")] }),
    ask(4463, { do: [...lines(["joey", 4466], ["joey", 4467]), act.setFlag("joey.homeAsked")] }),
  ] }),
);

/** Análisis por objeto (JOEY_RECYCLE con algo en la mano): empieza siempre por «Dame un ANÁLISIS, Joey...». */
export const JOEY_ANALYSIS: Record<string, Action[]> = {
  [BAR]: lines(["player", 219], ["joey", 197], ["player", 123], ["joey", 218], ["joey", 206]),
  [SPANNER]: lines(["player", 219], ["joey", 126], ["joey", 480]),
  [SANDWICH]: lines(["player", 219], ["joey", 216], ["joey", 217], ["player", 527]),
  [CARD]: lines(["player", 219], ["joey", 214]),
  [SHADES]: lines(["player", 219], ["joey", 213], ["player", 212], ["joey", 211]),
  [PUTTY]: lines(["player", 219], ["player", 168], ["joey", 169]),
  [BULB]: lines(["player", 219], ["joey", 170], ["joey", 171]),
};

const kit = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] } });
// Caja de ratón del compact de Joey: 20 px de ancho, de 24 px sobre los pies a 1 px por debajo ([182,152,202,177] con los
// pies en 176). No la altura del sprite: con ella, Joey tapa los objetos pequeños del armario abierto del taller.
const JOEY_PX_X = kit.standAt(1, 0)[0] - kit.standAt(0, 0)[0];
const JOEY_CLICK_BOX = {
  halfSize: [10 * 5 * JOEY_PX_X, kit.spriteHeight(25 * 6) / 2, 0.05] as [number, number, number],
  offset: [0, kit.spriteHeight(25 * 6) / 2 - kit.spriteHeight(6) - 0.95, 0] as [number, number, number],
};
// Lógica 44: cada 10 ciclos, si Foster se movió (o una vez de cada cuatro), un sitio al azar a ±32 px en x y
// ±16 px en y de él que esté en la lista de la sala (joey_list_s2/s4, coordenadas de juego menos 128); al
// llegar, fnFaceId lo gira hacia Foster. La profundidad no es lineal: el margen en z se toma en la fila 136.
const px = (x: number, y: number) => kit.standAt(x * 5, y * 6);
const zone = ([x0, y0, x1, y1]: [number, number, number, number], allow: boolean): FollowParkZone => {
  const [a, b] = [px(x0, y0), px(x1, y1)];
  return { rect: [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])], allow };
};
export const JOEY_PARK_ZONES = {
  s2: [zone([40, 104, 240, 160], true), zone([64, 120, 208, 144], false), zone([88, 104, 184, 120], false)],
  s4: [zone([96, 104, 192, 168], true), zone([96, 128, 176, 144], false)],
  s3: [zone([168, 120, 232, 193], true)],
  walkway: [zone([48, 144, 256, 159], true)],
  s18: [zone([28, 152, 232, 176], true)],
  street: [zone([32, 112, 288, 184], true)],
  s15: [zone([96, 104, 256, 152], true)],
};
const JOEY_SPREAD: [number, number] = [px(32, 136)[0] - px(0, 136)[0], px(0, 152)[2] - px(0, 136)[2]];
export const companionJoey = (ground: GameSceneGround, zones: FollowParkZone[]): GameSceneNpc => {
  const talk = [branch(cond.not(cond.flag("joey.greeted")), act.startDialogue(JOEY_WELCOME.id)), otherwise(act.startDialogue(JOEY_TALK.id),
    act.branch(branch(cond.flag(JOEY_MISSION, { equals: "repair" }), ...REPAIR_LOADER)))];
  return {
    id: "joey", name: "bass.joey", characterId: "joey", position: kit.standAt(192 * 5, 176 * 6),
    height: kit.spriteHeight(JOEY_CANVAS_HEIGHT * 6), facing: "west", visibleWhen: cond.flag("joey.back"),
    navigationGround: ground, navigationPadding: 0, follow: { speed: 4.5, park: { spread: JOEY_SPREAD, zones } },
    clickBox: JOEY_CLICK_BOX,
    hasCollision: false, castShadow: false, receivesLight: false,
    verbs: { look: talk, use: talk, talk },
    useItem: Object.fromEntries(Object.entries(JOEY_ANALYSIS).map(([id, script]) => [id, [otherwise(...script)]])),
    useItemDefault: [otherwise(act.animate("player", "shrug", { wait: true }))],
  };
};
