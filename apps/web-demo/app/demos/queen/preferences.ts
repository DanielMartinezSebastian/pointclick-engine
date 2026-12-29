// Los ajustes de quien juega: volúmenes, idioma y cómo se ve la partida. Se recuerdan aparte de las partidas guardadas.
import { createGameSettings, type AudioSettings } from "@pointclick-engine/engine-core";
import { LYING_PHONE, useGameSettings, useMediaQuery, webLanguages, webStorage } from "@pointclick-engine/engine-renderer-r3f";
import { NO_SCREEN } from "../../components/screen-effect/screens";
import { LANGS } from "./strings";

interface QueenPreferences {
  /** La sala ocupa la ventana entera, en vez de verse entera como en el original. */
  fill: boolean;
  /** Lo mismo en un móvil tumbado, donde es lo normal: sobra ancho y falta alto. */
  wide: boolean;
  /** El marco de la vista original: el sencillo o un monitor antiguo. */
  frame: string;
  /** How far from that monitor: 0, up close; 1, the whole room. */
  distance: number;
  /** La pantalla antigua (components/screen-effect): cuál, de qué color y con qué intensidad. */
  screen: string; tint: string; strength: number; moving: boolean;
  /** Sin nada que no sea del juego original (solo con ratón). */
  bare: boolean;
  /** Lo rápido que pasa el texto cuando no hay voz, de 0 a 1. */
  textSpeed: number;
  /** Ya se le ha explicado cómo se juega. */
  helped: boolean;
}
const DEFAULTS: QueenPreferences = { fill: false, wide: true, frame: "simple", distance: 0, ...NO_SCREEN, bare: false, textSpeed: 0.5, helped: false };
export const queenSettings = createGameSettings(webStorage, {
  key: "queen:view", languages: LANGS, preferred: webLanguages, defaults: DEFAULTS,
  // El idioma y los volúmenes iban cada uno con su clave.
  inherit: (storage) => ({ language: storage.getItem("queen:lang"), audio: JSON.parse(storage.getItem("queen:audio-settings") ?? "null") as Partial<AudioSettings> | null }),
});
export const preferences = queenSettings.get, prefer = queenSettings.set, audio = queenSettings.volumes, useQueenPreferences = () => useGameSettings(queenSettings);

/** Si la sala ocupa la ventana entera en esta pantalla, y cómo cambiarlo. */
export function useFill(): [boolean, (on: boolean) => void] {
  const { fill, wide } = useQueenPreferences(), lying = useMediaQuery(LYING_PHONE);
  return lying ? [wide, (on) => prefer({ wide: on })] : [fill, (on) => prefer({ fill: on })];
}
