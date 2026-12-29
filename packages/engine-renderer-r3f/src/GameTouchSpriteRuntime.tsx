"use client";

import { Suspense, useCallback, useMemo, useRef, useState, type ComponentType } from "react";
import { MathUtils, Mesh, Vector2, type Group } from "three";

import SpeechBubble, { type SpeechBubbleProps } from "./SpeechBubble";
import { detectSlideBlock, NO_SLIDE_BLOCK, type SlideBlock } from "./hooks/wallSlide";
import { CharacterModel } from "./sprite/CharacterModel";
import CharacterSprite, { type CharacterSpriteHandle } from "./sprite/CharacterSprite";
import { useActionClip } from "./sprite/useActionClip";
import {
  DEFAULT_CHARACTER_SIZE,
  listCharacterAnimations,
  resolveCharacterSprites,
  resolveStandSprites,
  speakingBaseFrames,
  toSpriteAnimation,
  type CharacterDefinition,
} from "./sprite/character";
import {
  DAVE_IDLE_SPEAKING,
  GAME_CHARACTER_SPRITES,
  type GameCharacterName,
  type GameDirection,
} from "./sprite/clips";
import { buildSpeakingAnimation } from "./sprite/speakingAnimation";
import { DEPTH_FAR_Z, DEPTH_NEAR_Z, sceneSpriteScale } from "./sprite/depthScale";
import { usePhysics, type PhysicsBody } from "./physics/backend";
import { SceneGround } from "./scene/SceneGround";
import { SceneWallPointPreview } from "./scene/SceneWallPointPreview";
import { SceneWalls, type WallResizeHandle } from "./scene/SceneWalls";

import { getGameRuntime, type GameVec3, evaluateCondition, getInputLockState, useDialogStore, useSceneStore, type RuntimeEventHandler, type GameSceneWall, type NpcFacing, type WallToolMode } from "@pointclick-engine/engine-core";
import { scoped, activeGroundAreas, activeWalkable, activeWalls, BODY_REST_HEIGHT, groundRiseAt, planWalk, stepOnGround, getConditionContext, useSceneAnimationStore, getSceneAnimationState, emitRuntimeEvent, resolveTransitionFromClickOnCollider } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "./game";
import { usePlayerWalkAnimation } from "./hooks/usePlayerWalkAnimation";
import { clampVelocityToRemaining, useClickToMoveController } from "./hooks/useClickToMoveController";
import {
  computePlayableBounds,
  resolvePlayerResetPosition,
  resolvePlayerResetReason,
  type PlayerResetMark,
} from "./hooks/playerPlacement";
import type { LightingQuality } from "./lighting/backgroundLights";
import { useSpriteFocusBlur } from "./lighting/spriteBlur";
import { usePlayerTone } from "./lighting/spriteTone";
import { useSpriteLightTint } from "./lighting/spriteTint";
import { SpriteShadows } from "./lighting/SpriteShadows";
import { bumpMoveCommand } from "./scene/moveCommands";
import { posedAway } from "./scene/poseRelay";
import { usePlayerLight } from "./lighting/usePlayerLight";
import { HeldItem, type HeldItemConfig } from "./sprite/HeldItem";
import { LensFlare } from "./lighting/LensFlare";
import { RuntimeLightHalos } from "./lighting/RuntimeLightHalos";
import { FRAME_PHASE } from "./lighting/framePhases";
import { getActivePlayerLights, getHeldItemPose, getPlayerLightAngle, ownLightFactor } from "./lighting/playerLight";
import { actorRenderOrder } from "./scene/cameraFollow";
import { gamepadWalk } from "./adapters/useGamepad";
import { useKeyboardMovementInput } from "./adapters/useKeyboardMovementInput";
import { useWalkInto } from "./hooks/useWalkInto";

// ── Main runtime component ───────────────────────────────────────────────────

type MovementAction = GameDirection;
type WallPointStart = { point: Vector2; resetSignal: number };
type WallPointPreview = { start: Vector2; end: Vector2; resetSignal: number };
type WallInteraction =
  | { mode: "move"; index: number; offsetX: number; offsetZ: number }
  | { mode: "resize"; index: number; handle: WallResizeHandle }
  | null;

const VERTICAL_ANGLE_THRESHOLD = 55 * (Math.PI / 180);
const MIN_WALL_HALF_EXTENT = 0.15;
const BOUNDARY_HIT_COOLDOWN_MS = 4000;
const MOVEMENT_INPUT_DEADZONE = 0.12;
const SHOULD_LOG_STATE_TRANSITIONS = process.env.NODE_ENV !== "production";
const DEV_DUPLICATE_RESET_WINDOW_MS = 500;

type LastRuntimeResetSnapshot = {
  sceneId: string;
  respawnSignal: number;
  spawn: [number, number, number];
  at: number;
};

const lastRuntimeReset = scoped<LastRuntimeResetSnapshot | null>(() => null);

function logRuntimeState(event: string, payload: Record<string, unknown>) {
  if (!SHOULD_LOG_STATE_TRANSITIONS) return;
  if (typeof window !== "undefined") {
    const nextEntry = { scope: "runtime", event, payload, ts: Date.now() };
    const currentTrace = ((window as unknown as { __gameTrace?: unknown[] }).__gameTrace ?? []);
    (window as unknown as { __gameTrace: unknown[] }).__gameTrace = [...currentTrace, nextEntry].slice(-300);
  }
  console.info(`[runtime-state] ${event}`, payload);
}

/** Distancia (mundo) al destino por debajo de la cual el paseo ya no cambia de dirección. */
const ARRIVAL_KEEP_DIRECTION = 0.25;
/** Con la perspectiva del suelo, un paso en z se ve bastante más corto que uno en x. */
const DEPTH_WEIGHT = 0.2;

function applyDeadzone(value: number, threshold: number) {
  return Math.abs(value) < threshold ? 0 : value;
}

/**
 * Lo que falta hasta el próximo punto de `path` estando en `position`, que va sobre uno de sus tramos. Los de un par de píxeles (un rodeo mínimo,
 * al salir o en una esquina) no cuentan: se giraría un instante para volver a girarse.
 */
export function walkHeading(path: readonly GameVec3[], position: GameVec3): [number, number] {
  const tiny = (a: GameVec3, b: GameVec3) => Math.hypot(b[0] - a[0], (b[2] - a[2]) * DEPTH_WEIGHT) < ARRIVAL_KEEP_DIRECTION, allTiny = path.every((point, i) => i === 0 || tiny(path[i - 1]!, point));
  let best: [number, number] = [0, 0], bestDistance = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!, dx = b[0] - a[0], dz = b[2] - a[2], length = dx * dx + dz * dz;
    if (length < 1e-8 || (!allTiny && tiny(a, b))) continue;
    const t = Math.max(0, Math.min(1, ((position[0] - a[0]) * dx + (position[2] - a[2]) * dz) / length));
    const distance = Math.hypot(position[0] - a[0] - dx * t, position[2] - a[2] - dz * t);
    // En la juntura de dos tramos, el siguiente.
    if (distance <= bestDistance + 1e-6) { best = [dx, dz]; bestDistance = distance; }
  }
  return best;
}

function resolveAction(horizontal: number, vertical: number): MovementAction {
  if (horizontal === 0 && vertical === 0) return "idle";
  const angle = Math.atan2(Math.abs(vertical), Math.abs(horizontal));
  if (angle >= VERTICAL_ANGLE_THRESHOLD) {
    return vertical < 0 ? "north" : "south";
  }
  return horizontal < 0 ? "west" : "east";
}

/**
 * Reposo con un objeto en la mano: de cara (sur) la pose quieta de siempre, que ya cae sobre la
 * mano; en las demás direcciones, el primer fotograma de su clip (con su espejo). Con la pose de
 * andar hacia el sur se quedaría un pie en el aire.
 */
function heldRestClip<T extends { frames: readonly string[]; normalFrames?: readonly string[]; loop?: boolean }>(clips: Record<string, T>, facing: string): T {
  const clip = clips[facing];
  if (facing === "south" || !clip || clip.frames.length <= 1) return clips.idle ?? clip!;
  return { ...clip, frames: [clip.frames[0]!] as T["frames"], normalFrames: clip.normalFrames?.slice(0, 1), loop: false };
}

function getWallAxes(rotationY: number) {
  return {
    axisX: new Vector2(Math.cos(rotationY), -Math.sin(rotationY)),
    axisZ: new Vector2(Math.sin(rotationY), Math.cos(rotationY)),
  };
}

function projectDistance(originX: number, originZ: number, pointX: number, pointZ: number, axis: Vector2) {
  return (pointX - originX) * axis.x + (pointZ - originZ) * axis.y;
}

/** Unidades por segundo en x y en z (`ground.walkSpeed`). */
const WALK_SPEED: readonly [number, number] = [7, 21];

export function GameTouchSpriteRuntime({
  activeCharacter,
  character,
  boundToView = true,
  debug,
  showDebugGround,
  showDebugWalls,
  showPlayerCollider = false,
  wallOpacityMode = "wireframe",
  wallInteractionsEnabled = true,
  wallToolMode,
  wallPointResetSignal,
  speechText,
  speechVisible,
  speechTrigger,
  speechCharsPerSecond,
  onSpeechLetterSound,
  speechPersistent,
  onSpeechTypingDone,
  speechBubble: Bubble = SpeechBubble,
  onBoundaryHit,
  onSpeechDismiss,
  onRuntimeEvent,
  // DI props for demo-specific dependencies
  getMobileInput = () => ({ active: false, x: 0, z: 0 }),
  addWallWithData,
  getPhrase = () => "",
  selectedWallIndex = null,
  onSelectWall,
  updateSelectedWall,
  disableClickToMove = false,
  getEffectiveClickGoal,
  lightingQuality = "medium",
  heldItem,
}: {
  activeCharacter: GameCharacterName;
  /**
   * Custom character definition. When omitted, the embedded David character
   * selected by `activeCharacter` is used (legacy behaviour).
   */
  character?: CharacterDefinition;
  /** No deja al jugador salirse por abajo de la vista fija. `false` con una cámara propia. */
  boundToView?: boolean;
  debug: boolean;
  showDebugGround: boolean;
  showDebugWalls: boolean;
  /** Draws a wireframe over the player's collision box for inspection. */
  showPlayerCollider?: boolean;
  /** Render mode for debug walls. `wireframe` (default) o `opaque` (sólidos). */
  wallOpacityMode?: "wireframe" | "opaque";
  /**
   * When false, all wall meshes (wireframes + resize handles) ignore pointer
   * events. Used while the camera is in `free` mode so OrbitControls drag
   * doesn't pick up scene elements.
   */
  wallInteractionsEnabled?: boolean;
  wallToolMode: WallToolMode;
  wallPointResetSignal: number;
  speechText: string;
  speechVisible: boolean;
  speechTrigger: number;
  speechCharsPerSecond: number;
  onSpeechLetterSound?: () => void;
  /** El bocadillo no se cierra solo (ver `SpeechBubble`). */
  speechPersistent?: boolean;
  /** La linea del bocadillo termino de escribirse. */
  onSpeechTypingDone?: (trigger: number) => void;
  /** Bocadillo del host; por defecto, `SpeechBubble`. */
  speechBubble?: ComponentType<SpeechBubbleProps>;
  onBoundaryHit: (phrase: string) => void;
  onSpeechDismiss: () => void;
  onRuntimeEvent?: RuntimeEventHandler;
  /**
   * DI: Returns current joystick/mobile input state.
   * Default: no-op (always inactive). Inject `useMobileInputStore.getState` for demo.
   */
  getMobileInput?: () => { active: boolean; x: number; z: number };
  /**
   * DI: Adds a wall to the scene editor store.
   * Only used in debug mode. Inject from sceneEditorStore for demo.
   */
  addWallWithData?: (wall: GameSceneWall) => void;
  /**
   * @deprecated Pre-i18n DI. The runtime never reads this prop today — the
   * host computes the phrase from the `onCollide` runtime event using the
   * engine i18n store (`getRandomPhrase` from `@pointclick-engine/engine-core`
   * or the `useI18n` hook). Kept as an optional no-op for backward compat.
   */
  getPhrase?: (key: string) => string;
  /**
   * DI: Currently selected wall index for debug editor.
   * Inject from sceneEditorStore for demo.
   */
  selectedWallIndex?: number | null;
  /**
   * DI: Callback to select a wall in the editor.
   * Inject from sceneEditorStore for demo.
   */
  onSelectWall?: (index: number) => void;
  /**
   * DI: Mutator for the currently selected wall.
   * Required for click-and-drag move/resize to persist into scene state.
   * Inject from sceneEditorStore for demo.
   */
  updateSelectedWall?: (
    updater: (wall: GameSceneWall) => GameSceneWall,
  ) => void;
  /**
   * If true, clicks on the ground will not move the player. Used by the
   * debug editor mode to avoid race conditions with mouse-driven edits and
   * by the free-camera mode to prevent accidental pathfinding triggers.
   * The point-tool path keeps working so walls can still be drawn.
   */
  disableClickToMove?: boolean;
  /**
   * DI: optional pre-processor for click-to-move goals. Receives the
   * clamped click point and the player's current position; returns a
   * possibly redirected goal. Use to snap clicks that would otherwise
   * route around an obstacle (e.g. a closed door) to a sensible approach
   * point instead. Return `null` or `undefined` to leave the goal as-is.
   */
  getEffectiveClickGoal?: (
    clickX: number,
    clickZ: number,
    playerX: number,
    playerZ: number,
  ) => { x: number; z: number } | null | undefined;
  /** Cuantas luces de la escena tiñen el sprite (solo si la escena tiene `lighting`). */
  lightingQuality?: LightingQuality;
  /** Objeto que el jugador lleva en la mano (20.21): su luz sale de la punta (`PlayerLight.from`). */
  heldItem?: HeldItemConfig;
}) {
  const spriteRef = useRef<CharacterSpriteHandle | null>(null);
  const meshRef = useRef<Mesh>(null);
  const characterBodyRef = useRef<PhysicsBody>(null);
  // El punto al que va el avance automático (el siguiente de la ruta). Antes de cada paso de la física (1/60 s,
  // fijo) la velocidad se limita para no pasarlo: con fotogramas largos (pocos fps) la velocidad de un fotograma se
  // integra en varios pasos y David se pasaba del destino, volvía y cruzaba salidas que no pisaba (M1).
  const autoGoalRef = useRef<{ x: number; z: number } | null>(null);
  // Con teclado o joystick, cada paso de la física se queda en el suelo transitable.
  const manualRef = useRef(false);
  const { Actor, useBeforeStep } = usePhysics();
  useBeforeStep((dt) => {
    const goal = autoGoalRef.current, body = characterBodyRef.current;
    if (!body) return;
    const p = body.translation(), v = body.linvel();
    const { ground } = useSceneStore.getState().scene;
    if (manualRef.current && (ground.walkable || ground.areas?.length)) {
      const [x, z] = stepOnGround(ground, [p.x, p.y, p.z], [v.x * dt, v.z * dt]);
      body.setLinvel({ x: x / dt, y: v.y, z: z / dt });
      // Lo que ha frenado el borde no es un muro para el deslizamiento del fotograma siguiente.
      prevBodyVelSetRef.current = { vx: x / dt, vz: z / dt };
    }
    if (!goal) return;
    const limited = clampVelocityToRemaining({ x: v.x, z: v.z }, { x: goal.x - p.x, z: goal.z - p.z }, dt);
    if (limited.x !== v.x || limited.z !== v.z) body.setLinvel({ x: limited.x, y: v.y, z: limited.z });
  });
  const colliderWireframeRef = useRef<Mesh>(null);
  const currentActionRef = useRef<MovementAction>("idle");
  // Hacia donde miraba por última vez: el objeto en la mano se dibuja con esa vista y, en reposo,
  // el personaje se queda en el primer fotograma de esa dirección (la mano de la pose quieta no
  // coincide con la de caminar).
  const lastFacingRef = useRef<NpcFacing>("south");
  // `act.face` (y `approachFacing`): se gira y se queda de pie mirando hacia allí.
  // Se aplica al renderizar (antes de elegir el clip de reposo), una vez por orden.
  const faceOrder = useSceneAnimationStore((s) => s.face);
  /** Una escena lo dibuja a mano (`setPoses`). */
  const drawnRef = useRef<Group>(null);
  useFrame(() => { if (drawnRef.current) drawnRef.current.visible = !posedAway("player", getSceneAnimationState().poses); });
  const faceSeqRef = useRef(0);
  if (faceOrder && faceSeqRef.current !== faceOrder.seq) {
    faceSeqRef.current = faceOrder.seq;
    lastFacingRef.current = faceOrder.facing;
  }
  const [holding, setHolding] = useState(false);
  const holdingRef = useRef(false);
  holdingRef.current = holding;
  useFrame(() => {
    const now = heldItem ? evaluateCondition(heldItem.when, getConditionContext()) : false;
    if (now !== holding) setHolding(now);
  });
  const getFacing = useCallback(() => lastFacingRef.current, []);
  const currentInputModeRef = useRef<"auto" | "keyboard" | "joystick">("auto");
  const hadManualInputRef = useRef(false);
  const lastPublishedPositionRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const lastResetRef = useRef<PlayerResetMark | null>(null);
  const [action, setAction] = useState<MovementAction>("idle");
  const [wallPointPreviewState, setWallPointPreviewState] = useState<WallPointPreview | null>(null);
  const wallInteractionRef = useRef<WallInteraction>(null);
  const wallPointStartRef = useRef<WallPointStart | null>(null);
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
  // if (playerWalkingState?.isActive) {
  //   console.log(`[GameTouchSpriteRuntime] walk state active, points=${playerWalkingState.pathPoints.length}`);
  // }
  const sceneId = useSceneStore((s) => s.sceneId);
  const ground = useSceneStore((s) => s.scene.ground);
  const depthScale = useSceneStore((s) => s.scene.depthScale);
  const setPlayerPosition = useSceneStore((s) => s.setPlayerPosition);
  const respawnSignal = useSceneStore((s) => s.respawnSignal);

  // When the walk animation completes, teleport the physics body to where the
  // animation actually ended (the last path point) so the sprite doesn't snap
  // back to its original position. The animation follows `pathPoints`, whose
  // last entry is the reachable endpoint — which may be a partial route's stop
  // short of an unreachable target, so prefer it over `targetPosition`.
  const handleWalkComplete = useCallback(() => {
    const ws = useSceneStore.getState().playerWalkingState;
    const body = characterBodyRef.current;
    if (!ws || !body) return;
    const end = ws.pathPoints[ws.pathPoints.length - 1] ?? ws.targetPosition;
    body.setTranslation({ x: end[0], y: end[1], z: end[2] });
  }, []);

  // Use walk animation if active, otherwise use current player position
  const { animatedPosition, isWalking } = usePlayerWalkAnimation(playerPosition, playerWalkingState, undefined, handleWalkComplete);
  const renderPosition = isWalking ? animatedPosition : playerPosition;

  const { setRoute, cancelTarget, resolveDirection, registerProgress } = useClickToMoveController();
  const { clearPressedKeys, getKeyboardMovement } = useKeyboardMovementInput();
  const stepWalkInto = useWalkInto();

  // Con luz en la escena, el sprite se tiñe con la luz que llega a sus pies.
  const getPlayerFeet = useCallback((): [number, number, number] => {
    const p = characterBodyRef.current?.translation();
    const pos = p ? [p.x, p.y, p.z] : useSceneStore.getState().playerPosition;
    return [pos[0], pos[1] - 0.95, pos[2]];
  }, []);
  // La linterna de la mano no alumbra la espalda ni el brazo del propio jugador cuando apunta al fondo.
  const getOwnLights = useCallback(
    () => {
      if (!getHeldItemPose()) return null;
      return { ids: getActivePlayerLights().map((l) => l.id), factor: ownLightFactor(getPlayerLightAngle()) };
    },
    [],
  );
  useSpriteLightTint(meshRef, getPlayerFeet, lightingQuality, getOwnLights);
  useSpriteFocusBlur(meshRef);
  usePlayerTone(meshRef, getPlayerFeet);
  // La luz del jugador (`playerLight`): le sigue y apunta hacia donde mira su clip.
  const getPlayerBody = useCallback((): [number, number, number] => {
    const p = characterBodyRef.current?.translation();
    return p ? [p.x, p.y, p.z] : useSceneStore.getState().playerPosition;
  }, []);
  const getPlayerAction = useCallback(() => currentActionRef.current, []);
  usePlayerLight(getPlayerBody, getPlayerAction);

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

  /** `y`: a qué altura se ha pulsado, para saber en qué piso. */
  const handleClickWorld = useCallback((x: number, z: number, y: number) => {
    if (wallInteractionRef.current) return;
    // Un guion con lockInput activo bloquea el click-to-move (no la herramienta de muros de debug).
    if (getInputLockState().inputLocked && !(debug && wallToolMode === "points")) return;

    if (debug && wallToolMode === "points") {
      const clamped = clampToPlayableArea(x, z);
      const clickedPoint = new Vector2(clamped.x, clamped.z);
      const startPoint =
        wallPointStartRef.current?.resetSignal === wallPointResetSignal
          ? wallPointStartRef.current.point
          : null;

      if (!startPoint) {
        wallPointStartRef.current = { point: clickedPoint, resetSignal: wallPointResetSignal };
        setWallPointPreviewState({ start: clickedPoint, end: clickedPoint, resetSignal: wallPointResetSignal });
        return;
      }

      const dx = clickedPoint.x - startPoint.x;
      const dz = clickedPoint.y - startPoint.y;
      const length = Math.sqrt(dx * dx + dz * dz);

      if (length < MIN_WALL_HALF_EXTENT * 2) {
        setWallPointPreviewState({ start: startPoint, end: clickedPoint, resetSignal: wallPointResetSignal });
        return;
      }

      // Default wall height matches addWall in sceneEditorStore — tall enough
      // that a subsequent default opening (full-height minus a thin lintel)
      // clears the character sprite's worst-case height.
      const halfHeight = 4;
      const halfThickness = 0.25;
      const centerX = (startPoint.x + clickedPoint.x) / 2;
      const centerZ = (startPoint.y + clickedPoint.y) / 2;
      const rotationY = -Math.atan2(dz, dx);

      addWallWithData?.({
        position: [centerX, ground.y + halfHeight, centerZ],
        rotationY,
        halfSize: [Math.max(MIN_WALL_HALF_EXTENT, length / 2), halfHeight, halfThickness],
      });

      wallPointStartRef.current = { point: clickedPoint, resetSignal: wallPointResetSignal };
      setWallPointPreviewState({ start: clickedPoint, end: clickedPoint, resetSignal: wallPointResetSignal });
      return;
    }

    if (disableClickToMove) return;

    const clamped = clampToPlayableArea(x, z);
    const body = characterBodyRef.current;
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
      // Solo los muros que existen ahora (`when`): la puerta reparada abre su hueco.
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
  }, [addWallWithData, clampToPlayableArea, debug, disableClickToMove, getEffectiveClickGoal, ground.y, onRuntimeEvent, playableBounds, playerSpawn, setRoute, wallPointResetSignal, wallToolMode]);

  const stopWallInteraction = useCallback(() => {
    wallInteractionRef.current = null;
  }, []);

  const handleStartWallMove = useCallback((index: number, pointX: number, pointZ: number) => {
    const wall = useSceneStore.getState().scene.walls[index];
    if (!wall) return;
    wallInteractionRef.current = {
      mode: "move",
      index,
      offsetX: pointX - wall.position[0],
      offsetZ: pointZ - wall.position[2],
    };
  }, []);

  const handleStartWallResize = useCallback((index: number, handle: WallResizeHandle) => {
    onSelectWall?.(index);
    wallInteractionRef.current = {
      mode: "resize",
      index,
      handle,
    };
  }, [onSelectWall]);

  const handleHoverWorld = useCallback((x: number, z: number) => {
    const interaction = wallInteractionRef.current;
    if (!interaction) return;
    if (!updateSelectedWall) return;

    // Read the wall via the interaction's own index — NOT the DI
    // `selectedWallIndex` prop. The latter is captured by closure and lags
    // behind the store by one render cycle, so the very first `onPointerMove`
    // after a click sees the stale value `null` and the drag never starts.
    const sceneState = useSceneStore.getState();
    const wall = sceneState.scene.walls[interaction.index];
    if (!wall) return;

    if (interaction.mode === "move") {
      const nextX = x - interaction.offsetX;
      const nextZ = z - interaction.offsetZ;
      updateSelectedWall((prev) => ({
        ...prev,
        position: [nextX, prev.position[1], nextZ],
      }));
      return;
    }

    // resize: project the cursor onto the wall's local X (length) or Z (thickness)
    // axis, halve the resulting distance from the wall's center, and clamp to
    // a sane minimum. The wall's center stays fixed during resize.
    const rotationY = wall.rotationY ?? 0;
    const { axisX, axisZ } = getWallAxes(rotationY);
    const projX = projectDistance(wall.position[0], wall.position[2], x, z, axisX);
    const projZ = projectDistance(wall.position[0], wall.position[2], x, z, axisZ);

    updateSelectedWall((prev) => {
      const halfSize = [...prev.halfSize] as [number, number, number];
      switch (interaction.handle) {
        case "x+":
          halfSize[0] = Math.max(MIN_WALL_HALF_EXTENT, projX);
          break;
        case "x-":
          halfSize[0] = Math.max(MIN_WALL_HALF_EXTENT, -projX);
          break;
        case "z+":
          halfSize[2] = Math.max(MIN_WALL_HALF_EXTENT, projZ);
          break;
        case "z-":
          halfSize[2] = Math.max(MIN_WALL_HALF_EXTENT, -projZ);
          break;
      }
      return { ...prev, halfSize };
    });
  }, [updateSelectedWall]);

  const handleHoverPointWallTool = useCallback((x: number, z: number) => {
    if (!debug || wallToolMode !== "points") return;
    const startPoint =
      wallPointStartRef.current?.resetSignal === wallPointResetSignal
        ? wallPointStartRef.current.point
        : null;
    if (!startPoint) return;
    const clamped = clampToPlayableArea(x, z);
    setWallPointPreviewState({
      start: startPoint,
      end: new Vector2(clamped.x, clamped.z),
      resetSignal: wallPointResetSignal,
    });
  }, [clampToPlayableArea, debug, wallPointResetSignal, wallToolMode]);

  const characterClips = useMemo(
    () =>
      character
        ? resolveCharacterSprites(character)
        : GAME_CHARACTER_SPRITES[activeCharacter],
    [character, activeCharacter],
  );
  const characterAnimations = useMemo(
    () =>
      character
        ? listCharacterAnimations(character)
        : [...Object.values(characterClips), DAVE_IDLE_SPEAKING],
    [character, characterClips],
  );
  const speakingFrames = useMemo(
    () => (character ? speakingBaseFrames(character) : undefined),
    [character],
  );
  const speakingSurface = useMemo(() => character ? toSpriteAnimation(character.speaking ?? character.clips.idle) : undefined, [character]);
  const characterSize = character?.size ?? DEFAULT_CHARACTER_SIZE;
  const spriteMinScale = characterSize[0];
  // Reposo por dirección (`stand`): se para mirando hacia donde andaba; sin él, el `idle` de siempre.
  const standClips = useMemo(() => (character ? resolveStandSprites(character) : {}), [character]);
  const restClip = useCallback(
    (facing: NpcFacing) => (holdingRef.current ? heldRestClip(characterClips, facing) : standClips[facing] ?? characterClips.idle),
    [characterClips, standClips],
  );
  // `speechVisible` llega desde fuera del lienzo, un fotograma tarde: al callarse se vería aún la pose de hablar.
  const talking = useDialogStore((s) => s.visible) && speechVisible;
  // `act.animate("player", ...)`: el clip de acción manda mientras suena.
  const actionClip = useActionClip("player", character);
  const actionClipRef = useRef(actionClip);
  actionClipRef.current = actionClip;
  // Hablar mirando a la última dirección (`speakingByDirection`); sin clip para ella, el `speaking` de siempre.
  const speakingFor = useCallback(
    (facing: NpcFacing) => {
      const directional = character?.speakingByDirection?.[facing];
      if (!directional) return { frames: speakingFrames, surface: speakingSurface };
      return { frames: directional.frames, surface: toSpriteAnimation(directional) };
    },
    [character, speakingFrames, speakingSurface],
  );
  const activeAnimation = useMemo(
    () =>
      actionClip
        ? actionClip
        // Quien no tiene pose de hablar sigue como estaba, mirando a donde miraba.
        : talking && action === "idle" && !(standClips[lastFacingRef.current] && !character?.speaking && !character?.speakingByDirection?.[lastFacingRef.current])
        ? (() => {
            const { frames, surface } = speakingFor(lastFacingRef.current);
            return buildSpeakingAnimation(speechTrigger, speechCharsPerSecond, frames, surface);
          })()
        : action === "idle"
          ? restClip(lastFacingRef.current)
          : characterClips[action],
    // `holding` y `faceOrder` vuelven a elegir el reposo (restClip lo lee de su ref).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [actionClip, talking, action, standClips, character, holding, faceOrder, characterClips, restClip, speechTrigger, speechCharsPerSecond, speakingFor],
  );

  // Donde `setScene` dejo al jugador al entrar en la escena (el `spawnPosition` de la
  // transicion, si lo trae). Se anota en el mismo `set`: el efecto de abajo corre despues
  // y para entonces un frame puede haber publicado aun la posicion de la escena anterior.
  const sceneEntryRef = useRef<{ sceneId: string; position: [number, number, number] } | null>(null);
  useEffect(
    () =>
      useSceneStore.subscribe((state, prev) => {
        if (state.sceneId !== prev.sceneId) {
          sceneEntryRef.current = { sceneId: state.sceneId, position: [...state.playerPosition] };
        } else if (state.placement && state.placement !== prev.placement) {
          // Un guion lo recoloca nada más entrar, antes de que la escena esté montada: entra ahí.
          sceneEntryRef.current = { sceneId: state.sceneId, position: [...state.placement] };
        }
      }),
    [],
  );

  useEffect(() => {
    const body = characterBodyRef.current;
    if (!body) return;
    const reason = resolvePlayerResetReason(lastResetRef.current, sceneId, respawnSignal);
    // El efecto vuelve a correr sin cambios cuando un Suspense oculta y reaparece el runtime.
    if (!reason) return;
    const entry = sceneEntryRef.current;
    const { scene, placement, playerPosition } = useSceneStore.getState();
    const spawn = resolvePlayerResetPosition(
      reason,
      reason === "respawn" && placement ? placement : scene.playerSpawn,
      // Al montar no se ha visto el cambio de escena: vale la posición del store (la de la partida, si se ha cargado una).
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
  }, [cancelTarget, clearPressedKeys, sceneId, respawnSignal, setPlayerPosition]);

  // Pisar una zona con guion corta el paseo que se había pedido con un clic.
  useEffect(() => getGameRuntime()?.on("ground:areaEntered", ({ interrupts }) => { if (interrupts) cancelTarget(); }), [cancelTarget]);

  useEffect(() => {
    window.addEventListener("pointerup", stopWallInteraction);
    return () => {
      window.removeEventListener("pointerup", stopWallInteraction);
    };
  }, [stopWallInteraction]);

  useFrame((_, delta) => {
    const body = characterBodyRef.current;

    // Mientras Suspense carga otra versión del personaje, puede seguir activo el callback
    // de la sala anterior. Sus límites no deben recortar la aparición de la sala nueva.
    if (!body || useSceneStore.getState().sceneId !== sceneId || lastResetRef.current?.sceneId !== sceneId) {
      return;
    }

    // Suspense puede retirar el colisionador del suelo mientras carga otra hoja. La
    // aventura sigue siendo un plano 2.5D: mantener el mínimo del centro del cuerpo
    // que usa sceneAuthoring, sin alterar posiciones elevadas.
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
    // Con `inputLocked` (guion con lockInput) teclado y joystick se ignoran.
    const inputLocked = getInputLockState().inputLocked;
    const { moveLeft, moveRight, moveUp, moveDown } = keyboardMovement;
    const anyKeyPressed = keyboardMovement.anyKeyPressed && !inputLocked;

    const pad = gamepadWalk(), rawJoystick = pad.active ? pad : getMobileInput();
    const joystick = inputLocked ? { ...rawJoystick, active: false } : rawJoystick;
    // Block input during walk animation
    const inputBlocked = isWalking;
    // Cruzar una puerta andando (`walkInto`) la usa como un clic; mientras dura su guion, el joystick no mueve.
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
    let autoMoveRemaining: { x: number; z: number } | null = null;
    // Sin avance automático en este fotograma (teclado, joystick, bloqueado), la física no limita nada.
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
      // Hacia el próximo punto de la ruta, no hacia su final: en un rodeo miran a sitios distintos.
      const [dx, dz] = walkHeading(playerWalkingState.pathPoints, animatedPosition);
      // Al llegar, el cuerpo se pasa un poco del objetivo y el residuo cambiaría la dirección en el último
      // fotograma (y con ella hacia dónde se queda mirando): cerca del destino se mantiene la que traía.
      // Tampoco se gira si se le manda a donde ya está: se vería un instante mirando a otro lado.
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
      currentActionRef.current = nextAction;
      if (nextAction !== "idle") lastFacingRef.current = nextAction;
      setAction(nextAction);
    }

    const [speed, depthSpeed] = ground.walkSpeed ?? WALK_SPEED;
    const currentVelocity = body.linvel();
    const targetVelocity = {
      x: horizontal * speed,
      y: currentVelocity.y,
      z: vertical * depthSpeed,
    };
    // Siguiendo una ruta, en línea recta hasta su próximo punto: con una velocidad por eje llegaría antes en uno que en
    // otro y trazaría un codo.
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
    // Un guion puede sacarlo del encuadre o hacerlo entrar desde fuera: los límites son para quien juega.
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

    const spriteScale = sceneSpriteScale(depthScale, safePosition.z, characterSize, safePosition.x);
    if (meshRef.current) {
      // El reposo con objeto en la mano usa el clip de la última dirección (y su espejo).
      const shownClip = actionClipRef.current ?? (action === "idle" ? restClip(lastFacingRef.current) : characterClips[action]);
      const flipX = shownClip?.flipX ? -1 : 1;
      meshRef.current.scale.set(spriteScale * flipX, spriteScale, 1);
      meshRef.current.position.y = spriteScale - 0.95;
      // Con planos ordenados por los pies (`baseZ`), el jugador se pinta en el orden de su z.
      meshRef.current.renderOrder = actorRenderOrder(useSceneStore.getState().scene, safePosition.z);
    }

    // The player sprite plane is `planeHeight=2` units tall, scaled by
    // `spriteScale` and offset to keep its feet at local Y=-0.95. Match the
    // physics collider to that exact box so the player can't slip through
    // openings that visually wouldn't let them past.
    //   bottom (local Y) = -0.95   (foot, fixed)
    //   top    (local Y) =  2 * spriteScale - 0.95
    //   halfY  = spriteScale
    //   center = spriteScale - 0.95
    body.setBox({ halfSize: [0.55, spriteScale, 0.18], position: [0, spriteScale - 0.95, 0] });
    if (colliderWireframeRef.current) {
      colliderWireframeRef.current.scale.set(1, spriteScale, 1);
      colliderWireframeRef.current.position.y = spriteScale - 0.95;
    }

    // Persist velocity and position for next-frame wall-slide detection.
    // Reading linvel() here returns the velocity we set above (after all
    // in-frame corrections: wall-slide zeroing, boundary clamping, stuck reset).
    const finalLinvel = body.linvel();
    prevBodyVelSetRef.current = { vx: finalLinvel.x, vz: finalLinvel.z };
    prevBodyPositionRef.current = { x: safePosition.x, z: safePosition.z };
  }, FRAME_PHASE.movement);

  const renderScale = sceneSpriteScale(depthScale, renderPosition[2], characterSize, renderPosition[0]);
  const wallPointPreview =
    debug && wallToolMode === "points" && wallPointPreviewState?.resetSignal === wallPointResetSignal
      ? wallPointPreviewState
      : null;

  return (
    <>
      <SceneGround
        onClickWorld={handleClickWorld}
        onHoverWorld={
          debug
            ? (x, z) => {
              handleHoverWorld(x, z);
              handleHoverPointWallTool(x, z);
            }
            : undefined
        }
        debug={debug && showDebugGround}
        depthNearZ={DEPTH_NEAR_Z}
        depthFarZ={DEPTH_FAR_Z}
      />
      <SceneWalls
        debug={debug && showDebugWalls}
        opacityMode={wallOpacityMode}
        interactionsEnabled={wallInteractionsEnabled}
        onStartWallMove={handleStartWallMove}
        onStartWallResize={handleStartWallResize}
        selectedWallIndex={selectedWallIndex}
        onSelectWall={onSelectWall}
      />
      {debug && wallToolMode === "points" && (
        <SceneWallPointPreview preview={wallPointPreview} groundY={ground.y} />
      )}
      <Actor bodyRef={characterBodyRef} position={renderPosition} box={{ halfSize: [0.55, renderScale, 0.18], position: [0, renderScale - 0.95, 0] }}>
        {debug && showPlayerCollider && (
          // box base height = 2; the useFrame above scales Y to `spriteScale`
          // and offsets Y position so the wireframe exactly mirrors the
          // physics collider (whose halfY is also set to `spriteScale`).
          <mesh ref={colliderWireframeRef} raycast={() => null}>
            <boxGeometry args={[1.1, 2, 0.36]} />
            <meshBasicMaterial color="#00ffff" wireframe transparent opacity={0.85} />
          </mesh>
        )}
        <group ref={drawnRef}>
          {character?.model ? (
            <group position={[0, -0.95, 0]}>
              <CharacterModel character={character} target="player" moving={action !== "idle"} facing={lastFacingRef.current} speaking={talking} scale={renderScale} />
            </group>
          ) : (
            <CharacterSprite
              ref={spriteRef}
              meshRef={meshRef}
              animation={activeAnimation}
              preloadAnimations={characterAnimations}
              scale={[spriteMinScale, spriteMinScale, 1]}
              isPaused={false}
            />
          )}
        </group>
        {heldItem && (
          <Suspense fallback={null}>
            <HeldItem config={heldItem} meshRef={meshRef} getFacing={getFacing} quality={lightingQuality} />
          </Suspense>
        )}
        {heldItem && (
            <LensFlare quality={lightingQuality} occluder={meshRef} />
        )}
        <RuntimeLightHalos meshRef={meshRef} quality={lightingQuality} />
        <SpriteShadows meshRef={meshRef} getFeet={getPlayerFeet} quality={lightingQuality} ownLights />
        {/* El <Text> del bocadillo suspende mientras carga la fuente: su propio Suspense evita
            que oculte (y vuelva a montar) todo el runtime del jugador. */}
        <Suspense fallback={null}>
          <Bubble
            key={speechTrigger}
            text={speechText}
            visible={speechVisible}
            trigger={speechTrigger}
            charsPerSecond={speechCharsPerSecond}
            onDismiss={onSpeechDismiss}
            onLetterRevealed={onSpeechLetterSound}
            persistent={speechPersistent}
            onTypingDone={onSpeechTypingDone}
          />
        </Suspense>
      </Actor>
    </>
  );
}
