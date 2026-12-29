"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Texture, type Sprite } from "three";
import { useSceneStore, type GameVec3, type PlacedSceneItem } from "@pointclick-engine/engine-core";
import { useEffect, useFrame } from "../game";

import { usePhysics } from "../physics/backend";
import { PackedTextureLoader } from "../scene/imagePacks";
import type { LightingQuality } from "../lighting/backgroundLights";
import { actorRenderOrder } from "../scene/cameraFollow";
import { PlaneAnchor } from "../scene/PlaneAnchor";
import { useSpriteFocusBlur } from "../lighting/spriteBlur";
import { useSpriteLightTint } from "../lighting/spriteTint";
import { SpriteShadows } from "../lighting/SpriteShadows";

const DEFAULT_COLLISION: GameVec3 = [0.34, 0.34, 0.34];

function PlacedSceneItemMesh({
  item,
  onPickup,
  onInteract,
  canPickup,
  lightingQuality,
}: {
  item: PlacedSceneItem;
  onPickup: (item: PlacedSceneItem) => void;
  onInteract?: (item: PlacedSceneItem) => void;
  canPickup: boolean;
  lightingQuality?: LightingQuality;
}) {
  // With light in the scene, the item is tinted by the light that reaches its position.
  const spriteRef = useRef<Sprite | null>(null);
  const [ix, iy, iz] = item.worldPosition;
  const getPoint = useCallback((): GameVec3 => [ix, iy, iz], [ix, iy, iz]);
  useSpriteLightTint(spriteRef, getPoint, lightingQuality, undefined, "items", item.receivesLight !== false);
  useSpriteFocusBlur(spriteRef);
  // With planes sorted by the feet, the item is painted in the order of its z.
  useFrame(() => {
    if (spriteRef.current) spriteRef.current.renderOrder = actorRenderOrder(useSceneStore.getState().scene, iz);
  });

  const [texture, setTexture] = useState<Texture | null>(null);
  const [spriteAspectRatio, setSpriteAspectRatio] = useState(1);
  const { Solid } = usePhysics();
  const boxes = useMemo(() => (item.hasCollision ? [{ halfSize: item.collisionHalfSize ?? DEFAULT_COLLISION }] : []), [item.hasCollision, item.collisionHalfSize]);

  useEffect(() => {
    let mounted = true;
    const loader = new PackedTextureLoader();
    let loadedTexture: Texture | null = null;

    loader.load(
      item.spriteUrl,
      (nextTexture) => {
        if (!mounted) {
          nextTexture.dispose();
          return;
        }

        loadedTexture = nextTexture;
          const image = nextTexture.image as { width?: number; height?: number } | undefined;
          const width = image?.width ?? 1;
          const height = image?.height ?? 1;
          setSpriteAspectRatio(height > 0 ? width / height : 1);
        setTexture(nextTexture);
      },
      undefined,
      () => {
        // Loading errors are silenced so as not to break the interaction of the game.
      },
    );

    return () => {
      mounted = false;
      if (loadedTexture) {
        loadedTexture.dispose();
      }
    };
  }, [item.spriteUrl]);

  return (
    <Solid position={item.worldPosition} boxes={boxes}>
      {/* An item of a plane follows its image: sprite and click box shift with it. */}
      <PlaneAnchor plane={item.plane}>
      <mesh
        onPointerDown={(event) => {
          event.stopPropagation();
          if (canPickup) {
            onPickup(item);
          } else if (onInteract) {
            onInteract(item);
          }
        }}
      >
        <boxGeometry args={[1.6, 1.6, 1.6]} />
        <meshBasicMaterial transparent opacity={0.01} depthWrite={false} colorWrite={false} />
      </mesh>
      {texture && (
        <sprite ref={spriteRef} scale={[1.35 * spriteAspectRatio, 1.35, 1]}>
          <spriteMaterial map={texture} transparent />
        </sprite>
      )}
      {texture && <SpriteShadows meshRef={spriteRef as never} getFeet={getPoint} enabled={item.castShadow === true} quality={lightingQuality} target="items" />}
      </PlaneAnchor>
    </Solid>
  );
}

export function PlacedSceneItems({
  items,
  onPickup,
  onInteract,
  canPickup,
  lightingQuality,
}: {
  items: PlacedSceneItem[];
  onPickup: (item: PlacedSceneItem) => void;
  onInteract?: (item: PlacedSceneItem) => void;
  canPickup: boolean;
  /** How many lights of the scene tint the items (only with `lighting`). */
  lightingQuality?: LightingQuality;
}) {
  return (
    <>
      {items.map((item) => (
        <PlacedSceneItemMesh
          key={item.id}
          item={item}
          onPickup={onPickup}
          onInteract={onInteract}
          canPickup={canPickup}
          lightingQuality={lightingQuality}
        />
      ))}
    </>
  );
}

