import { expect, it } from "vitest";
import * as api from "../index";
import * as advanced from "../advanced";

/** Los nombres públicos del renderer. Quitar uno rompe juegos ajenos (versión mayor); añadirlo es prometer que se queda: ¿no basta `/advanced`? */
const PUBLIC = `
  BitmapText CharacterSprite CutscenePlayer DialogueChoices ENGINE_VERB_LABEL_KEYS GameViewport GameViewportView I18nProvider LYING_PHONE
  LocaleSwitcher PLACEHOLDER_CHARACTER RENDERER_VERSION SpeechBubble TOUCH_SCREEN VerbMenu WebAudioAdapter bindAudioPersistence
  buildFrameUrls captureGameImage createSpeechVoice createVoiceBank hasSpeechSkip loadImagePacks modelCharacter preloadAudio preloadImages
  preloadScene registerImagePacks registerSpeechSkip setSpeechFont skipSpeech useActionClip useDialogue useFullscreen useGameActions
  useGameState useGameViewportController useGamepad useHotspotInteractions useI18n useLocaleDetection useMediaQuery usePhysics usePixelStage
  useChoiceKeys useGameSettings webLanguages GameProvider aimAt aimAtScene TOUCH_TARGET_PX usePreferences useSpokenLine useTextScale useTouchMouseButtons useVisibleHotspots voiceFiles webStorage
`;

/** Provisionales: los importa de la raíz la demo de cinemática urbana. Se irán con ella a `/advanced`. */
const LEAVING = "RuntimeLightHalos SpriteLightHalo actorRenderOrder sceneHaloOcclusion setRuntimeLights useSpriteLightTint".split(" ");

it("la API pública no cambia sin querer", () => {
  expect(Object.keys(api).filter((name) => !LEAVING.includes(name)).sort()).toEqual(PUBLIC.trim().split(/\s+/).sort());
});

it("cada nombre sale por una sola puerta", () => {
  expect(Object.keys(advanced).filter((name) => name in api).sort()).toEqual(LEAVING);
});
