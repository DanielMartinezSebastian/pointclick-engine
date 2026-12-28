"use client";

import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DoubleSide, LinearFilter, MeshBasicMaterial, NearestFilter, PlaneGeometry, SRGBColorSpace, type Mesh, type Texture } from "three";
import {
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  type ScenePlane,
  type SceneSprite,
  type SpritePose,
} from "@pointclick-engine/engine-core";
import {
  getSceneAnimationState,
  useSceneAnimationStore,
  visibleSprites,
} from "@pointclick-engine/engine-core/advanced";

import { setSpriteTone } from "../lighting/spriteTone";
import { PackedTextureLoader } from "./imagePacks";
import { planeRenderOrder } from "./cameraFollow";
import { posedAway, poseGone, poseShown } from "./poseRelay";
import { releaseHiddenSprites } from "./spriteLogic";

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
    const release = () => releaseHiddenSprites(known.current);
    release();
    return useSceneAnimationStore.subscribe(release);
  }, [all, visible]);

  const imageKey = all.flatMap((s) => Object.values(s.animations).flatMap((a) => a.frames.map((f) => f.image))).join("\n");
  useEffect(() => {
    const images = [...new Set(imageKey ? imageKey.split("\n") : [])];
    const loader = new PackedTextureLoader();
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
      <PosedSprites width={width} height={height} pixelArt={pixelArt} from={all.length} />
    </>
  );
}

/** Dibujos puestos a mano (`setPoses`): también el del jugador, que mientras tanto no pinta el motor. */
function PosedSprites({ width, height, pixelArt, from }: { width: number; height: number; pixelArt: boolean; from: number }) {
  const poses = useSceneAnimationStore((s) => s.poses);
  const textures = useRef(new Map<string, Texture>());
  useEffect(() => { const all = textures.current; return () => { for (const tex of all.values()) tex.dispose(); all.clear(); }; }, []);
  const load = useCallback((image: string, ready: (tex: Texture) => void) => {
    const known = textures.current.get(image);
    if (known) return ready(known);
    new PackedTextureLoader().load(image, (tex) => {
      tex.colorSpace = SRGBColorSpace;
      tex.magFilter = tex.minFilter = pixelArt ? NearestFilter : LinearFilter;
      tex.generateMipmaps = false;
      textures.current.set(image, tex);
      ready(tex);
    }, undefined, (err) => console.warn(`setPoses: texture load error (${image})`, err));
  }, [pixelArt]);
  return (
    <>
      {Object.entries(poses).map(([id, pose], i) => pose && <PosedMesh key={id} id={id} pose={pose} index={from + i} load={load} width={width} height={height} />)}
    </>
  );
}

function PosedMesh({ id, pose, index, load, width, height }: { id: string; pose: SpritePose; index: number; load: (image: string, ready: (tex: Texture) => void) => void; width: number; height: number }) {
  const meshRef = useRef<Mesh>(null);
  const material = useMemo(() => new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: DoubleSide }), []);
  useEffect(() => () => material.dispose(), [material]);
  // Antes de pintar: con la imagen ya cargada, el relevo es en el mismo fotograma.
  useLayoutEffect(() => () => poseGone(id), [id]);
  useLayoutEffect(() => {
    let current = true;
    // Sitio e imagen cambian a la vez: mientras no llega la nueva, sigue la anterior donde estaba.
    load(pose.image, (tex) => {
      const mesh = meshRef.current;
      if (!current || !mesh) return;
      if (material.map !== tex) { material.map = tex; material.needsUpdate = true; }
      setSpriteTone(material, pose.tone);
      const [x, y, w, h] = pose.rect;
      mesh.scale.set((pose.flip ? -w : w) * width, h * height, 1);
      mesh.position.set((x + w / 2 - 0.5) * width, (0.5 - y - h / 2) * height, 0.02 + index * 0.001);
      mesh.renderOrder = planeRenderOrder({ id, depth: 0, baseZ: pose.baseZ } as ScenePlane, index);
      mesh.visible = true;
      poseShown(id);
    });
    return () => { current = false; };
  }, [id, pose, index, load, material, width, height]);
  return <mesh ref={meshRef} geometry={UNIT_PLANE} material={material} frustumCulled={false} raycast={() => null} visible={false} />;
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

  /** Segundos de escena, sin la pausa (el reloj de R3F vuelve a cero al reanudar). */
  const time = useRef(0);

  useFrame((_, delta) => {
    const now = (time.current += delta);
    const mesh = meshRef.current;
    if (!mesh) return;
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
    mesh.visible = texture !== undefined && !posedAway(sprite.id, getSceneAnimationState().poses);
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
