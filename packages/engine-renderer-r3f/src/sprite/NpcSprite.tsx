"use client";

import { Suspense, useCallback, useMemo, useRef, type ComponentType } from "react";
import type { Group, Mesh } from "three";
import { evaluateCondition, useSpeechStore, useWorldStateStore, useSceneStore, type GameSceneNpc, type GameVec3 } from "@pointclick-engine/engine-core";
import { getConditionContext, npcMotionKey, useNpcMotionStore } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";

import type { LightingQuality } from "../lighting/backgroundLights";
import { useSpriteFocusBlur } from "../lighting/spriteBlur";
import { usePhysics, type PhysicsBox } from "../physics/backend";
import { actorRenderOrder } from "../scene/cameraFollow";
import { useSpriteLightTint } from "../lighting/spriteTint";
import { SpriteShadows } from "../lighting/SpriteShadows";
import SpeechBubble, { type SpeechBubbleProps } from "../SpeechBubble";
import { CharacterModel } from "./CharacterModel";
import CharacterSprite from "./CharacterSprite";
import { DEFAULT_CHARACTER_SIZE, listCharacterAnimations, toSpriteAnimation, type CharacterDefinition } from "./character";
import { sceneSpriteScale } from "./depthScale";
import { selectNpcAnimation } from "./npcAnimation";
import { useActionClip } from "./useActionClip";
import { useNpcFollow } from "./useNpcFollow";
import { useIdleVariant } from "./useIdleVariant";

export type NpcSpeech = {
  text: string;
  trigger: number;
  charsPerSecond: number;
  onDismiss: () => void;
  persistent?: boolean;
  onTypingDone?: (trigger: number) => void;
};

export type NpcSpriteProps = {
  npc: GameSceneNpc;
  /** Character registered for `npc.characterId`; `undefined` if it is missing. */
  character: CharacterDefinition | undefined;
  /** Data of the bubble if this NPC is the one speaking. */
  speech?: NpcSpeech;
  debug?: boolean;
  /** How many lights of the scene tint the sprite (only with `lighting`). */
  lightingQuality?: LightingQuality;
  /** The host's bubble; `SpeechBubble` by default. */
  speechBubble?: ComponentType<SpeechBubbleProps>;
};

const warnedMissing = new Set<string>();

/**
 * Sprite of an NPC. `npc.position` follows the convention of `playerSpawn` (the middle of the body; the feet are at `y - 0.95`). With an unregistered
 * `characterId` it warns once on the console and only paints a volume in `debug`.
 */
export function NpcSprite({ npc, character, speech, debug = false, lightingQuality = "medium", speechBubble: Bubble = SpeechBubble }: NpcSpriteProps) {
  const missing = character === undefined;
  // Without `drawnWhen` it subscribes to nothing: it is always painted.
  const drawn = useWorldStateStore(() => npc.drawnWhen === undefined || evaluateCondition(npc.drawnWhen, getConditionContext()));
  useEffect(() => {
    if (!missing || warnedMissing.has(npc.characterId)) return;
    warnedMissing.add(npc.characterId);
    console.warn(
      `[npcs] The NPC "${npc.id}" uses the unregistered character "${npc.characterId}" (prop \`characters\` of the viewport).`,
    );
  }, [missing, npc.characterId, npc.id]);

  const size = character?.size ?? DEFAULT_CHARACTER_SIZE;
  const depthScale = useSceneStore((s) => s.scene.depthScale);
  const scale = npc.height !== undefined ? npc.height / 2 : sceneSpriteScale(depthScale, npc.position[2], size, npc.position[0]);
  // `speech` comes from outside the canvas, a frame late: on falling silent, the talking pose would still show.
  const speaking = useSpeechStore((s) => s.visible) && speech !== undefined;
  // A companion (`follow`): the group moves by itself; it walks with its clip by direction and stops looking that way.
  const groupRef = useRef<Group | null>(null);
  const motion = useNpcFollow(npc, groupRef);
  // `act.animate(npc.id, ...)`: the action clip rules while it plays.
  const actionClip = useActionClip(npc.id, character);
  const sceneId = useSceneStore((s) => s.sceneId);
  const pose = useNpcMotionStore((s) => s.actors[npcMotionKey(sceneId, npc.id)]?.animation);
  const controlledClip = useMemo(() => {
    const clip = pose && character?.actions?.[pose.name];
    return clip ? { ...toSpriteAnimation(clip), loop: false } : null;
  }, [pose, character]);
  const idleVariant = useIdleVariant(character, !speaking && !actionClip && !controlledClip && !motion.moving);
  const animation = useMemo(() => {
    if (actionClip) return actionClip;
    if (controlledClip) return controlledClip;
    if (!character) return null;
    if (idleVariant) return idleVariant;
    if (!speaking && (motion.moving || !character.idleLoop)) {
      if (motion.moving) return toSpriteAnimation(character.clips[motion.facing]);
      const stand = character.stand?.[motion.facing];
      if (stand) return toSpriteAnimation(stand);
      return selectNpcAnimation(character, motion.facing, false, 0, 28);
    }
    return selectNpcAnimation(character, character.idleLoop && !motion.moving && !speaking ? undefined : motion.facing, speaking, speech?.trigger ?? 0, speech?.charsPerSecond ?? 28);
  }, [actionClip, controlledClip, idleVariant, character, npc.follow, npc.facing, motion, speaking, speech?.trigger, speech?.charsPerSecond]);
  const preload = useMemo(() => (character ? listCharacterAnimations(character) : undefined), [character]);

  // With light in the scene, the sprite is tinted by the light that reaches its feet.
  const meshRef = useRef<Mesh | null>(null);
  const [px, py, pz] = npc.position;
  const getFeet = useCallback((): GameVec3 => [px, py - 0.95, pz], [px, py, pz]);
  useSpriteLightTint(meshRef, getFeet, lightingQuality, undefined, "characters", npc.receivesLight !== false);
  useSpriteFocusBlur(meshRef);
  // With planes sorted by the feet (`baseZ`), the NPC is painted in the order of its z.
  useFrame(() => {
    if (meshRef.current) meshRef.current.renderOrder = actorRenderOrder(useSceneStore.getState().scene, groupRef.current?.position.z ?? pz);
  });

  const centerY = scale - 0.95;
  const { Solid } = usePhysics();
  const boxes = useMemo<PhysicsBox[]>(() => [{ halfSize: [0.45, scale, 0.18], position: [0, centerY, 0] }], [scale, centerY]);
  return (
    <group ref={groupRef} position={npc.follow ? undefined : npc.position}>
      {npc.hasCollision && (
        <Solid boxes={boxes} />
      )}
      {character?.model && drawn ? (
        <group position={[0, -0.95, 0]}>
          <CharacterModel character={character} target={npc.id} moving={motion.moving} facing={motion.facing} speaking={speaking} scale={scale} />
        </group>
      ) : animation && drawn ? (
        <group position={[0, centerY, 0]}>
          <CharacterSprite
            meshRef={meshRef}
            animation={animation}
            preloadAnimations={preload}
            scale={[scale, scale, 1]}
          />
        </group>
      ) : (
        debug && (
          <mesh position={[0, centerY, 0]} raycast={() => null}>
            <boxGeometry args={[1.1, 2 * scale, 0.36]} />
            <meshBasicMaterial color="#ff00ff" wireframe />
          </mesh>
        )
      )}
      <SpriteShadows meshRef={meshRef} getFeet={getFeet} enabled={npc.castShadow !== false && animation !== null} quality={lightingQuality} />
      {speech && (
        // A Suspense of its own: the <Text> of the bubble suspends while the font loads, and must not hide the NPCs.
        <Suspense fallback={null}>
          <Bubble
            key={speech.trigger}
            text={speech.text}
            visible
            trigger={speech.trigger}
            charsPerSecond={speech.charsPerSecond}
            onDismiss={speech.onDismiss}
            persistent={speech.persistent}
            onTypingDone={speech.onTypingDone}
            anchorPosition={npc.position}
          />
        </Suspense>
      )}
    </group>
  );
}
