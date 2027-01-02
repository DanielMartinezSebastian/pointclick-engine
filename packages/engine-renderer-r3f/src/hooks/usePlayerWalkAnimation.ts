"use client";

import { useRef } from "react";
import type { GameVec3, PlayerWalkingState, SceneDepthScale, ScenePixelArt } from "@pointclick-engine/engine-core";
import { useSceneStore, getGameRuntime } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA, depthRatioAt, sceneProjection } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";
import { gaitAfter, gaitOf } from "../sprite/player/gait";
import { decideWalkEvent } from "./walkEventTransition";

/** World units per second at which the character walks. */
const WALK_SPEED = 4.5;

interface UsePlayerWalkAnimationResult {
  /** Current animated position (may differ from store position during walk) */
  animatedPosition: GameVec3;
  /** Whether currently walking */
  isWalking: boolean;
  /** Progress 0-1 */
  progress: number;
}

export function usePlayerWalkAnimation(
  playerPosition: GameVec3,
  walkingState: PlayerWalkingState | null,
  onWalkAbort?: (reason: "user-input" | "collision" | "unreachable") => void,
  onWalkComplete?: () => void,
  /** Whether whoever plays is holding the key to run. */
  isRunHeld: () => boolean = () => false,
): UsePlayerWalkAnimationResult {
  const updateWalkProgress = useSceneStore((s) => s.updateWalkProgress);

  const animatedPositionRef = useRef<GameVec3>(playerPosition);
  const elapsedRef = useRef(0), goneRef = useRef(0);
  const walkingStateRef = useRef<PlayerWalkingState | null>(walkingState);
  const playerPositionRef = useRef<GameVec3>(playerPosition);
  const onWalkCompleteRef = useRef(onWalkComplete);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _onWalkAbortRef = useRef(onWalkAbort);

  // Cache segment distances for the active walk. Recomputed whenever the walk identity changes.
  const pathCacheRef = useRef<{
    walkId: string;
    distances: number[];
    total: number;
    durationMs: number;
  } | null>(null);

  // Tells when a walk ends or is interrupted (it only notifies; it does not touch the animation).
  const trackedWalkRef = useRef<string | null>(null);
  const completedWalkIdRef = useRef<string | null>(null);
  const abortedByCoreRef = useRef(false);
  const emittingRef = useRef(false);
  const subscriptionRef = useRef<{ runtime: unknown; unsubscribe: () => void } | null>(null);

  useEffect(() => {
    return () => {
      subscriptionRef.current?.unsubscribe();
      subscriptionRef.current = null;
    };
  }, []);

  useEffect(() => {
    walkingStateRef.current = walkingState;
    playerPositionRef.current = playerPosition;
    onWalkCompleteRef.current = onWalkComplete;
    _onWalkAbortRef.current = onWalkAbort;
  });

  /** Moves the tracking of the walk on and emits the event that is due, if any. */
  const trackWalk = (current: string | null, reached: boolean, endPosition: GameVec3 | null) => {
    const runtime = getGameRuntime();
    // Listens to the notices of the core so as not to duplicate `player:stop` (which already emits walkAborted).
    if (subscriptionRef.current?.runtime !== runtime) {
      subscriptionRef.current?.unsubscribe();
      subscriptionRef.current = runtime
        ? {
            runtime,
            unsubscribe: runtime.on("player:walkAborted", (e) => {
              if (emittingRef.current || e.reason === "unreachable") return;
              if (trackedWalkRef.current !== null) abortedByCoreRef.current = true;
            }),
          }
        : null;
    }

    // After completing it, the state may still be seen for an instant: do not track that very walk again.
    if (current !== null && current === completedWalkIdRef.current) current = null;
    else if (current !== completedWalkIdRef.current) completedWalkIdRef.current = null;

    const decision = decideWalkEvent({
      tracked: trackedWalkRef.current,
      current,
      reached,
      endPosition,
      abortedByCore: abortedByCoreRef.current,
    });
    if (decision.tracked !== trackedWalkRef.current) abortedByCoreRef.current = false;
    trackedWalkRef.current = decision.tracked;
    if (!decision.event) return;
    if (decision.event.type === "player:walkCompleted") completedWalkIdRef.current = current;
    emittingRef.current = true;
    try {
      runtime?.emit(decision.event);
    } finally {
      emittingRef.current = false;
    }
  };

  useFrame((_, delta) => {
    // Effects may be deferred by Suspense on changing character. The core may already have cancelled the walk or entered another room: do not
    // complete a route of an old render.
    const live = useSceneStore.getState();
    const state = live.playerWalkingState;

    if (!state?.isActive) {
      trackWalk(null, false, null);
      animatedPositionRef.current = live.playerPosition;
      return;
    }

    const { pathPoints, targetPosition } = state;
    if (pathPoints.length < 2) {
      trackWalk(null, false, null);
      animatedPositionRef.current = playerPositionRef.current;
      return;
    }

    // Detect a new walk (different path or target) and reset elapsed time.
    const walkId = `${pathPoints[0]?.join(",")}->${targetPosition.join(",")}`;
    if (pathCacheRef.current?.walkId !== walkId) {
      elapsedRef.current = 0;
      goneRef.current = 0;
      const { pixelArt, depthScale, ground } = live.scene;
      const distances = pixelArt?.walkSpeed ? buildPixelDistances(pathPoints, pixelArt, depthScale) : buildCumulativeDistances(pathPoints);
      const total = distances[distances.length - 1];
      pathCacheRef.current = {
        walkId,
        distances,
        total,
        // Guard against zero-length paths to avoid division by zero.
        durationMs: total > 0 ? (total / (pixelArt?.walkSpeed ?? ground?.walkSpeed?.[0] ?? WALK_SPEED) / (state.pace ?? 1)) * 1000 : 300,
      };
    }

    const { distances, total, durationMs } = pathCacheRef.current!;
    elapsedRef.current += delta * 1000;
    // With momentum, by what has been walked: from as fast as they were going, up to their pace, and slowing down to stop in their place.
    const { momentum, walkSpeed, runSpeed } = live.scene.ground ?? {}, gait = gaitOf.get(), walk = walkSpeed?.[0] ?? WALK_SPEED;
    let progress = Math.min(elapsedRef.current / durationMs, 1);
    if (momentum && total > 0 && !live.scene.pixelArt?.walkSpeed) {
      const top = state.pace === undefined && runSpeed && (gait.hurry || isRunHeld()) ? runSpeed[0] : walk * (state.pace ?? 1);
      gait.speed = gaitAfter({ now: gait.speed, want: top, walk, left: total - goneRef.current, momentum, delta });
      goneRef.current += gait.speed * delta;
      progress = goneRef.current >= total - 0.01 ? 1 : goneRef.current / total;
    }

    animatedPositionRef.current = samplePathPosition(pathPoints, distances, total, progress);
    updateWalkProgress(progress);

    trackWalk(walkId, progress >= 1, pathPoints[pathPoints.length - 1] ?? targetPosition);

    if (progress >= 1) {
      onWalkCompleteRef.current?.();
      useSceneStore.getState().setPlayerWalkingState(null);
      elapsedRef.current = 0;
      pathCacheRef.current = null;
    }
  });

  return {
    animatedPosition: animatedPositionRef.current,
    isWalking: walkingStateRef.current?.isActive ?? false,
    progress: walkingStateRef.current?.progress ?? 0,
  };
}

/** Returns cumulative straight-line distances for each point in the path, starting at 0. */
export function buildCumulativeDistances(pathPoints: GameVec3[]): number[] {
  const distances = [0];
  for (let i = 1; i < pathPoints.length; i++) {
    const dx = pathPoints[i][0] - pathPoints[i - 1][0];
    const dz = pathPoints[i][2] - pathPoints[i - 1][2];
    distances.push(distances[i - 1] + Math.sqrt(dx * dx + dz * dz));
  }
  return distances;
}

/**
 * The same in pixels of the game on the screen: each stretch counts by its longest axis, as characters moved in the games of the time, and more the
 * smaller the walker looks (their steps are shorter).
 */
export function buildPixelDistances(pathPoints: GameVec3[], pixelArt: ScenePixelArt, depthScale?: SceneDepthScale): number[] {
  const { worldToPixel } = sceneProjection({ ...DEFAULT_SCENE_CAMERA, frame: pixelArt.frame });
  const seen = pathPoints.map((point) => {
    const [x, y] = worldToPixel(point);
    return { x: x / pixelArt.scale[0], y: y / pixelArt.scale[1], ratio: pixelArt.depthScaled ? depthRatioAt(depthScale, point[2], point[0]) : 1 };
  });
  const distances = [0];
  for (let i = 1; i < seen.length; i++) {
    const a = seen[i - 1]!, b = seen[i]!;
    distances.push(distances[i - 1]! + Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / ((a.ratio + b.ratio) / 2));
  }
  return distances;
}

/** Samples a world position along the path at normalized progress in [0, 1]. */
export function samplePathPosition(
  pathPoints: GameVec3[],
  distances: number[],
  total: number,
  progress: number,
): GameVec3 {
  if (total === 0 || pathPoints.length === 0) {
    return pathPoints[pathPoints.length - 1] ?? [0, 0, 0];
  }

  const targetDist = progress * total;
  for (let i = 1; i < distances.length; i++) {
    if (distances[i] >= targetDist) {
      const segLen = distances[i] - distances[i - 1];
      const t = segLen > 0 ? (targetDist - distances[i - 1]) / segLen : 0;
      const a = pathPoints[i - 1];
      const b = pathPoints[i];
      return [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
      ];
    }
  }

  return pathPoints[pathPoints.length - 1];
}
