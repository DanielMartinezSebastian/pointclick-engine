"use client";

import { useCallback, useMemo, useRef, useState, type RefObject } from "react";
import { MathUtils } from "three";
import { getGameRuntime, getInputLockState, useSceneStore } from "@pointclick-engine/engine-core";
import { activeGroundAreas, activeWalkable, activeWalls, BODY_REST_HEIGHT, emitRuntimeEvent, getConditionContext, groundRiseAt, planWalk, resolveTransitionFromClickOnCollider, stepOnGround } from "@pointclick-engine/engine-core/advanced";
import { stickWalk } from "../../adapters/stick";
import { gamepadWalk } from "../../adapters/useGamepad";
import { useKeyboardMovementInput } from "../../adapters/useKeyboardMovementInput";
import { useEffect, useFrame } from "../../game";
import { computePlayableBounds } from "../../hooks/playerPlacement";
import { clampVelocityToRemaining, useClickToMoveController } from "../../hooks/useClickToMoveController";
import { usePlayerWalkAnimation } from "../../hooks/usePlayerWalkAnimation";
import { useWalkInto } from "../../hooks/useWalkInto";
import { detectSlideBlock, NO_SLIDE_BLOCK, type SlideBlock } from "../../hooks/wallSlide";
import { FRAME_PHASE } from "../../lighting/framePhases";
import { usePhysics, type PhysicsBody } from "../../physics/backend";
import { bumpMoveCommand } from "../../scene/moveCommands";
import { applyDeadzone, ARRIVAL_KEEP_DIRECTION, DEPTH_WEIGHT, MOVEMENT_INPUT_DEADZONE, resolveAction, walkHeading, type MovementAction } from "./heading";
import type { PlayerRuntimeProps } from "./playerProps";
import { AT_REST, gaitAfter, gaitOf } from "./gait";
import { isDoubleClick, type FloorClick } from "./running";
import { logRuntimeState } from "./trace";
import { usePlayerPlacement } from "./usePlayerPlacement";

const BOUNDARY_HIT_COOLDOWN_MS = 4000;
/** Units per second in x and in z (`ground.walkSpeed`). */
const WALK_SPEED: readonly [number, number] = [7, 21];
/** With momentum the last steps are slow: they are not being stuck, and the place is reached, not jumped to. */
const GENTLE = { arrivalThreshold: 0.03, stuckMovementEpsilon: 0.003 };

/**
 * How the player moves: keys, stick, gamepad and clicks, the walks of a script, the edges of the floor and the walls. One step per frame, that ends in
 * the physics and in the store.
 */
export function usePlayerMovement({ bodyRef, currentActionRef, turn, onStep, boundToView = true, getMobileInput = stickWalk, disableClickToMove = false, getEffectiveClickGoal, onRuntimeEvent }: {
  bodyRef: RefObject<PhysicsBody | null>;
  currentActionRef: RefObject<MovementAction>;
  /** They go another way, or stop. */
  turn: (next: MovementAction) => void;
  /** At the end of each step, with the player already in their place. */
  onStep: (body: PhysicsBody, position: { x: number; y: number; z: number }) => void;
} & Pick<PlayerRuntimeProps, "boundToView" | "getMobileInput" | "disableClickToMove" | "getEffectiveClickGoal" | "onRuntimeEvent">) {
  // The point the automatic walk goes to (the next of the route). Before each step of the physics (a fixed 1/60 s) the speed is limited so as not to
  // go past it: with long frames (a low frame rate) the speed of one frame spans several steps, and the player overshot, came back and crossed exits
  // they were not treading on.
  const autoGoalRef = useRef<{ x: number; z: number } | null>(null);
  // With the keyboard or the joystick, each step of the physics stays on the walkable floor.
  const manualRef = useRef(false);
  const { useBeforeStep } = usePhysics();
  useBeforeStep((dt) => {
    const goal = autoGoalRef.current, body = bodyRef.current;
    if (!body) return;
    const p = body.translation(), v = body.linvel();
    const { ground } = useSceneStore.getState().scene;
    if (manualRef.current && (ground.walkable || ground.areas?.length)) {
      const [x, z] = stepOnGround(ground, [p.x, p.y, p.z], [v.x * dt, v.z * dt]);
      body.setLinvel({ x: x / dt, y: v.y, z: z / dt });
      // What the edge has stopped is not a wall for the sliding of the next frame.
      prevBodyVelSetRef.current = { vx: x / dt, vz: z / dt };
    }
    if (!goal) return;
    const limited = clampVelocityToRemaining({ x: v.x, z: v.z }, { x: goal.x - p.x, z: goal.z - p.z }, dt);
    if (limited.x !== v.x || limited.z !== v.z) body.setLinvel({ x: limited.x, y: v.y, z: limited.z });
  });
  const currentInputModeRef = useRef<"auto" | "keyboard" | "joystick">("auto");
  const hadManualInputRef = useRef(false);
  const lastBoundaryHitRef = useRef<number>(0);
  const lastStuckHitRef = useRef<number>(0);
  // Wall-slide detection: compare position delta each frame against the
  // velocity we set last frame.  If an axis moved much less than expected,
  // a collider is blocking it — zero that component so the character slides
  // along the unblocked axis instead of pressing into the wall.
  const prevBodyPositionRef = useRef<{ x: number; z: number } | null>(null);
  const prevBodyVelSetRef = useRef<{ vx: number; vz: number }>({ vx: 0, vz: 0 });
  const slideBlockRef = useRef<SlideBlock>(NO_SLIDE_BLOCK);

  const playerSpawn = useSceneStore((s) => s.scene.playerSpawn);
  const playerPosition = useSceneStore((s) => s.playerPosition);
  const playerWalkingState = useSceneStore((s) => s.playerWalkingState);
  const sceneId = useSceneStore((s) => s.sceneId);
  const ground = useSceneStore((s) => s.scene.ground);
  const setPlayerPosition = useSceneStore((s) => s.setPlayerPosition);

  // When the walk animation completes, teleport the physics body to where the
  // animation actually ended (the last path point) so the sprite doesn't snap
  // back to its original position. The animation follows `pathPoints`, whose
  // last entry is the reachable endpoint — which may be a partial route's stop
  // short of an unreachable target, so prefer it over `targetPosition`.
  const handleWalkComplete = useCallback(() => {
    const ws = useSceneStore.getState().playerWalkingState;
    const body = bodyRef.current;
    if (!ws || !body) return;
    const end = ws.pathPoints[ws.pathPoints.length - 1] ?? ws.targetPosition;
    body.setTranslation({ x: end[0], y: end[1], z: end[2] });
  }, [bodyRef]);

  const heldRef = useRef<() => boolean>(() => false);
  // Use walk animation if active, otherwise use current player position
  const { animatedPosition, isWalking } = usePlayerWalkAnimation(playerPosition, playerWalkingState, undefined, handleWalkComplete, useCallback(() => heldRef.current(), []));
  const renderPosition = isWalking ? animatedPosition : playerPosition;

  const { setRoute, cancelTarget, resolveDirection, registerProgress } = useClickToMoveController(ground.momentum ? GENTLE : undefined);
  const { clearPressedKeys, getKeyboardMovement, isRunHeld } = useKeyboardMovementInput();
  useEffect(() => { heldRef.current = isRunHeld; }, [isRunHeld]);
  // The route that a double click asked for is run to its end.
  const lastClickRef = useRef<FloorClick | null>(null), coastRef = useRef<[number, number]>([0, 0]), hadCoastRef = useRef(false), runningRef = useRef(false), [running, setRunning] = useState(false);
  const stepWalkInto = useWalkInto();

  const playableBounds = useMemo(
    () => computePlayableBounds(ground, boundToView),
    [ground, boundToView],
  );

  const clampToPlayableArea = useCallback((x: number, z: number) => {
    return {
      x: MathUtils.clamp(x, playableBounds.minX, playableBounds.maxX),
      z: MathUtils.clamp(z, playableBounds.minZ, playableBounds.maxZ),
    };
  }, [playableBounds.maxX, playableBounds.maxZ, playableBounds.minX, playableBounds.minZ]);

  /** A click on the floor. `y`: at what height it was, to know on which storey. */
  const walkTo = useCallback((x: number, z: number, y: number) => {
    if (disableClickToMove) return;
    const click = { x, z, at: performance.now() }; gaitOf.get().hurry = isDoubleClick(lastClickRef.current, click); lastClickRef.current = click;

    const clamped = clampToPlayableArea(x, z);
    const body = bodyRef.current;
    const scene = useSceneStore.getState().scene;
    const startPosition = body?.translation() ?? { x: playerSpawn[0], y: playerSpawn[1], z: playerSpawn[2] };

    // Check if clicked on a transition collider zone
    const transitionMatch = resolveTransitionFromClickOnCollider(scene, clamped.x, clamped.z);
    const clickGoal = transitionMatch ? { x: transitionMatch.position[0], z: transitionMatch.position[2] } : clamped;

    // Give the host app a chance to redirect the goal. Typical use: when
    // the click points past a closed door, snap to the door's approach
    // point on the player's side instead of letting A* hunt for a long
    // way around the wall.
    const redirected = getEffectiveClickGoal?.(
      clickGoal.x,
      clickGoal.z,
      startPosition.x,
      startPosition.z,
    );
    const effectiveGoal = redirected ?? clickGoal;

    // planWalk returns a route to the goal, or — when the goal is unreachable —
    // a partial route toward the closest reachable point (so the character
    // always makes progress and never freezes against an obstacle). It only
    // returns null when the player is truly trapped with nowhere to move.
    const route = planWalk({
      ground: scene.ground, from: [startPosition.x, startPosition.y, startPosition.z], to: [effectiveGoal.x, y + 0.95, effectiveGoal.z],
      bounds: playableBounds,
      // Only the walls that exist now (`when`): the repaired door opens its gap.
      walls: activeWalls(scene.walls, getConditionContext()), interactions: scene.interactions,
    });

    if (route && route.length > 0) {
      setRoute(route.map(([px, , pz]) => ({ x: px, z: pz })));
      bumpMoveCommand();
      return;
    }

    // Truly trapped — notify the host so it can react (e.g. play a blocked sfx).
    emitRuntimeEvent(onRuntimeEvent, {
      type: "onCollide",
      reason: "pathblocked",
      position: [effectiveGoal.x, ground.y, effectiveGoal.z],
    });
  }, [bodyRef, clampToPlayableArea, disableClickToMove, getEffectiveClickGoal, ground.y, onRuntimeEvent, playableBounds, playerSpawn, setRoute]);

  const { lastPublishedPositionRef, lastResetRef } = usePlayerPlacement({ bodyRef, cancelTarget, clearPressedKeys });

  // So does a walk of a script: otherwise, once over, they would go back to where the last click sent them.
  useEffect(() => { if (playerWalkingState?.isActive) cancelTarget(); }, [playerWalkingState, cancelTarget]);
  // Treading on an area with a script cuts the walk that a click had asked for.
  useEffect(() => getGameRuntime()?.on("ground:areaEntered", ({ interrupts }) => { if (interrupts) cancelTarget(); }), [cancelTarget]);

  useFrame((_, delta) => {
    const body = bodyRef.current;

    // While Suspense loads another version of the character, the callback of the previous room may still be active. Its limits must not clip the
    // entrance to the new one.
    if (!body || useSceneStore.getState().sceneId !== sceneId || lastResetRef.current?.sceneId !== sceneId) {
      return;
    }

    // Suspense may remove the collider of the floor while it loads another sheet. The adventure is still a 2.5D plane: keep the minimum for the
    // middle of the body that sceneAuthoring uses, without touching raised positions.
    const bodyPosition = body.translation();
    const floorY = ground.y + groundRiseAt(activeGroundAreas(ground), bodyPosition.x, bodyPosition.z, bodyPosition.y - ground.y - BODY_REST_HEIGHT);
    if (bodyPosition.y < floorY + 1.1) {
      body.setTranslation({ x: bodyPosition.x, y: floorY + 1.15, z: bodyPosition.z });
      const velocity = body.linvel();
      body.setLinvel({ x: velocity.x, y: Math.max(0, velocity.y), z: velocity.z });
    }

    // Wall-slide detection: compare last frame's intended velocity against the
    // actual position change recorded by physics.  If an axis barely moved
    // relative to what was expected, a rigid-body is blocking it — suppress
    // that component this frame so the character slides along the free axis
    // rather than sticking against the obstacle surface.
    // A frame with no physics step in between keeps the previous result (see
    // `detectSlideBlock`).
    const frameStartPos = body.translation();
    const slideBlock = detectSlideBlock(
      prevBodyPositionRef.current,
      frameStartPos,
      prevBodyVelSetRef.current,
      delta,
      slideBlockRef.current,
    );
    slideBlockRef.current = slideBlock;
    const slideBlockX = slideBlock.x;
    const slideBlockZ = slideBlock.z;

    const keyboardMovement = getKeyboardMovement();
    // With `inputLocked` (a script with lockInput) keyboard and joystick are ignored.
    const inputLocked = getInputLockState().inputLocked;
    const { moveLeft, moveRight, moveUp, moveDown } = keyboardMovement;
    const anyKeyPressed = keyboardMovement.anyKeyPressed && !inputLocked;

    const pad = gamepadWalk(), rawJoystick = pad.active ? pad : getMobileInput();
    const joystick = inputLocked ? { ...rawJoystick, active: false } : rawJoystick;
    // Block input during walk animation
    const inputBlocked = isWalking;
    // Walking through a door (`walkInto`) uses it like a click; while its script lasts, the joystick does not move them.
    const manualDirection = joystick.active
      ? { x: applyDeadzone(joystick.x, MOVEMENT_INPUT_DEADZONE), z: applyDeadzone(joystick.z, MOVEMENT_INPUT_DEADZONE) }
      : { x: Number(moveRight) - Number(moveLeft), z: Number(moveDown) - Number(moveUp) };
    const crossing = !inputLocked && !inputBlocked && stepWalkInto(frameStartPos, manualDirection, { ...playableBounds, walkable: activeWalkable(ground) });
    const manualInputActive = (anyKeyPressed || joystick.active) && !inputBlocked && !crossing;
    const nextInputMode: "auto" | "keyboard" | "joystick" = joystick.active
      ? "joystick"
      : anyKeyPressed
        ? "keyboard"
        : "auto";

    if (currentInputModeRef.current !== nextInputMode) {
      logRuntimeState("input-mode-change", {
        from: currentInputModeRef.current,
        to: nextInputMode,
        sceneId,
      });
      currentInputModeRef.current = nextInputMode;
    }

    if (manualInputActive && !hadManualInputRef.current) {
      cancelTarget();
      bumpMoveCommand();
      logRuntimeState("click-move-cancelled", {
        reason: "manual-input",
        inputMode: nextInputMode,
        sceneId,
      });
    }
    hadManualInputRef.current = manualInputActive;
    manualRef.current = manualInputActive;

    let horizontal = 0;
    let vertical = 0;
    let autoMoveRemaining: { x: number; z: number } | null = null, autoMoveLeft: number | undefined;
    // With no automatic walk on this frame (keyboard, joystick, locked), the physics limits nothing.
    autoGoalRef.current = null;

    // During walk animation, ignore all input (joystick, keyboard, auto-move)
    if (!inputBlocked && !crossing) {
      if (joystick.active) {
        horizontal = joystick.x;
        vertical = joystick.z;
      } else if (anyKeyPressed) {
        horizontal = Number(moveRight) - Number(moveLeft);
        vertical = Number(moveDown) - Number(moveUp);
      } else {
        const currentPosition = body.translation();
        const autoMove = resolveDirection(
          currentPosition.x,
          currentPosition.z,
          delta,
          manualInputActive,
        );
        horizontal = autoMove.horizontal;
        vertical = autoMove.vertical;
        autoMoveRemaining = autoMove.remaining ?? null;
        autoMoveLeft = autoMove.left;
        autoGoalRef.current = autoMove.remaining
          ? { x: currentPosition.x + autoMove.remaining.x, z: currentPosition.z + autoMove.remaining.z }
          : null;

        if (autoMove.snapToTarget) {
          body.setTranslation(
            {
              x: autoMove.snapToTarget.x,
              y: currentPosition.y,
              z: autoMove.snapToTarget.z,
            },
          );
        }
      }
    }

    horizontal = applyDeadzone(horizontal, MOVEMENT_INPUT_DEADZONE);
    vertical = applyDeadzone(vertical, MOVEMENT_INPUT_DEADZONE);

    // With momentum, letting go of the key is beginning to stop: the last steps go the way they went.
    const gait = gaitOf.get(), { momentum } = ground, walkPace = (ground.walkSpeed ?? WALK_SPEED)[0];
    const asked = horizontal !== 0 || vertical !== 0, coasting = momentum !== undefined && !asked && !inputBlocked && !crossing && !inputLocked && hadCoastRef.current && gait.speed > walkPace * AT_REST;
    if (asked) { coastRef.current = [horizontal, vertical]; hadCoastRef.current = manualInputActive; }
    else if (coasting) { [horizontal, vertical] = coastRef.current; manualRef.current = true; }
    else hadCoastRef.current = false;

    // Apply wall-slide: if a collider blocked an axis last frame, do not push
    // into it again this frame.  The perpendicular axis is kept intact so the
    // character slides along the surface.  Only suppress when *trying* to move
    // in the blocked direction (same sign), not when already idle on that axis.
    // The animation follows the intended direction, not the suppressed one:
    // the wall-slide heuristic can toggle an axis from one frame to the next,
    // and the clip would flicker between directions (or to idle) with it.
    const intendedAction = resolveAction(horizontal, vertical);
    if (slideBlockX && horizontal !== 0) horizontal = 0;
    if (slideBlockZ && vertical !== 0) vertical = 0;

    // During walk animation, calculate direction from current to target position
    let nextAction: MovementAction;
    if (isWalking && playerWalkingState?.targetPosition) {
      // Towards the next point of the route, not its end: on a detour they look different ways.
      const [dx, dz] = walkHeading(playerWalkingState.pathPoints, animatedPosition);
      // On arrival, the body goes slightly past the target, and what is left would change the direction on the last frame (and with it, where they
      // stay looking): near the destination, the one they had is kept. They do not turn either when sent where they already are: they would look
      // elsewhere for an instant.
      const { targetPosition } = playerWalkingState;
      const arriving = Math.hypot(targetPosition[0] - animatedPosition[0], (targetPosition[2] - animatedPosition[2]) * DEPTH_WEIGHT) < ARRIVAL_KEEP_DIRECTION;
      nextAction = arriving ? currentActionRef.current : resolveAction(dx, dz);
    } else {
      nextAction = intendedAction;
    }

    if (currentActionRef.current !== nextAction) {
      logRuntimeState("action-change", {
        from: currentActionRef.current,
        to: nextAction,
        inputMode: currentInputModeRef.current,
        sceneId,
      });
      turn(nextAction);
    }

    if (nextAction === "idle" || manualInputActive) gait.hurry = false;
    const hurries = ground.runSpeed !== undefined && nextAction !== "idle" && (gait.hurry || isRunHeld());
    // How fast they go: at once, or getting there. A walk of a script keeps its own account.
    const top = (hurries && ground.runSpeed) || ground.walkSpeed || WALK_SPEED;
    if (momentum && !isWalking) gait.speed = nextAction === "idle" ? 0 : gaitAfter({ now: gait.speed, want: coasting ? 0 : top[0], walk: walkPace, left: coasting ? undefined : autoMoveLeft, momentum, delta });
    const runs = ground.runSpeed !== undefined && nextAction !== "idle" && (momentum ? gait.speed > (walkPace + ground.runSpeed[0]) / 2 : hurries && !isWalking);
    if (runningRef.current !== runs) { runningRef.current = runs; setRunning(runs); }
    const pace = playerWalkingState?.pace ?? 1, part = momentum && !isWalking ? gait.speed / top[0] : 1, [speed, depthSpeed] = top.map((v) => Math.max(1e-4, v * pace * part)) as [number, number];
    const currentVelocity = body.linvel();
    const targetVelocity = {
      x: horizontal * speed,
      y: currentVelocity.y,
      z: vertical * depthSpeed,
    };
    // Following a route, in a straight line to its next point: with one speed per axis they would get there sooner on one than on the other, and draw
    // an elbow.
    if (autoMoveRemaining && !slideBlockX && !slideBlockZ) {
      const seconds = Math.max(Math.abs(autoMoveRemaining.x) / speed, Math.abs(autoMoveRemaining.z) / depthSpeed);
      if (seconds > 0) { targetVelocity.x = autoMoveRemaining.x / seconds; targetVelocity.z = autoMoveRemaining.z / seconds; }
    }

    if (horizontal === 0 && vertical === 0) {
      body.setLinvel({ x: 0, y: currentVelocity.y, z: 0 });
    } else {
      const planar = autoMoveRemaining
        ? clampVelocityToRemaining(targetVelocity, autoMoveRemaining, delta)
        : targetVelocity;
      body.setLinvel({ x: planar.x, y: targetVelocity.y, z: planar.z });
    }

    const currentPosition = body.translation();
    // A script can take them out of the frame or bring them in from outside: the limits are for whoever plays.
    const scripted = isWalking || inputLocked;
    const clampedPosition = scripted ? currentPosition : clampToPlayableArea(currentPosition.x, currentPosition.z);
    const wasClampedX = clampedPosition.x !== currentPosition.x;
    const wasClampedZ = clampedPosition.z !== currentPosition.z;
    if (wasClampedX || wasClampedZ) {
      body.setTranslation({ x: clampedPosition.x, y: currentPosition.y, z: clampedPosition.z });
      const vel = body.linvel();
      body.setLinvel(
        {
          x: wasClampedX
            ? (currentPosition.x > clampedPosition.x ? Math.min(0, vel.x) : Math.max(0, vel.x))
            : vel.x,
          y: vel.y,
          z: wasClampedZ
            ? (currentPosition.z > clampedPosition.z ? Math.min(0, vel.z) : Math.max(0, vel.z))
            : vel.z,
        },
      );

      const now = performance.now();
      if (now - lastBoundaryHitRef.current > BOUNDARY_HIT_COOLDOWN_MS) {
        lastBoundaryHitRef.current = now;
        emitRuntimeEvent(onRuntimeEvent, {
          type: "onCollide",
          reason: "boundary",
          position: [clampedPosition.x, currentPosition.y, clampedPosition.z],
        });
      }
    }

    const safePosition = body.translation();

    const { stuck } = registerProgress(
      safePosition.x,
      safePosition.z,
      delta,
      manualInputActive,
    );

    if (stuck) {
      const vel = body.linvel();
      body.setLinvel({ x: 0, y: vel.y, z: 0 });
      // Cancel the route so the character doesn't keep trying to reach an
      // unreachable destination (e.g. blocked by a wall with no valid path).
      cancelTarget();
      const now = performance.now();
      if (now - lastStuckHitRef.current > BOUNDARY_HIT_COOLDOWN_MS) {
        lastStuckHitRef.current = now;
        emitRuntimeEvent(onRuntimeEvent, {
          type: "onCollide",
          reason: "stuck",
          position: [safePosition.x, safePosition.y, safePosition.z],
        });
      }
    }


    const roundedX = Number(safePosition.x.toFixed(2));
    const roundedY = Number(safePosition.y.toFixed(2));
    const roundedZ = Number(safePosition.z.toFixed(2));
    const lastLogged = lastPublishedPositionRef.current;
    if (!lastLogged || lastLogged.x !== roundedX || lastLogged.y !== roundedY || lastLogged.z !== roundedZ) {
      lastPublishedPositionRef.current = { x: roundedX, y: roundedY, z: roundedZ };
      setPlayerPosition([roundedX, roundedY, roundedZ]);
      emitRuntimeEvent(onRuntimeEvent, {
        type: "onMove",
        position: [roundedX, roundedY, roundedZ],
        action: nextAction,
      });
    }

    onStep(body, safePosition);

    // Persist velocity and position for next-frame wall-slide detection.
    // Reading linvel() here returns the velocity we set above (after all
    // in-frame corrections: wall-slide zeroing, boundary clamping, stuck reset).
    const finalLinvel = body.linvel();
    prevBodyVelSetRef.current = { vx: finalLinvel.x, vz: finalLinvel.z };
    prevBodyPositionRef.current = { x: safePosition.x, z: safePosition.z };
  }, FRAME_PHASE.movement);
  return { renderPosition, walkTo, clampToPlayableArea, running };
}
