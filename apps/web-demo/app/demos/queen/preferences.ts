// Cómo se ve la partida. Se recuerda aparte de las partidas guardadas.
import { createPreferences } from "@pointclick-engine/engine-core";
import { LYING_PHONE, useMediaQuery, usePreferences, webStorage } from "@pointclick-engine/engine-renderer-r3f";
import { NO_SCREEN } from "../../components/screen-effect/screens";

interface QueenPreferences {
  /** La sala ocupa la ventana entera, en vez de verse entera como en el original. */
  fill: boolean;
  /** Lo mismo en un móvil tumbado, donde es lo normal: sobra ancho y falta alto. */
  wide: boolean;
  /** El marco de la vista original: el sencillo o un monitor antiguo. */
  frame: string;
  /** La pantalla antigua (components/screen-effect): cuál, de qué color y con qué intensidad. */
  screen: string; tint: string; strength: number;
  /** Sin nada que no sea del juego original (solo con ratón). */
  bare: boolean;
  /** Lo que se dice, también por escrito. Sin voces, se escribe siempre. */
  subtitles: boolean;
  /** Lo rápido que pasa el texto cuando no hay voz, de 0 a 1. */
  textSpeed: number;
  /** Ya se le ha explicado cómo se juega. */
  helped: boolean;
}
const store = createPreferences<QueenPreferences>(webStorage, { key: "queen:view", defaults: { fill: false, wide: true, frame: "simple", ...NO_SCREEN, bare: false, subtitles: true, textSpeed: 0.5, helped: false } });
export const preferences = store.get, prefer = store.set, useQueenPreferences = () => usePreferences(store);

/** Si la sala ocupa la ventana entera en esta pantalla, y cómo cambiarlo. */
export function useFill(): [boolean, (on: boolean) => void] {
  const { fill, wide } = useQueenPreferences(), lying = useMediaQuery(LYING_PHONE);
  return lying ? [wide, (on) => prefer({ wide: on })] : [fill, (on) => prefer({ fill: on })];
}
