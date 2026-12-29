// The player's settings: volumes, language and how the game is seen. They are remembered apart from the saved games.
import { createGameSettings, type AudioSettings } from "@pointclick-engine/engine-core";
import { LYING_PHONE, useGameSettings, useMediaQuery, webLanguages, webStorage } from "@pointclick-engine/engine-renderer-r3f";
import { NO_SCREEN } from "../../components/screen-effect/screens";
import { LANGS } from "./strings";

interface QueenPreferences {
  /** The room fills the whole window, instead of being seen whole as in the original. */
  fill: boolean;
  /** The same on a phone lying down, where it is the usual thing: there is width to spare and height is missing. */
  wide: boolean;
  /** The frame of the original view: the plain one or an old monitor. */
  frame: string;
  /** How far from that monitor: 0, up close; 1, the whole room. */
  distance: number;
  /** The old screen (components/screen-effect): which one, in what colour and how intense. */
  screen: string; tint: string; strength: number; moving: boolean;
  /** Without anything that is not in the original game (only with a mouse). */
  bare: boolean;
  /** How fast the text goes when there is no voice, from 0 to 1. */
  textSpeed: number;
  /** They have already been told how to play. */
  helped: boolean;
}
const DEFAULTS: QueenPreferences = { fill: false, wide: true, frame: "simple", distance: 0, ...NO_SCREEN, bare: false, textSpeed: 0.5, helped: false };
export const queenSettings = createGameSettings(webStorage, {
  key: "queen:view", languages: LANGS, preferred: webLanguages, defaults: DEFAULTS,
  // The language and the volumes used to have a key each.
  inherit: (storage) => ({ language: storage.getItem("queen:lang"), audio: JSON.parse(storage.getItem("queen:audio-settings") ?? "null") as Partial<AudioSettings> | null }),
});
export const preferences = queenSettings.get, prefer = queenSettings.set, audio = queenSettings.volumes, useQueenPreferences = () => useGameSettings(queenSettings);

/** Whether the room fills the whole window on this screen, and how to change it. */
export function useFill(): [boolean, (on: boolean) => void] {
  const { fill, wide } = useQueenPreferences(), lying = useMediaQuery(LYING_PHONE);
  return lying ? [wide, (on) => prefer({ wide: on })] : [fill, (on) => prefer({ fill: on })];
}
