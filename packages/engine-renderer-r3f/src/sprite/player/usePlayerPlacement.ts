"use client";

import { useRef, type RefObject } from "react";
import { useSceneStore } from "@pointclick-engine/engine-core";
import { scoped } from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../../game";
import { resolvePlayerResetPosition, resolvePlayerResetReason, type PlayerResetMark } from "../../hooks/playerPlacement";
import type { PhysicsBody } from "../../physics/backend";
import { logRuntimeState, SHOULD_LOG_STATE_TRANSITIONS } from "./trace";

const DEV_DUPLICATE_RESET_WINDOW_MS = 500;

type LastRuntimeResetSnapshot = {
  sceneId: string;
  respawnSignal: number;
  spawn: [number, number, number];
  at: number;
};

const lastRuntimeReset = scoped<LastRuntimeResetSnapshot | null>(() => null);

/** Puts the player where they come in: on mounting, on changing scene and when they are sent somewhere (`respawnSignal`). */
export function usePlayerPlacement({ bodyRef, cancelTarget, clearPressedKeys }: { bodyRef: RefObject<PhysicsBody | null>; cancelTarget: () => void; clearPressedKeys: () => void }) {
  const sceneId = useSceneStore((s) => s.sceneId), respawnSignal = useSceneStore((s) => s.respawnSignal), setPlayerPosition = useSceneStore((s) => s.setPlayerPosition);
  const lastPublishedPositionRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const lastResetRef = useRef<PlayerResetMark | null>(null);

  // Where `setScene` left the player on entering the scene (the `spawnPosition` of the exit, if it has one). It is written down in the same `set`:
  // the effect below runs later, and by then a frame may still have published the position of the previous scene.
  const sceneEntryRef = useRef<{ sceneId: string; position: [number, number, number] } | null>(null);
  useEffect(
    () =>
      useSceneStore.subscribe((state, prev) => {
        if (state.sceneId !== prev.sceneId) {
          sceneEntryRef.current = { sceneId: state.sceneId, position: [...state.playerPosition] };
        } else if (state.placement && state.placement !== prev.placement) {
          // A script moves them right on entering, before the scene is mounted: that is where they come in.
          sceneEntryRef.current = { sceneId: state.sceneId, position: [...state.placement] };
        }
      }),
    [],
  );

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const reason = resolvePlayerResetReason(lastResetRef.current, sceneId, respawnSignal);
    // The effect runs again without changes when a Suspense hides the runtime and shows it again.
    if (!reason) return;
    const entry = sceneEntryRef.current;
    const { scene, placement, playerPosition } = useSceneStore.getState();
    const spawn = resolvePlayerResetPosition(
      reason,
      reason === "respawn" && placement ? placement : scene.playerSpawn,
      // On mounting, the change of scene has not been seen: the position in the store counts (that of the saved game, if one was loaded).
      reason === "initial-mount" ? playerPosition : entry?.sceneId === sceneId ? entry.position : null,
    );

    logRuntimeState("player-reset", {
      reason,
      sceneId,
      respawnSignal,
      spawn,
    });

    const now = Date.now(), lastRuntimeResetSnapshot = lastRuntimeReset.get();
    const duplicateDevMountReset = SHOULD_LOG_STATE_TRANSITIONS
      && (reason === "initial-mount" || reason === "respawn")
      && lastRuntimeResetSnapshot != null
      && now - lastRuntimeResetSnapshot.at < DEV_DUPLICATE_RESET_WINDOW_MS
      && lastRuntimeResetSnapshot.sceneId === sceneId
      && lastRuntimeResetSnapshot.respawnSignal === respawnSignal
      && lastRuntimeResetSnapshot.spawn[0] === spawn[0]
      && lastRuntimeResetSnapshot.spawn[1] === spawn[1]
      && lastRuntimeResetSnapshot.spawn[2] === spawn[2];

    if (duplicateDevMountReset) {
      logRuntimeState("player-reset-skipped", {
        reason: "duplicate-dev-reset",
        originalReason: reason,
        sceneId,
        respawnSignal,
        spawn,
      });
      lastResetRef.current = { sceneId, respawnSignal };
      return;
    }

    body.setTranslation({ x: spawn[0], y: spawn[1], z: spawn[2] });
    body.setLinvel({ x: 0, y: 0, z: 0 });
    cancelTarget();
    clearPressedKeys();
    setPlayerPosition([spawn[0], spawn[1], spawn[2]]);
    lastPublishedPositionRef.current = { x: spawn[0], y: spawn[1], z: spawn[2] };
    lastResetRef.current = { sceneId, respawnSignal };
    lastRuntimeReset.set({
      sceneId,
      respawnSignal,
      spawn: [spawn[0], spawn[1], spawn[2]],
      at: now,
    });
  }, [bodyRef, cancelTarget, clearPressedKeys, sceneId, respawnSignal, setPlayerPosition]);
  /** The last place that was told to the store, and the last entrance: until it is that of this scene, nobody moves. */
  return { lastPublishedPositionRef, lastResetRef };
}
