"use client";

import { useEffect, useState } from "react";
import {
  createGameRuntime,
  type GameRuntime,
} from "./lib/engine/publicApi";
import { CRTEffectWrapper } from "./lib/components/CRTEffectWrapper";
import { DEMO_RUNTIME_CONFIG } from "./lib/engine/runtime/demoViewportOptions";
import GameTouchCanvas from "./components/GameTouchCanvas";
import { IntroScene } from "./components/intro/IntroScene";
import { useLocaleDetection } from "@pointclick-engine/engine-renderer-r3f";
import { createWebI18nAdapter } from "./lib/platform-web";
import { registerDemoDictionaries } from "../demo-content/dialogs";

// Register once at module load — synchronous, safe to run outside a component.
registerDemoDictionaries();

const DEMO_AVAILABLE_LOCALES = ["es", "en"];

// Shared adapter instance so both Home and Game use the same port.
const i18nPort = createWebI18nAdapter({ availableLocales: DEMO_AVAILABLE_LOCALES });

const I18N_CONFIG = {
  // English is the safe default: it's the lingua franca of the web.
  // The browser's navigator.language will upgrade it to "es" automatically
  // for Spanish-speaking users; localStorage persists the manual choice.
  defaultLocale: "en",
  fallbackLocale: "en",
  availableLocales: DEMO_AVAILABLE_LOCALES,
};

function Game() {
  // The runtime is created in an effect (with its dispose in the clean-up) and the canvas is only mounted once it exists: the effects of the children
  // run before those of the parent, and useSceneRuntimeController sets the first scene in one of them. Mounting the canvas afterwards, the first
  // `scene:changed` reaches the bus (the first music) and there is no need to poll for the runtime. StrictMode (create -> dispose -> create) is safe:
  // each cycle of the effect creates its own runtime, and the final state points to the last one, which is alive.
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);

  useEffect(() => {
    const created = createGameRuntime(DEMO_RUNTIME_CONFIG);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publishes the external runtime handle so children mount only once it exists (children effects run before the parent's)
    setRuntime(created);

    return () => {
      created.dispose();
      setRuntime(null);
    };
  }, []);

  return runtime ? <GameTouchCanvas runtime={runtime} /> : null;
}

export default function Home() {
  const [introDone, setIntroDone] = useState(false);

  // Boot i18n at the Home level so both the intro and the game share the same
  // locale. Detection runs once on mount (bindPort → detectLocale), then
  // persists on every change.
  useLocaleDetection({ port: i18nPort, config: I18N_CONFIG });

  return (
    <CRTEffectWrapper
      preset="atari"
      scanlineOpacity={0.1}
    >
      {introDone ? <Game /> : <IntroScene onComplete={() => setIntroDone(true)} />}
    </CRTEffectWrapper>
  );
}
