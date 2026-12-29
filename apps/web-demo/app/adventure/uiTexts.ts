// Texts of the interface of /adventure (intro, backpack, credits) and of the engine (verbs of the menu). Those of the story live in
// `adventure-content/texts.ts`; here, only what belongs to the route.
import type { LocaleDictionaries } from "@pointclick-engine/engine-core";

type Pair = readonly [es: string, en: string];

const UI: Record<string, Pair> = {
  // Texts of the engine for hotspots: the menu works its labels out on the first render.
  "engine.verb.look": ["Mirar", "Look"],
  "engine.verb.use": ["Usar", "Use"],
  "engine.verb.talk": ["Hablar", "Talk"],
  "engine.hotspot.noAction": ["No sé qué hacer con eso.", "I don't know what to do with that."],

  // Intro
  "adv.title": ["No es un bug, es una feature", "It's not a bug, it's a feature"],
  "adv.intro.1": [
    "David se despierta dentro de la demo de un motor de juegos. La demo está rota. El Programador, una voz agotada que habla desde fuera de la pantalla, necesita que alguien la arregle antes de publicar.",
    "David wakes up inside the demo of a game engine. The demo is broken. The Programmer, an exhausted voice speaking from outside the screen, needs someone to fix it before shipping.",
  ],
  "adv.intro.2": [
    "Haz click para caminar, mira y usa lo que encuentres, y arrastra objetos de la mochila sobre otros para combinarlos.",
    "Click to walk, look at and use what you find, and drag backpack items onto each other to combine them.",
  ],
  "adv.intro.start": ["EMPEZAR", "START"],
  "adv.intro.continue": ["CONTINUAR", "CONTINUE"],
  "adv.intro.aria": ["Introducción", "Introduction"],

  // Mochila
  "adv.inventory": ["Mochila", "Backpack"],
  "adv.inventory.open": ["Abrir mochila", "Open backpack"],
  "adv.inventory.close": ["Cerrar mochila", "Close backpack"],
  "adv.slot.empty": ["Ranura {{n}} vacía", "Slot {{n}} empty"],
  "adv.newGame": ["Nueva partida", "New game"],
  "adv.newGame.confirm": [
    "¿Seguro? Se borrará todo el progreso de la aventura.",
    "Are you sure? All adventure progress will be erased.",
  ],
  "adv.cancel": ["Cancelar", "Cancel"],
  "adv.language": ["Idioma", "Language"],
  "adv.sound": ["Sonido", "Sound"],
  "adv.sound.off": ["Sonido off", "Sound off"],
  "adv.combineFailed": [
    "Eso no se puede combinar con eso.",
    "Those can't be combined.",
  ],

  // Credits
  "adv.credits.title": ["Build correcto", "Build succeeded"],
  "adv.credits.subtitle": [
    "La demo compila. El Programador se ha ido a dormir.",
    "The demo compiles. The Programmer has gone to sleep.",
  ],
  "adv.credits.made": [
    "Una aventura de demostración del Point & Click Engine.",
    "A demo adventure for the Point & Click Engine.",
  ],
  "adv.credits.art": ["Arte", "Art"],
  "adv.credits.art.generated": [
    "Fondos, objetos, HERO_01, el glitch, la interfaz y la pantalla final: generados con OpenAI image_gen a partir de los prompts del repositorio (apps/web-demo/assets-src/generated/).",
    "Backgrounds, items, HERO_01, the glitch, the interface and the ending screen: generated with OpenAI image_gen from the prompts in the repository (apps/web-demo/assets-src/generated/).",
  ],
  "adv.credits.art.david": ["David: el sprite de siempre del motor.", "David: the engine's usual sprite."],
  "adv.credits.art.more": [
    "La música y el resto del arte: ver el repositorio del motor.",
    "The music and the rest of the art: see the engine repository.",
  ],
  "adv.credits.back": ["Seguir explorando", "Keep exploring"],
};

function dictionaryFor(index: 0 | 1): Record<string, { phrases: string[] }> {
  return Object.fromEntries(Object.entries(UI).map(([key, pair]) => [key, { phrases: [pair[index]] }]));
}

export const adventureUiDictionaries: LocaleDictionaries = {
  es: dictionaryFor(0),
  en: dictionaryFor(1),
};
