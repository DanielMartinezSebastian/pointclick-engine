// The player's settings, common to the BASS demos. They live in this browser and apart from the saved games: loading one does not change them.
import { createGameSettings } from "@pointclick-engine/engine-core";
import { useGameSettings, webLanguages, webStorage } from "@pointclick-engine/engine-renderer-r3f";
import { frameOf, SIMPLE, type FrameId } from "../../components/monitor/monitors";
import { NO_SCREEN, screenChoice, type ScreenChoice } from "../../components/screen-effect/screens";
import { LANGUAGES } from "./strings";

/** What belongs to BASS. The old screen (`ScreenChoice`) is a preference too. */
interface BassPreferences extends Required<ScreenChoice> {
  /** Voices of the CD edition, in English. */
  voices: boolean;
  largeText: boolean;
  /** Desktop: only the game, without our frame or bar. */
  bareView: boolean;
  /** Desktop: the game fills the window and the camera follows Foster, instead of the whole room being seen. */
  fillView: boolean;
  /** Desktop: the frame of the whole room, ours or an old monitor. */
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
