// JOEY_RECYCLE (4267), módulo 1, PC 16658–17641. Los textos vienen del CD local.
import { act, branch, cond, dialogue, otherwise, DEFAULT_SCENE_CAMERA, sceneAuthoring, type Action, type DialogueChoice, type GameSceneGround, type GameSceneNpc } from "@pointclick-engine/engine-core";
import { BAR } from "../bass-opening";
import { SANDWICH, SPANNER } from "./ids";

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

export const JOEY_TALK = dialogue.define("bass.joey-recycle", "root",
  dialogue.node("root", { choices: [
    ask(4357, { when: cond.all(cond.not(cond.flag("joey.positionAsked")), cond.not(cond.flag("joey.mood"))), do: [
      ...lines(["joey", 4358], ["joey", 4359], ["player", 4360], ["joey", 4361]), act.setFlag("joey.positionAsked"),
    ] }),
    ask(4363, { when: cond.all(cond.flag("joey.positionAsked"), cond.not(cond.flag("joey.factoryAsked")), cond.not(cond.flag("joey.mood"))), do: [
      ...lines(["joey", 4364], ["player", 4365], ["joey", 4366], ["player", 4367]), act.setFlag("joey.factoryAsked"),
    ] }),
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

export const JOEY_BAR_ANALYSIS = lines(["player", 219], ["joey", 197], ["player", 123], ["joey", 218], ["joey", 206]);

const kit = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] } });
// Caja de ratón del compact de Joey: 20 px de ancho, de 24 px sobre los pies a 1 px por debajo ([182,152,202,177] con los
// pies en 176). No la altura del sprite: con ella, Joey tapa los objetos pequeños del armario abierto del taller.
const JOEY_PX_X = kit.standAt(1, 0)[0] - kit.standAt(0, 0)[0];
const JOEY_CLICK_BOX = {
  halfSize: [10 * 5 * JOEY_PX_X, kit.spriteHeight(25 * 6) / 2, 0.05] as [number, number, number],
  offset: [0, kit.spriteHeight(25 * 6) / 2 - kit.spriteHeight(6) - 0.95, 0] as [number, number, number],
};
export const companionJoey = (ground: GameSceneGround): GameSceneNpc => {
  const talk = [branch(cond.not(cond.flag("joey.greeted")), act.startDialogue(JOEY_WELCOME.id)), otherwise(act.startDialogue(JOEY_TALK.id))];
  return {
    id: "joey", name: "bass.joey", characterId: "joey", position: kit.standAt(192 * 5, 176 * 6),
    height: kit.spriteHeight(28 * 6), facing: "west", visibleWhen: cond.flag("joey.back"),
    navigationGround: ground, navigationPadding: 0, follow: { distance: 2.6, speed: 4.5 },
    clickBox: JOEY_CLICK_BOX,
    hasCollision: false, castShadow: false, receivesLight: false,
    verbs: { look: talk, use: talk, talk },
    useItem: {
      [BAR]: [otherwise(...JOEY_BAR_ANALYSIS)],
      [SPANNER]: [otherwise(...lines(["player", 219], ["joey", 126], ["joey", 480]))],
      [SANDWICH]: [otherwise(...lines(["player", 219], ["joey", 216], ["joey", 217], ["player", 527]))],
    },
    useItemDefault: [otherwise(act.animate("player", "shrug", { wait: true }))],
  };
};
