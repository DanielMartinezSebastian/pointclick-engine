"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createGameRuntime, getGameRuntime, getSceneState, resetGameState, type GameRuntime } from "@pointclick-engine/engine-core";
import { GameViewport, useTouchMouseButtons } from "@pointclick-engine/engine-renderer-r3f";
import { VERA, VESTIBULE } from "../../../lab-content/signal/scene";
import type { SignalSettings } from "./settings";
import { SignalPass, type SignalView } from "./SignalPass";
import { SignalSet } from "./SignalSet";
import styles from "./signal.module.css";

const CONFIG = { scenes: [VESTIBULE], characters: [VERA] };

export default function SignalScene({ settingsRef, viewRef, onZoom }: { settingsRef: RefObject<SignalSettings>; viewRef: RefObject<SignalView>; /** How many times bigger. */ onZoom: (times: number) => void }) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    resetGameState(); const created = createGameRuntime(CONFIG);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the viewport only mounts with the runtime created
    setRuntime(created);
    // For the browser tests.
    Object.assign(window, { signal: { at: () => getSceneState().playerPosition, seen: () => viewRef.current.seen, run: (script: never) => getGameRuntime()?.runScript(script) } });
    return () => { created.dispose(); resetGameState(); };
  }, [viewRef]);
  const pull = (dx: number, dy: number) => { const { drag } = viewRef.current; viewRef.current.drag = [drag[0] + dx, drag[1] + dy]; };
  useTouchMouseButtons(box, { mouse: true, onDrag: pull, onPinch: ({ scale, dx, dy }) => { onZoom(scale); pull(dx, dy); } });
  useEffect(() => { const here = box.current; if (!here) return; const wheel = (e: WheelEvent) => { e.preventDefault(); onZoom(Math.exp(-e.deltaY * 0.0012)); }; here.addEventListener("wheel", wheel, { passive: false }); return () => here.removeEventListener("wheel", wheel); }, [onZoom]);
  return <div ref={box} className={styles.game}>{runtime && <GameViewport runtime={runtime} initialSceneId={VESTIBULE.id} layout="container" dpr={window.devicePixelRatio} lightingQuality="medium" curtainColor="#090909" canvasChildren={<SignalPass settingsRef={settingsRef} viewRef={viewRef} />}><SignalSet /></GameViewport>}</div>;
}
