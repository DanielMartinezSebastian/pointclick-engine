import {
  act,
  branch,
  cond,
  dialogue,
  otherwise,
  sceneAuthoring,
  type GameContent,
  type GameItemConfig,
  type GameRuleConfig,
  type GameSceneConfig,
} from "@pointclick-engine/engine-core";

// "El observatorio apagado": a small original adventure to try the classic loop of the genre locally (looking, using, combining, talking with
// choices, and blocked doors). Everything is data, without callbacks.
//
// Square -> board (hint) -> sack of beans + empty mug -> combine = coffee -> guard -> note -> observatory.

export const OBSERVATORY_START = "plaza";
const ITEMS_ROOT = "/assets/adventure/items";

/** Every place is in pixels of the paintings (1920 x 1080). */
const at = sceneAuthoring();

const item = (id: string, sprite: string, extra: Partial<GameItemConfig> = {}): GameItemConfig => ({
  id,
  name: `obs.item.${id}`,
  spriteUrl: `${ITEMS_ROOT}/${sprite}.png`,
  interactionRules: {},
  defaultRule: { outcome: "return" },
  ...extra,
});

const plaza: GameSceneConfig = {
  id: "plaza",
  label: "obs.scene.plaza",
  background: "/assets/site/village.jpg",
  playerSpawn: at.standAt(1000, 900),
  ground: at.groundWalk([[60, 850], [420, 792], [1000, 768], [1285, 748], [1290, 700], [1500, 700], [1515, 748], [1660, 805], [1880, 880], [1880, 1060], [60, 1060]]),
  walls: [],
  interactions: [],
  onEnter: [branch(cond.not(cond.flag("obs.intro")), act.setFlag("obs.intro"), act.say("obs.intro"))],
  hotspots: [
    {
      id: "board",
      label: "obs.board.label",
      ...at.boxOver(1046, 345, 1262, 610, 780),
      approach: at.standAt(1150, 830),
      verbs: { look: [otherwise(act.say("obs.board.look"), act.setFlag("board.seen"))] },
    },
    {
      id: "sack",
      label: "obs.sack.label",
      ...at.boxOver(650, 630, 840, 780, 790),
      approach: at.standAt(750, 850),
      verbs: {
        look: [otherwise(act.say("obs.sack.look"))],
        use: [
          branch(cond.hasItem("coffee-beans"), act.say("obs.sack.enough")),
          branch(cond.hasItem("coffee"), act.say("obs.sack.enough")),
          otherwise(act.giveItem("coffee-beans"), act.say("obs.sack.take")),
        ],
      },
    },
    {
      id: "stall",
      label: "obs.stall.label",
      ...at.boxOver(60, 330, 370, 680, 800),
      approach: at.standAt(300, 890),
      verbs: {
        look: [otherwise(act.say("obs.stall.look"))],
        use: [
          branch(cond.hasItem("empty-mug"), act.say("obs.stall.enough")),
          branch(cond.hasItem("coffee"), act.say("obs.stall.enough")),
          otherwise(act.giveItem("empty-mug"), act.say("obs.stall.take")),
        ],
      },
    },
  ],
  npcs: [
    { id: "baker", name: "obs.baker.name", characterId: "glitch", position: at.standAt(520, 850), dialogueId: "baker-talk" },
    {
      id: "guard",
      name: "obs.guard.name",
      characterId: "imported",
      position: at.standAt(1400, 850),
      dialogueId: "guard-talk",
      verbs: { look: [otherwise(act.say("obs.guard.look"))] },
      useItem: {
        coffee: [
          otherwise(
            act.say("obs.guard.coffee", "guard"),
            act.removeItem("coffee"),
            act.giveItem("sticky-note"),
            act.setFlag("guard.awake"),
          ),
        ],
      },
      useItemDefault: [otherwise(act.say("obs.guard.nothanks", "guard"))],
    },
  ],
  transitions: [
    {
      id: "to-observatory",
      kind: "collision",
      targetSceneId: "observatory",
      ...at.floorZone(1290, 700, 1500, 752),
      when: cond.flag("guard.awake"),
      blocked: [act.say("obs.gate.blocked")],
    },
  ],
};

const observatory: GameSceneConfig = {
  id: "observatory",
  label: "obs.scene.observatory",
  background: "/assets/site/observatory.jpg",
  playerSpawn: at.standAt(330, 920),
  ground: at.groundWalk([[20, 800], [200, 780], [900, 768], [1540, 768], [1900, 790], [1900, 1060], [20, 1060]]),
  walls: [],
  interactions: [],
  onEnter: [branch(cond.not(cond.flag("obs.inside")), act.setFlag("obs.inside"), act.say("obs.inside"))],
  hotspots: [
    {
      id: "telescope",
      label: "obs.telescope.label",
      ...at.boxOver(1010, 110, 1660, 740, 760),
      approach: at.standAt(1300, 850),
      verbs: {
        look: [
          branch(cond.flag("game.finished"), act.say("obs.telescope.on")),
          otherwise(act.say("obs.telescope.off")),
        ],
      },
    },
    {
      id: "console",
      label: "obs.console.label",
      ...at.boxOver(460, 500, 940, 750, 760),
      approach: at.standAt(720, 840),
      verbs: {
        look: [
          branch(cond.flag("game.finished"), act.say("obs.console.done")),
          otherwise(act.say("obs.console.look")),
        ],
      },
      useItem: {
        "sticky-note": [
          branch(cond.flag("game.finished"), act.say("obs.console.done")),
          otherwise(
            act.say("obs.console.code"),
            act.removeItem("sticky-note"),
            act.setFlag("game.finished"),
            act.say("obs.ending"),
          ),
        ],
      },
      useItemDefault: [otherwise(act.say("obs.console.nothing"))],
    },
  ],
  transitions: [
    {
      id: "to-plaza",
      kind: "collision",
      targetSceneId: "plaza",
      ...at.floorZone(20, 790, 160, 900),
    },
  ],
};

const items: GameItemConfig[] = [
  item("coffee-beans", "coffee-beans", {
    combine: {
      "empty-mug": [
        otherwise(
          act.say("obs.combine.coffee"),
          act.removeItem("coffee-beans"),
          act.removeItem("empty-mug"),
          act.giveItem("coffee"),
        ),
      ],
    },
  }),
  item("empty-mug", "empty-mug"),
  item("coffee", "coffee"),
  item("sticky-note", "sticky-note"),
];

const dialogues = [
  dialogue.define(
    "baker-talk",
    "root",
    dialogue.node("root", {
      speaker: "baker",
      line: "obs.baker.hello",
      choices: [
        dialogue.choice("obs.baker.ask.guard", { when: cond.flag("board.seen"), once: true, do: [act.say("obs.baker.guard", "baker")], next: "root" }),
        dialogue.choice("obs.baker.ask.town", { once: true, do: [act.say("obs.baker.town", "baker")], next: "root" }),
        dialogue.choice("obs.bye"),
      ],
    }),
  ),
  dialogue.define(
    "guard-talk",
    "root",
    dialogue.node("root", {
      speaker: "guard",
      line: "obs.guard.hello",
      choices: [
        dialogue.choice("obs.guard.ask.open", { do: [act.say("obs.guard.open", "guard")], next: "root" }),
        dialogue.choice("obs.guard.ask.why", { when: cond.flag("board.seen"), once: true, do: [act.say("obs.guard.why", "guard")], next: "root" }),
        dialogue.choice("obs.bye"),
      ],
    }),
  ),
];

export const OBSERVATORY_CONTENT: GameContent = {
  scenes: [plaza, observatory],
  items,
  dialogues,
};

const r = (key: string, text: string): GameRuleConfig => ({ key, phrases: [text] });

export const OBSERVATORY_RULES: GameRuleConfig[] = [
  r("obs.scene.plaza", "Plaza de Vallehondo"),
  r("obs.scene.observatory", "Observatorio"),
  r("obs.intro", "Vallehondo, de madrugada. El observatorio lleva una semana apagado y el guardia no deja pasar a nadie."),
  r("obs.inside", "Por dentro huele a polvo y a metal frío. Todo sigue dormido."),
  r("obs.board.label", "Tablón"),
  r("obs.board.look", "Un aviso: «Observatorio cerrado hasta que el guardia se despierte. Abstenerse de preguntar por el código.»"),
  r("obs.sack.label", "Saco de granos"),
  r("obs.sack.look", "Un saco de granos de café sin tostar. Huelen de maravilla."),
  r("obs.sack.take", "Me llevo un puñado de granos. La panadera no mira."),
  r("obs.sack.enough", "Con eso me llega."),
  r("obs.stall.label", "Puesto"),
  r("obs.stall.look", "Un puesto con tazas de barro. Una está vacía y a mano."),
  r("obs.stall.take", "Una taza vacía. Nadie la echará de menos."),
  r("obs.stall.enough", "Ya tengo mi taza."),
  r("obs.item.coffee-beans", "Granos de café"),
  r("obs.item.empty-mug", "Taza vacía"),
  r("obs.item.coffee", "Café"),
  r("obs.item.sticky-note", "Nota amarilla"),
  r("obs.combine.coffee", "Granos molidos, agua caliente del puesto y una taza: café recién hecho."),
  r("obs.baker.name", "Marta"),
  r("obs.baker.hello", "Buenas. ¿Algo del puesto? Hoy no me queda nada que vender, pero mirar es gratis."),
  r("obs.baker.ask.guard", "¿Qué le pasa al guardia?"),
  r("obs.baker.guard", "Lleva días sin dormir, de malas. Un café bien cargado lo arreglaría. Coge lo que necesites del puesto."),
  r("obs.baker.ask.town", "¿Qué tal el pueblo?"),
  r("obs.baker.town", "Tranquilo. Desde que se apagó el observatorio, demasiado."),
  r("obs.bye", "Hasta luego."),
  r("obs.guard.name", "Tomás"),
  r("obs.guard.look", "Un guardia con ojeras hasta las rodillas, apoyado en la verja."),
  r("obs.guard.hello", "Zzz... ¿Eh? Nadie pasa. Es la norma."),
  r("obs.guard.ask.open", "¿Me deja entrar?"),
  r("obs.guard.open", "Ni hablar. Con el sueño que tengo, no distingo a un ladrón de un vecino."),
  r("obs.guard.ask.why", "Marta dice que necesita un café."),
  r("obs.guard.why", "¡Un café! Daría media vida por uno. Y la otra media, por una siesta."),
  r("obs.guard.coffee", "¡Eso es! Ya veo con claridad. Pasa. Y toma esta nota: la apunté para no olvidar el código de la consola."),
  r("obs.guard.nothanks", "Eso no me despierta."),
  r("obs.gate.blocked", "La verja está cerrada y el guardia, dormido de pie. Habrá que despertarlo."),
  r("obs.telescope.label", "Telescopio"),
  r("obs.telescope.off", "El telescopio apunta al cielo, pero sin energía solo se ve negro."),
  r("obs.telescope.on", "Ahora sí: una luna enorme y, al fondo, una lluvia de estrellas. Valía la pena."),
  r("obs.console.label", "Consola"),
  r("obs.console.look", "La consola pide un código. Hay una nota con letra apretada que ayudaría."),
  r("obs.console.code", "Tecleo el código de la nota y la consola despierta con un zumbido cálido."),
  r("obs.console.done", "La consola ya está en marcha."),
  r("obs.console.nothing", "Eso no sirve con la consola."),
  r("obs.ending", "El observatorio vuelve a la vida. Fin de la demo."),
];
