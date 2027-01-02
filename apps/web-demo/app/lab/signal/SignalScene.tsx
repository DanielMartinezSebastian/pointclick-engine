"use client";

import { useEffect, useState, type RefObject } from "react";
import { createGameRuntime, getGameRuntime, getSceneState, resetGameState, type GameRuntime } from "@pointclick-engine/engine-core";
import { VERA, VESTIBULE, VESTIBULE_ROOM } from "../../../lab-content/signal/scene";
import type { SignalView } from "../../components/signal/SignalPass";
import { SignalViewport } from "../../components/signal/SignalViewport";
import { VestibuleSet } from "../../components/signal/VestibuleSet";
import type { SignalSettings } from "./settings";

const CONFIG = { scenes: [VESTIBULE], characters: [VERA] };

export default function SignalScene({ settingsRef, viewRef, onZoom }: { settingsRef: RefObject<SignalSettings>; viewRef: RefObject<SignalView>; onZoom: (times: number) => void }) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  useEffect(() => {
    resetGameState(); const created = createGameRuntime(CONFIG);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the viewport only mounts with the runtime created
    setRuntime(created);
    // For the browser tests.
    Object.assign(window, { signal: { at: () => getSceneState().playerPosition, seen: () => viewRef.current.seen, view: () => viewRef.current.centre, run: (script: never) => getGameRuntime()?.runScript(script) } });
    return () => { created.dispose(); resetGameState(); };
  }, [viewRef]);
  return runtime && <SignalViewport runtime={runtime} room={VESTIBULE_ROOM} settingsRef={settingsRef} viewRef={viewRef} onZoom={onZoom} initialSceneId={VESTIBULE.id}><VestibuleSet /></SignalViewport>;
}
