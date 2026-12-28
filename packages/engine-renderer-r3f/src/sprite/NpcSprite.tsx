"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, type ComponentType } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Mesh } from "three";
import { evaluateCondition, useDialogStore, useWorldStateStore, useSceneStore, type GameSceneNpc, type GameVec3 } from "@pointclick-engine/engine-core";
import { getConditionContext, npcMotionKey, useNpcMotionStore } from "@pointclick-engine/engine-core/advanced";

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
  /** Personaje registrado para `npc.characterId`; `undefined` si falta. */
  character: CharacterDefinition | undefined;
  /** Datos del bocadillo si este NPC es quien habla. */
  speech?: NpcSpeech;
  debug?: boolean;
  /** Cuantas luces de la escena tiñen el sprite (solo con `lighting`). */
  lightingQuality?: LightingQuality;
  /** Bocadillo del host; por defecto, `SpeechBubble`. */
  speechBubble?: ComponentType<SpeechBubbleProps>;
};

const warnedMissing = new Set<string>();

/**
 * Sprite de un NPC. `npc.position` usa la convencion de `playerSpawn` (centro del cuerpo;
 * los pies quedan en `y - 0.95`). Con un `characterId` sin registrar avisa una vez por consola
 * y solo pinta un volumen en `debug`.
 */
export function NpcSprite({ npc, character, speech, debug = false, lightingQuality = "medium", speechBubble: Bubble = SpeechBubble }: NpcSpriteProps) {
  const missing = character === undefined;
  // Sin `drawnWhen` no se suscribe a nada: siempre se pinta.
  const drawn = useWorldStateStore(() => npc.drawnWhen === undefined || evaluateCondition(npc.drawnWhen, getConditionContext()));
  useEffect(() => {
    if (!missing || warnedMissing.has(npc.characterId)) return;
    warnedMissing.add(npc.characterId);
    console.warn(
      `[npcs] El NPC "${npc.id}" usa el personaje no registrado "${npc.characterId}" (prop \`characters\` del viewport).`,
    );
  }, [missing, npc.characterId, npc.id]);

  const size = character?.size ?? DEFAULT_CHARACTER_SIZE;
  const depthScale = useSceneStore((s) => s.scene.depthScale);
  const scale = npc.height !== undefined ? npc.height / 2 : sceneSpriteScale(depthScale, npc.position[2], size, npc.position[0]);
  // `speech` llega desde fuera del lienzo, un fotograma tarde: al callarse se vería aún la pose de hablar.
  const speaking = useDialogStore((s) => s.visible) && speech !== undefined;
  // Acompañante (`follow`): el grupo se mueve solo; anda con su clip de dirección y se para mirando hacia allí.
  const groupRef = useRef<Group | null>(null);
  const motion = useNpcFollow(npc, groupRef);
  // `act.animate(npc.id, ...)`: el clip de acción manda mientras suena.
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

  // Con luz en la escena, el sprite se tiñe con la luz que llega a sus pies.
  const meshRef = useRef<Mesh | null>(null);
  const [px, py, pz] = npc.position;
  const getFeet = useCallback((): GameVec3 => [px, py - 0.95, pz], [px, py, pz]);
  useSpriteLightTint(meshRef, getFeet, lightingQuality, undefined, "characters", npc.receivesLight !== false);
  useSpriteFocusBlur(meshRef);
  // Con planos ordenados por los pies (`baseZ`), el NPC se pinta en el orden de su z.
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
        // Suspense propio: el <Text> del bocadillo suspende al cargar la fuente y no debe ocultar
        // los NPCs.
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
