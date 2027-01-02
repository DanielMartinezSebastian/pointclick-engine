"use client";

// The player on the screen. This file only puts its parts together: how they move (`usePlayerMovement`), which drawing is seen (`usePlayerSprite`), the light on them
// (`usePlayerLighting`) and, in the editor, the walls that are drawn with the mouse (`useWallEditing`).
import { Suspense, useCallback, useRef } from "react";
import type { Mesh } from "three";
import { getInputLockState, useSceneStore } from "@pointclick-engine/engine-core";
import SpeechBubble from "../SpeechBubble";
import { LensFlare } from "../lighting/LensFlare";
import { RuntimeLightHalos } from "../lighting/RuntimeLightHalos";
import { SpriteShadows } from "../lighting/SpriteShadows";
import { usePhysics, type PhysicsBody } from "../physics/backend";
import { SceneGround } from "../scene/SceneGround";
import { SceneWallPointPreview } from "../scene/SceneWallPointPreview";
import { SceneWalls } from "../scene/SceneWalls";
import { CharacterModel } from "./CharacterModel";
import CharacterSprite from "./CharacterSprite";
import { DEPTH_FAR_Z, DEPTH_NEAR_Z, sceneSpriteScale } from "./depthScale";
import { HeldItem } from "./HeldItem";
import type { PlayerRuntimeProps } from "./player/playerProps";
import { usePlayerLighting } from "./player/usePlayerLighting";
import { usePlayerMovement } from "./player/usePlayerMovement";
import { usePlayerSprite } from "./player/usePlayerSprite";
import { useWallEditing } from "./player/useWallEditing";

export { walkHeading } from "./player/heading";
export type { PlayerRuntimeProps } from "./player/playerProps";

export function PlayerRuntime(props: PlayerRuntimeProps) {
  const {
    character, debug, showDebugGround, showDebugWalls, showPlayerCollider = false, wallOpacityMode = "wireframe", wallInteractionsEnabled = true, wallToolMode, wallPointResetSignal,
    speechText, speechVisible, speechTrigger, speechCharsPerSecond, onSpeechLetterSound, speechPersistent, onSpeechTypingDone, speechBubble: Bubble = SpeechBubble, onSpeechDismiss,
    addWallWithData, selectedWallIndex = null, onSelectWall, updateSelectedWall, lightingQuality = "medium", heldItem,
  } = props;
  const meshRef = useRef<Mesh>(null), bodyRef = useRef<PhysicsBody>(null), colliderWireframeRef = useRef<Mesh>(null), { Actor } = usePhysics();
  const ground = useSceneStore((s) => s.scene.ground), depthScale = useSceneStore((s) => s.scene.depthScale);
  const sprite = usePlayerSprite({ meshRef, ...props }), { characterSize } = sprite;

  const { renderPosition, walkTo, clampToPlayableArea, running } = usePlayerMovement({
    bodyRef, currentActionRef: sprite.currentActionRef, turn: sprite.turn, ...props,
    onStep: (body, position) => {
      const spriteScale = sceneSpriteScale(depthScale, position.z, characterSize, position.x);
      sprite.settle(spriteScale, position.z);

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
    },
  });
  const getPlayerFeet = usePlayerLighting({ meshRef, bodyRef, actionRef: sprite.currentActionRef, lightingQuality });
  const walls = useWallEditing({ debug, wallToolMode, wallPointResetSignal, groundY: ground.y, clampToPlayableArea, addWallWithData, onSelectWall, updateSelectedWall });

  const { drawing, isDragging, placePoint } = walls;
  const onClickWorld = useCallback((x: number, z: number, y: number) => {
    if (isDragging()) return;
    if (drawing) placePoint(x, z);
    // A script with `lockInput` blocks walking with a click (not the tool of the editor).
    else if (!getInputLockState().inputLocked) walkTo(x, z, y);
  }, [drawing, isDragging, placePoint, walkTo]);

  const renderScale = sceneSpriteScale(depthScale, renderPosition[2], characterSize, renderPosition[0]);
  return (
    <>
      <SceneGround
        onClickWorld={onClickWorld}
        onHoverWorld={debug ? walls.hover : undefined}
        debug={debug && showDebugGround}
        depthNearZ={DEPTH_NEAR_Z}
        depthFarZ={DEPTH_FAR_Z}
      />
      <SceneWalls
        debug={debug && showDebugWalls}
        opacityMode={wallOpacityMode}
        interactionsEnabled={wallInteractionsEnabled}
        onStartWallMove={walls.startMove}
        onStartWallResize={walls.startResize}
        selectedWallIndex={selectedWallIndex}
        onSelectWall={onSelectWall}
      />
      {drawing && (
        <SceneWallPointPreview preview={walls.preview} groundY={ground.y} />
      )}
      <Actor bodyRef={bodyRef} position={renderPosition} box={{ halfSize: [0.55, renderScale, 0.18], position: [0, renderScale - 0.95, 0] }}>
        {debug && showPlayerCollider && (
          // box base height = 2; the useFrame above scales Y to `spriteScale`
          // and offsets Y position so the wireframe exactly mirrors the
          // physics collider (whose halfY is also set to `spriteScale`).
          <mesh ref={colliderWireframeRef} raycast={() => null}>
            <boxGeometry args={[1.1, 2, 0.36]} />
            <meshBasicMaterial color="#00ffff" wireframe transparent opacity={0.85} />
          </mesh>
        )}
        <group ref={sprite.drawnRef}>
          {character?.model ? (
            <group position={[0, -0.95, 0]}>
              <CharacterModel character={character} target="player" moving={sprite.action !== "idle"} running={running} facing={sprite.facingRef.current} speaking={sprite.talking} scale={renderScale} />
            </group>
          ) : (
            <CharacterSprite
              meshRef={meshRef}
              animation={sprite.activeAnimation}
              preloadAnimations={sprite.characterAnimations}
              scale={[sprite.spriteMinScale, sprite.spriteMinScale, 1]}
              isPaused={false}
            />
          )}
        </group>
        {heldItem && (
          <Suspense fallback={null}>
            <HeldItem config={heldItem} meshRef={meshRef} getFacing={sprite.getFacing} quality={lightingQuality} />
          </Suspense>
        )}
        {heldItem && (
            <LensFlare quality={lightingQuality} occluder={meshRef} />
        )}
        <RuntimeLightHalos meshRef={meshRef} quality={lightingQuality} />
        <SpriteShadows meshRef={meshRef} getFeet={getPlayerFeet} quality={lightingQuality} ownLights />
        {/*
         * The <Text> of the bubble suspends while its font loads: a Suspense of its own keeps it from hiding (and mounting again) the whole runtime
         * of the player.
         */}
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
