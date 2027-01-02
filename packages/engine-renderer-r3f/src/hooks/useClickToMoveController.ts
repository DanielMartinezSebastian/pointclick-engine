"use client";

import { useCallback, useRef } from "react";
import { MathUtils } from "three";
import type { MovementPoint } from "@pointclick-engine/engine-core";

// After this many ms of barely moving, start nudging perpendicular to the
// desired direction so the character slides around the obstacle instead of
// pressing into it. At SLIDE_SWITCH_MS the nudge flips to the opposite side.
const SLIDE_TRIGGER_MS = 150;
const SLIDE_SWITCH_MS = 350;
// How long without getting closer to the point they go to (even if they move: they slide along a wall that covers it) before they count as stuck.
const NO_CLOSER_MS = 1200;

type ClickProgressState = {
  x: number;
  z: number;
  stuckMs: number;
  /** The closest they have been to the point they go to, and how long since they last got closer. */
  target: MovementPoint;
  nearest: number;
  idleMs: number;
  /** Which side of the obstacle to nudge toward while sliding. */
  slideSign: 1 | -1;
};

type UseClickToMoveControllerConfig = {
  arrivalThreshold: number;
  stuckMovementEpsilon: number;
  stuckTimeoutMs: number;
};

type AutoMoveDirection = {
  horizontal: number;
  vertical: number;
  snapToTarget?: { x: number; z: number };
  /** Signed distance left to the current waypoint, to avoid overshooting it. */
  remaining?: { x: number; z: number };
  /** And to the end of the route, along it. */
  left?: number;
};

/**
 * Limits a velocity so one frame of movement cannot carry the body past the
 * waypoint. Without it, a long frame overshoots and the character bounces
 * back and forth around the target, flipping its walk direction every frame.
 */
export function clampVelocityToRemaining(
  velocity: { x: number; z: number },
  remaining: { x: number; z: number },
  delta: number,
): { x: number; z: number } {
  if (delta <= 0) return velocity;
  const maxX = Math.abs(remaining.x) / delta;
  const maxZ = Math.abs(remaining.z) / delta;
  return {
    x: Math.max(-maxX, Math.min(maxX, velocity.x)),
    z: Math.max(-maxZ, Math.min(maxZ, velocity.z)),
  };
}

/**
 * Whether the player went past the point they were going to between two frames: what is left has changed direction. With long frames (a low frame
 * rate) the speed of this frame spans the next one, which can last longer, and the player overshoots; without this they would come back, overshoot
 * again and swing without stopping. Pure.
 */
export function passedTarget(previous: { x: number; z: number } | null, remaining: { x: number; z: number }): boolean {
  return previous !== null && previous.x * remaining.x + previous.z * remaining.z < 0;
}

/** The least movement in a frame of `delta` seconds not to count as stuck (scaled from 60 fps). Pure. */
export function stuckEpsilonFor(epsilonPerFrame60: number, delta: number): number {
  return epsilonPerFrame60 * Math.max(1, delta * 60);
}

const DEFAULT_CONFIG: UseClickToMoveControllerConfig = {
  arrivalThreshold: 0.15,
  stuckMovementEpsilon: 0.015,
  stuckTimeoutMs: 550,
};

export function useClickToMoveController(
  config: Partial<UseClickToMoveControllerConfig> = {},
) {
  const mergedConfig: UseClickToMoveControllerConfig = { ...DEFAULT_CONFIG, ...config };

  const targetRef = useRef<MovementPoint | null>(null);
  const routeRef = useRef<MovementPoint[]>([]);
  const progressRef = useRef<ClickProgressState | null>(null);
  // What was left to the current point on the previous frame (`passedTarget`).
  const lastRemainingRef = useRef<{ target: MovementPoint; x: number; z: number } | null>(null);

  const cancelTarget = useCallback(() => {
    targetRef.current = null;
    routeRef.current = [];
    progressRef.current = null;
    lastRemainingRef.current = null;
  }, []);

  const setTarget = useCallback((x: number, z: number) => {
    targetRef.current = { x, z };
    routeRef.current = [];
    progressRef.current = null;
    lastRemainingRef.current = null;
  }, []);

  const setRoute = useCallback((route: MovementPoint[]) => {
    if (route.length === 0) return;
    routeRef.current = route;
    targetRef.current = route[route.length - 1] ?? null;
    progressRef.current = null;
    lastRemainingRef.current = null;
  }, []);

  const resolveDirection = useCallback(
    (
      currentX: number,
      currentZ: number,
      delta: number,
      hasManualInput: boolean,
    ): AutoMoveDirection => {
      if (hasManualInput) return { horizontal: 0, vertical: 0 };

      while (routeRef.current.length > 0) {
        const next = routeRef.current[0]!;
        const dx = next.x - currentX;
        const dz = next.z - currentZ;
        if (Math.sqrt(dx * dx + dz * dz) < mergedConfig.arrivalThreshold) {
          routeRef.current.shift();
        } else {
          break;
        }
      }

      const target = routeRef.current[0] ?? targetRef.current;
      if (!target) return { horizontal: 0, vertical: 0 };

      const dx = target.x - currentX;
      const dz = target.z - currentZ;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const last = lastRemainingRef.current;
      const passed = last !== null && last.target === target && passedTarget(last, { x: dx, z: dz });
      lastRemainingRef.current = { target, x: dx, z: dz };

      // Arrived, or went past on a long frame: it counts as arrived (without going back).
      if (dist < mergedConfig.arrivalThreshold || passed) {
        lastRemainingRef.current = null;
        if (routeRef.current.length > 0) routeRef.current.shift();
        if (routeRef.current.length === 0) {
          targetRef.current = null;
          return { horizontal: 0, vertical: 0, snapToTarget: target };
        }
        return { horizontal: 0, vertical: 0 };
      }

      // Slide assist: when the character has been making slow progress for long
      // enough, blend in a perpendicular nudge so it slides around the surface
      // of the obstacle instead of pressing into it and freezing.
      const prog = progressRef.current;
      if (prog && prog.stuckMs >= SLIDE_TRIGGER_MS) {
        const sign = prog.slideSign;
        const perpX = (-dz / dist) * sign;
        const perpZ = (dx / dist) * sign;
        const t = MathUtils.clamp((prog.stuckMs - SLIDE_TRIGGER_MS) / 200, 0, 0.85);
        return {
          horizontal: MathUtils.clamp(dx / dist * (1 - t) + perpX * t, -1, 1),
          vertical: MathUtils.clamp(dz / dist * (1 - t) + perpZ * t, -1, 1),
        };
      }

      return {
        horizontal: MathUtils.clamp(dx / dist, -1, 1),
        vertical: MathUtils.clamp(dz / dist, -1, 1),
        remaining: { x: dx, z: dz },
        left: routeRef.current.reduce((sum, point, i, route) => (i === 0 ? sum : sum + Math.hypot(point.x - route[i - 1]!.x, point.z - route[i - 1]!.z)), dist),
      };
    },
    [mergedConfig.arrivalThreshold],
  );

  const registerProgress = useCallback(
    (
      currentX: number,
      currentZ: number,
      delta: number,
      hasManualInput: boolean,
    ): { stuck: boolean } => {
      if (hasManualInput || !targetRef.current) {
        progressRef.current = null;
        return { stuck: false };
      }

      const prev = progressRef.current, target = routeRef.current[0] ?? targetRef.current;
      const left = Math.hypot(target.x - currentX, target.z - currentZ);
      if (!prev || prev.target !== target) {
        progressRef.current = { x: currentX, z: currentZ, target, nearest: left, idleMs: 0, stuckMs: prev?.stuckMs ?? 0, slideSign: prev?.slideSign ?? 1 };
        return { stuck: false };
      }
      if (left < prev.nearest - 0.05) { prev.nearest = left; prev.idleMs = 0; }
      else prev.idleMs += delta * 1000;
      if (prev.idleMs > NO_CLOSER_MS) {
        cancelTarget();
        return { stuck: true };
      }

      const moved = Math.sqrt((currentX - prev.x) ** 2 + (currentZ - prev.z) ** 2);
      // The threshold is per frame at 60 fps: with long frames it scales with their length. Otherwise, trembling against an obstacle at a low frame
      // rate moved more than the threshold on every frame and never counted as stuck.
      if (moved < stuckEpsilonFor(mergedConfig.stuckMovementEpsilon, delta)) {
        prev.stuckMs += delta * 1000;
        // Flip the perpendicular slide direction halfway through the timeout so
        // the character tries the other side of the obstacle if the first side
        // didn't work.
        if (prev.stuckMs >= SLIDE_SWITCH_MS && prev.stuckMs - delta * 1000 < SLIDE_SWITCH_MS) {
          prev.slideSign = prev.slideSign === 1 ? -1 : 1;
        }
        if (prev.stuckMs > mergedConfig.stuckTimeoutMs) {
          progressRef.current = null;
          cancelTarget();
          return { stuck: true };
        }
      } else {
        prev.x = currentX;
        prev.z = currentZ;
        prev.stuckMs = 0;
        prev.slideSign = 1;
      }

      return { stuck: false };
    },
    [cancelTarget, mergedConfig.stuckMovementEpsilon, mergedConfig.stuckTimeoutMs],
  );

  return { setTarget, setRoute, cancelTarget, resolveDirection, registerProgress };
}
