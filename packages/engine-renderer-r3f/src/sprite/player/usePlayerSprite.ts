"use client";

import { useCallback, useMemo, useRef, useState, type RefObject } from "react";
import type { Group, Mesh } from "three";
import { evaluateCondition, useDialogStore, useSceneStore, type NpcFacing } from "@pointclick-engine/engine-core";
import { getConditionContext, getSceneAnimationState, useSceneAnimationStore } from "@pointclick-engine/engine-core/advanced";
import { useFrame } from "../../game";
import { actorRenderOrder } from "../../scene/cameraFollow";
import { posedAway } from "../../scene/poseRelay";
import { DEFAULT_CHARACTER_SIZE, listCharacterAnimations, resolveCharacterSprites, resolveStandSprites, speakingBaseFrames, toSpriteAnimation } from "../character";
import { DAVE_IDLE_SPEAKING, GAME_CHARACTER_SPRITES } from "../clips";
import { buildSpeakingAnimation } from "../speakingAnimation";
import { useActionClip } from "../useActionClip";
import { heldRestClip, type MovementAction } from "./heading";
import type { PlayerRuntimeProps } from "./playerProps";

/** Which drawing of the player is seen: walking, at rest looking somewhere, talking, with something in the hand or in an action of a script. */
export function usePlayerSprite({ meshRef, character, activeCharacter, heldItem, speechVisible, speechTrigger, speechCharsPerSecond }: { meshRef: RefObject<Mesh | null> } & Pick<PlayerRuntimeProps, "character" | "activeCharacter" | "heldItem" | "speechVisible" | "speechTrigger" | "speechCharsPerSecond">) {
  const currentActionRef = useRef<MovementAction>("idle");
  // Where they were last looking: the object in the hand is drawn with that view and, at rest, the character stays on the first frame of that
  // direction (the hand of the still pose is not where that of walking is).
  const lastFacingRef = useRef<NpcFacing>("south");
  // `act.face` (and `approachFacing`): they turn and stay standing, looking that way. Applied on render (before the resting clip is chosen), once per
  // order.
  const faceOrder = useSceneAnimationStore((s) => s.face);
  /** A scene draws them by hand (`setPoses`). */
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
  const [action, setAction] = useState<MovementAction>("idle");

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
  // Rest by direction (`stand`): they stop looking where they were walking; without it, the usual `idle`.
  const standClips = useMemo(() => (character ? resolveStandSprites(character) : {}), [character]);
  const restClip = useCallback(
    (facing: NpcFacing) => (holdingRef.current ? heldRestClip(characterClips, facing) : standClips[facing] ?? characterClips.idle),
    [characterClips, standClips],
  );
  // `speechVisible` comes from outside the canvas, a frame late: on falling silent, the talking pose would still show.
  const talking = useDialogStore((s) => s.visible) && speechVisible;
  // `act.animate("player", ...)`: the action clip rules while it plays.
  const actionClip = useActionClip("player", character);
  const actionClipRef = useRef(actionClip);
  actionClipRef.current = actionClip;
  // Talking while looking in the last direction (`speakingByDirection`); without a clip for it, the usual `speaking`.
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
        // Whoever has no talking pose stays as they were, looking where they looked.
        : talking && action === "idle" && !(standClips[lastFacingRef.current] && !character?.speaking && !character?.speakingByDirection?.[lastFacingRef.current])
        ? (() => {
            const { frames, surface } = speakingFor(lastFacingRef.current);
            return buildSpeakingAnimation(speechTrigger, speechCharsPerSecond, frames, surface);
          })()
        : action === "idle"
          ? restClip(lastFacingRef.current)
          : characterClips[action],
    // `holding` and `faceOrder` choose the resting clip again (restClip reads it from its ref).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [actionClip, talking, action, standClips, character, holding, faceOrder, characterClips, restClip, speechTrigger, speechCharsPerSecond, speakingFor],
  );

  /** At the end of each step: its size and its place among the others, for the z where the feet are. */
  const settle = (spriteScale: number, z: number) => {
    if (meshRef.current) {
      // Resting with an object in the hand uses the clip of the last direction (mirrored if it is).
      const shownClip = actionClipRef.current ?? (action === "idle" ? restClip(lastFacingRef.current) : characterClips[action]);
      const flipX = shownClip?.flipX ? -1 : 1;
      meshRef.current.scale.set(spriteScale * flipX, spriteScale, 1);
      meshRef.current.position.y = spriteScale - 0.95;
      // With planes sorted by the feet (`baseZ`), the player is painted in the order of their z.
      meshRef.current.renderOrder = actorRenderOrder(useSceneStore.getState().scene, z);
    }
  };
  /** The step says which way they go now. */
  const turn = useCallback((next: MovementAction) => {
    currentActionRef.current = next;
    if (next !== "idle") lastFacingRef.current = next;
    setAction(next);
  }, []);
  return { action, currentActionRef, turn, settle, drawnRef, facingRef: lastFacingRef, getFacing, characterSize, characterAnimations, spriteMinScale, talking, activeAnimation };
}
