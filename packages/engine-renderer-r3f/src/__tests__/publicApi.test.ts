import { expect, it } from "vitest";
import * as api from "../index";
import * as advanced from "../advanced";

/**
 * The public names of the renderer. Removing one breaks other people's games (a major version); adding one is a promise that it stays: wouldn't
 * `/advanced` do?
 */
const PUBLIC = `
  BitmapText CharacterSprite CutscenePlayer DialogueChoices ENGINE_VERB_LABEL_KEYS GameViewport GameViewportView I18nProvider LYING_PHONE
  LocaleSwitcher PLACEHOLDER_CHARACTER RENDERER_VERSION SpeechBubble TOUCH_SCREEN VerbMenu WebAudioAdapter bindAudioPersistence
  buildFrameUrls captureGameImage createSpeechVoice createVoiceBank hasSpeechSkip loadImagePacks modelCharacter preloadAudio preloadImages
  preloadScene registerImagePacks registerSpeechSkip setSpeechFont skipSpeech useActionClip useDialogue useFullscreen useGameActions
  useGameState useGameViewportController useGamepad useHotspotInteractions useI18n useLocaleDetection useMediaQuery usePhysics usePixelStage
  useChoiceKeys useGameSettings webLanguages GameProvider aimAt aimAtScene clickScene moveStick usePointedHotspot TOUCH_TARGET_PX usePreferences useSpokenLine useTextScale useTouchMouseButtons useVisibleHotspots voiceFiles webStorage
`;

/** Provisional: the city cinematic demo imports them from the root. They will go with it to `/advanced`. */
const LEAVING = "RuntimeLightHalos SpriteLightHalo actorRenderOrder sceneHaloOcclusion setRuntimeLights useSpriteLightTint".split(" ");

it("the public API does not change by accident", () => {
  expect(Object.keys(api).filter((name) => !LEAVING.includes(name)).sort()).toEqual(PUBLIC.trim().split(/\s+/).sort());
});

it("each name comes out of a single door", () => {
  expect(Object.keys(advanced).filter((name) => name in api).sort()).toEqual(LEAVING);
});
