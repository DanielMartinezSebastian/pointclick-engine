// Ajustes de quien juega, comunes a las demos de BASS. Viven en este navegador y aparte de las partidas: cargar una no los cambia.
import { createGameSettings } from "@pointclick-engine/engine-core";
import { useGameSettings, webLanguages, webStorage } from "@pointclick-engine/engine-renderer-r3f";
import { frameOf, SIMPLE, type FrameId } from "../../components/monitor/monitors";
import { NO_SCREEN, screenChoice, type ScreenChoice } from "../../components/screen-effect/screens";
import { LANGUAGES } from "./strings";

/** Lo propio de BASS. La pantalla antigua (`ScreenChoice`) también es una preferencia. */
interface BassPreferences extends Required<ScreenChoice> {
  /** Voces de la edición en CD, en inglés. */
  voices: boolean;
  largeText: boolean;
  /** Escritorio: solo el juego, sin marco ni barra nuestros. */
  bareView: boolean;
  /** Escritorio: el juego llena la ventana y la cámara sigue a Foster, en vez de verse la sala entera. */
  fillView: boolean;
  /** Escritorio: el marco de la sala entera, el nuestro o un monitor antiguo. */
  frame: FrameId;
  /** How far from that monitor: 0, up close; 1, the whole room. */
  distance: number;
}
const DEFAULTS: BassPreferences = { voices: true, largeText: false, bareView: false, fillView: false, frame: SIMPLE, distance: 0, ...NO_SCREEN };

export const bassSettings = createGameSettings(webStorage, {
  key: "pointclick-bass:settings", languages: LANGUAGES, preferred: webLanguages, defaults: DEFAULTS,
  read: {
    frame: (value) => frameOf(value as FrameId),
    screen: (value) => screenChoice({ screen: value }).screen, tint: (value) => screenChoice({ tint: value }).tint, strength: (value) => screenChoice({ strength: value }).strength,
  },
});
export const bassAudioSettings = bassSettings.volumes;
export const useBassPreferences = () => useGameSettings(bassSettings);
