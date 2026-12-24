"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { LinearFilter, MeshBasicMaterial, NearestFilter, PlaneGeometry, SRGBColorSpace, TextureLoader, type Mesh, type Texture } from "three";
import {
  getSceneAnimationState,
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneAnimationStore,
  useSceneStore,
  useWorldStateStore,
  visibleSprites,
  type ScenePlane,
  type SceneSprite,
} from "@pointclick-engine/engine-core";

import { planeRenderOrder } from "./cameraFollow";
import { orphanedSpriteRequests } from "./spriteLogic";

const NO_SPRITES: SceneSprite[] = [];
const UNIT_PLANE = new PlaneGeometry(1, 1);

/** Sprites de escena visibles de la escena activa; se recalcula al cambiar el estado. */
function useVisibleSprites(): SceneSprite[] {
  const sprites = useSceneStore((s) => s.scene.sprites);
  const sceneId = useSceneStore((s) => s.sceneId);
  const flags = useWorldStateStore((s) => s.flags);
  const visitedSceneIds = useWorldStateStore((s) => s.visitedSceneIds);
  const inventory = useInventoryStateStore((s) => s.slots);
  const placedItems = usePlacedItemsStateStore((s) => s.items);
  return useMemo(
    () => (sprites?.length ? visibleSprites(sprites, { flags, inventory, placedItems, sceneId, visitedSceneIds }) : NO_SPRITES),
    [sprites, flags, inventory, placedItems, sceneId, visitedSceneIds],
  );
}

/**
 * Sprites de escena (`GameScene.sprites`): objetos animados del encuadre, dentro del plano del fondo (mismo
 * encuadre de `width` x `height` que los planos) y en el orden de los pies (`baseZ`). Cada uno reproduce su
 * animación inicial y cambia a la que pida `act.animate(id, nombre)`; al acabar una sin bucle, marca la
 * petición como terminada y pasa a su `next` (o se queda en su último fotograma). No reciben clicks: lo
 * clicable va en hotspots. Con `pixelArt` en la escena, sin suavizado.
 */
export function SceneSpriteMeshes({ width, height }: { width: number; height: number }) {
  const all = useSceneStore((s) => s.scene.sprites) ?? NO_SPRITES;
  const pixelArt = useSceneStore((s) => s.scene.pixelArt) !== undefined;
  const visible = useVisibleSprites();
  const [textures, setTextures] = useState<Record<string, Texture>>({});
  // Un sprite que se oculta o se queda en la sala anterior a mitad de una animación ya no la terminará.
  const known = useRef(new Set<string>());
  useEffect(() => {
    for (const sprite of all) known.current.add(sprite.id);
    const shown = new Set(visible.map((sprite) => sprite.id));
    const release = () => {
      const { requests, finish } = getSceneAnimationState();
      for (const [id, seq] of orphanedSpriteRequests(requests, known.current, shown)) finish(id, seq);
    };
    release();
    return useSceneAnimationStore.subscribe(release);
  }, [all, visible]);

  const imageKey = all.flatMap((s) => Object.values(s.animations).flatMap((a) => a.frames.map((f) => f.image))).join("\n");
  useEffect(() => {
    const images = [...new Set(imageKey ? imageKey.split("\n") : [])];
    const loader = new TextureLoader();
    const loaded: Texture[] = [];
    let mounted = true;
    for (const image of images) {
      loader.load(image, (tex) => {
        if (!mounted) return tex.dispose();
        tex.colorSpace = SRGBColorSpace;
        tex.magFilter = pixelArt ? NearestFilter : LinearFilter;
        tex.minFilter = pixelArt ? NearestFilter : LinearFilter;
        tex.generateMipmaps = !pixelArt;
        loaded.push(tex);
        setTextures((prev) => ({ ...prev, [image]: tex }));
      }, undefined, (err) => console.warn(`SceneSpriteMeshes: texture load error (${image})`, err));
    }
    return () => {
      mounted = false;
      for (const tex of loaded) tex.dispose();
      setTextures({});
    };
  }, [imageKey, pixelArt]);

  return (
    <>
      {visible.map((sprite) => (
        <SpriteMesh key={sprite.id} sprite={sprite} index={all.indexOf(sprite)} textures={textures} width={width} height={height} />
      ))}
    </>
  );
}

function SpriteMesh({ sprite, index, textures, width, height }: {
  sprite: SceneSprite;
  index: number;
  textures: Record<string, Texture>;
  width: number;
  height: number;
}) {
  const meshRef = useRef<Mesh>(null);
  const material = useMemo(() => new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), []);
  useEffect(() => () => material.dispose(), [material]);
  const request = useSceneAnimationStore((s) => s.requests[sprite.id]);
  /** Animación en curso, cuándo empezó y la petición que la lanzó (para marcarla al acabar). */
  const playing = useRef({ name: sprite.animation, start: -1, seq: -1 });

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const now = clock.getElapsedTime();
    const state = playing.current;
    if (request && !request.done && request.seq !== state.seq && sprite.animations[request.animation]) {
      playing.current = { name: request.animation, start: now, seq: request.seq };
    } else if (request && !request.done && !sprite.animations[request.animation]) {
      getSceneAnimationState().finish(sprite.id, request.seq); // nombre que el sprite no tiene: nada que esperar
    }
    let current = playing.current;
    if (current.start < 0) current = playing.current = { ...current, start: now };
    let animation = sprite.animations[current.name] ?? sprite.animations[sprite.animation];
    // Una animación sin fotogramas oculta el sprite (p. ej. "apagado"); una petición a ella termina enseguida.
    if (!animation || animation.frames.length === 0) {
      mesh.visible = false;
      if (current.seq >= 0) getSceneAnimationState().finish(sprite.id, current.seq);
      return;
    }
    const fps = animation.fps ?? 12;
    let frameIndex = Math.floor((now - current.start) * fps);
    if (frameIndex >= animation.frames.length) {
      if (animation.loop) frameIndex %= animation.frames.length;
      else {
        if (current.seq >= 0) getSceneAnimationState().finish(sprite.id, current.seq);
        const next = animation.next && sprite.animations[animation.next] ? animation.next : undefined;
        if (next && next !== current.name) {
          playing.current = { name: next, start: now, seq: -1 };
          animation = sprite.animations[next]!;
          frameIndex = 0;
          // Una `next` sin fotogramas (p. ej. "oculto") esconde el sprite.
          if (animation.frames.length === 0) {
            mesh.visible = false;
            return;
          }
        } else frameIndex = animation.frames.length - 1;
      }
    }
    const frame = animation.frames[frameIndex]!;
    const texture = textures[frame.image];
    mesh.visible = texture !== undefined;
    if (!texture) return;
    if (material.map !== texture) {
      material.map = texture;
      material.needsUpdate = true;
    }
    const [fx, fy, fw, fh] = frame.rect;
    mesh.scale.set(fw * width, fh * height, 1);
    mesh.position.set((fx + fw / 2 - 0.5) * width, (0.5 - fy - fh / 2) * height, 0.02 + index * 0.001);
  });

  // Mismo eje de orden que los planos: con `baseZ`, justo antes que un actor en esa z.
  const renderOrder = planeRenderOrder({ id: sprite.id, depth: 0, baseZ: sprite.baseZ } as ScenePlane, index);
  return <mesh ref={meshRef} geometry={UNIT_PLANE} material={material} renderOrder={renderOrder} frustumCulled={false} raycast={() => null} visible={false} />;
}
