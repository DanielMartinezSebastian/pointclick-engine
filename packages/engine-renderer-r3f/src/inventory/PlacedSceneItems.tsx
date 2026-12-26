"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useFrame } from "@react-three/fiber";
import { Texture, type Sprite } from "three";
import { useSceneStore, type GameVec3, type PlacedSceneItem } from "@pointclick-engine/engine-core";

import { PackedTextureLoader } from "../scene/imagePacks";
import type { LightingQuality } from "../lighting/backgroundLights";
import { actorRenderOrder } from "../scene/cameraFollow";
import { PlaneAnchor } from "../scene/PlaneAnchor";
import { useSpriteFocusBlur } from "../lighting/spriteBlur";
import { useSpriteLightTint } from "../lighting/spriteTint";
import { SpriteShadows } from "../lighting/SpriteShadows";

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
  // Con luz en la escena, el item se tiñe con la luz que llega a su posicion.
  const spriteRef = useRef<Sprite | null>(null);
  const [ix, iy, iz] = item.worldPosition;
  const getPoint = useCallback((): GameVec3 => [ix, iy, iz], [ix, iy, iz]);
  useSpriteLightTint(spriteRef, getPoint, lightingQuality, undefined, "items", item.receivesLight !== false);
  useSpriteFocusBlur(spriteRef);
  // Con planos ordenados por los pies, el item se pinta en el orden de su z.
  useFrame(() => {
    if (spriteRef.current) spriteRef.current.renderOrder = actorRenderOrder(useSceneStore.getState().scene, iz);
  });

  const [texture, setTexture] = useState<Texture | null>(null);
  const [spriteAspectRatio, setSpriteAspectRatio] = useState(1);
  const collisionHalfSize = item.collisionHalfSize ?? [0.34, 0.34, 0.34];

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
        // Silenciar errores de carga para no romper la interacción del juego.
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
    <RigidBody type="fixed" colliders={false} position={item.worldPosition}>
      {item.hasCollision && <CuboidCollider args={collisionHalfSize} />}
      {/* Un item de un plano sigue a su imagen: sprite y caja de clic se desplazan con el. */}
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
    </RigidBody>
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
  /** Cuantas luces de la escena tiñen los items (solo con `lighting`). */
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

