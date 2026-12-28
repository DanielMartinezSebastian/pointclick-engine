"use client";

import { useCallback, useRef } from "react";
import { getGameRuntime, getSceneState, type GameSceneHotspot, type WalkIntoArea } from "@pointclick-engine/engine-core";
import { createWalkIntoTracker, getConditionContext, isHotspotVisible } from "@pointclick-engine/engine-core/advanced";

const NONE: GameSceneHotspot[] = [];

/**
 * Cruce de hotspots con `walkInto` al andar con teclado o joystick: `hotspot:interact`, igual que un clic.
 * La función se llama en cada fotograma en que el jugador puede moverse y devuelve true mientras corre el guion de
 * la puerta, para que la tecla que sigue pulsada no lo saque de su sitio. Soltar la entrada lo libera.
 */
export function useWalkInto() {
  const trackerRef = useRef<ReturnType<typeof createWalkIntoTracker> | null>(null);
  /** Guion de la puerta que se está cruzando. */
  const runningRef = useRef<number | null>(null);

  return useCallback((body: { x: number; y: number; z: number }, input: { x: number; z: number }, area: WalkIntoArea): boolean => {
    const tracker = (trackerRef.current ??= createWalkIntoTracker());
    const moving = input.x !== 0 || input.z !== 0;
    if (!moving) runningRef.current = null;
    if (runningRef.current !== null) return true;

    const { sceneId, scene } = getSceneState();
    const exits = scene.hotspots?.filter((h) => h.walkInto) ?? NONE;
    const context = moving && exits.length > 0 ? getConditionContext() : null;
    const hit = tracker.update({
      sceneId,
      now: performance.now(),
      position: [body.x, body.y, body.z],
      direction: moving ? input : null,
      hotspots: context ? exits.filter((h) => isHotspotVisible(h, context)) : NONE,
      area,
    });
    const runtime = hit && getGameRuntime();
    if (!hit || !runtime) return false;

    let script: number | null = null;
    const offStarted = runtime.on("script:started", (e) => {
      if (script !== null || e.lane) return;
      script = e.id;
      runningRef.current = e.id;
      const offFinished = runtime.on("script:finished", (done) => {
        if (done.id !== script) return;
        if (runningRef.current === script) runningRef.current = null;
        offFinished();
      });
    });
    const verb = typeof hit.walkInto === "object" ? hit.walkInto.verb : undefined;
    runtime.executeCommand({ type: "hotspot:interact", hotspotId: hit.id, verb: verb ?? "use" });
    offStarted();
    return runningRef.current !== null;
  }, []);
}
