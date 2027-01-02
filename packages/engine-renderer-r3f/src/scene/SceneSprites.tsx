"use client";

import { useCallback, useMemo, useRef, useState, type RefObject } from "react";
import { DoubleSide, LinearFilter, Matrix3, MeshBasicMaterial, NearestFilter, NoColorSpace, PlaneGeometry, SRGBColorSpace, type Mesh, type Texture } from "three";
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
  planeParallaxShift,
  useSceneAnimationStore,
  visibleSprites,
} from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame, useLayoutEffect } from "../game";

import type { LightingQuality } from "../lighting/backgroundLights";
import { SpriteShadows } from "../lighting/SpriteShadows";
import { useSpriteLightTint } from "../lighting/spriteTint";
import { setSpriteTone } from "../lighting/spriteTone";
import { setSpriteNormalFrame, updateSpriteVolume } from "../lighting/spriteVolume";
import { standingPlace } from "../lighting/standingPlace";
import { PackedTextureLoader } from "./imagePacks";
import { getCameraFollowOffset, pixelStep, planeRenderOrder, spriteRenderOrder, toPixels } from "./cameraFollow";
import { posedAway, poseGone, poseShown } from "./poseRelay";
import { releaseHiddenSprites } from "./spriteLogic";
import { getStudioOverrides } from "../viewport/studioOverrides";

const NO_SPRITES: SceneSprite[] = [];
const NOWHERE = [0, 0] as const;
const UNIT_PLANE = new PlaneGeometry(1, 1);

/** What a drawing has at this moment, for its light. */
interface Shown { rect: readonly [number, number, number, number]; baseZ?: number; flip?: boolean }
/** While it is mounted, the lights of the scene light the drawing as if it stood in the room, and it casts its shadow there. */
function LitDrawing({ meshRef, material, shown, width, height, quality, castShadow = false }: { castShadow?: boolean; meshRef: RefObject<Mesh | null>; material: MeshBasicMaterial; shown: RefObject<Shown | null>; width: number; height: number; quality: LightingQuality }) {
  const place = useMemo(() => standingPlace([0, 0, 1, 1], width, height, 0), [width, height]);
  const now = () => { const at = shown.current, { y, minX, maxX } = useSceneStore.getState().scene.ground; return at ? standingPlace(at.rect, width, height, y, at.baseZ, at.flip, (minX + maxX) / 2, place) : place; };
  useSpriteLightTint(meshRef, () => now().feet, quality, undefined, "items", true, () => now().matrix);
  useEffect(() => () => { material.color.setRGB(1, 1, 1); updateSpriteVolume(material, new Matrix3(), null); }, [material]);
  return castShadow ? <SpriteShadows meshRef={meshRef} getFeet={() => now().feet} getPlace={now} quality={quality} target="items" /> : null;
}

/** Visible scene sprites of the active scene; worked out again when the state changes. */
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
 * Scene sprites (`GameScene.sprites`): animated objects of the frame, inside the plane of the background (the same `width` x `height` frame as the
 * planes) and in the order of the feet (`baseZ`). Each one plays its first animation and changes to the one `act.animate(id, name)` asks for; when
 * one without a loop ends, it marks the request as finished and goes on to its `next` (or stays on its last frame). They take no clicks: what can be
 * clicked goes in hotspots. With `pixelArt` in the scene, without smoothing.
 */
export function SceneSpriteMeshes({ width, height, quality = "medium" }: { width: number; height: number; quality?: LightingQuality }) {
  const all = useSceneStore((s) => s.scene.sprites) ?? NO_SPRITES;
  const pixelArt = useSceneStore((s) => s.scene.pixelArt) !== undefined;
  const visible = useVisibleSprites();
  const [textures, setTextures] = useState<Record<string, Texture>>({});
  // A sprite that is hidden or left in the previous room halfway through an animation will not finish it.
  const known = useRef(new Set<string>());
  useEffect(() => {
    for (const sprite of all) known.current.add(sprite.id);
    const release = () => releaseHiddenSprites(known.current);
    release();
    return useSceneAnimationStore.subscribe(release);
  }, [all, visible]);

  const frames = all.flatMap((s) => Object.values(s.animations).flatMap((a) => a.frames)), imageKey = frames.map((f) => f.image).join("\n"), normalKey = frames.flatMap((f) => f.normal ?? []).join("\n");
  useEffect(() => {
    const normals = new Set(normalKey ? normalKey.split("\n") : []), images = [...new Set([...(imageKey ? imageKey.split("\n") : []), ...normals])];
    const loader = new PackedTextureLoader();
    const loaded: Texture[] = [];
    let mounted = true;
    for (const image of images) {
      loader.load(image, (tex) => {
        if (!mounted) return tex.dispose();
        tex.colorSpace = normals.has(image) ? NoColorSpace : SRGBColorSpace;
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
  }, [imageKey, normalKey, pixelArt]);

  return (
    <>
      {visible.map((sprite) => (
        <SpriteMesh key={sprite.id} sprite={sprite} index={all.indexOf(sprite)} textures={textures} width={width} height={height} quality={quality} />
      ))}
      <PosedSprites quality={quality} width={width} height={height} pixelArt={pixelArt} from={all.length} />
    </>
  );
}

/** Drawings placed by hand (`setPoses`): that of the player too, which the engine does not paint in the meantime. */
function PosedSprites({ width, height, pixelArt, from, quality }: { width: number; height: number; pixelArt: boolean; from: number; quality: LightingQuality }) {
  const poses = useSceneAnimationStore((s) => s.poses);
  const textures = useRef(new Map<string, Texture>());
  useEffect(() => { const all = textures.current; return () => { for (const tex of all.values()) tex.dispose(); all.clear(); }; }, []);
  const load = useCallback((image: string, ready: (tex: Texture) => void, normal = false) => {
    const known = textures.current.get(image);
    if (known) return ready(known);
    new PackedTextureLoader().load(image, (tex) => {
      tex.colorSpace = normal ? NoColorSpace : SRGBColorSpace;
      tex.magFilter = tex.minFilter = pixelArt ? NearestFilter : LinearFilter;
      tex.generateMipmaps = false;
      textures.current.set(image, tex);
      ready(tex);
    }, undefined, (err) => console.warn(`setPoses: texture load error (${image})`, err));
  }, [pixelArt]);
  // A studio makes a new address each time that it draws: the ones that are over are let go of, because nobody will ask for them again.
  useEffect(() => {
    const used = new Set(Object.values(poses).flatMap((pose) => [pose?.image, pose?.normal])), old = [...textures.current].filter(([image]) => image.startsWith("blob:") && !used.has(image));
    const timer = old.length > 24 ? setTimeout(() => { for (const [image, tex] of old) { tex.dispose(); textures.current.delete(image); } }, 500) : undefined;
    return () => clearTimeout(timer);
  }, [poses]);
  return (
    <>
      {Object.entries(poses).map(([id, pose], i) => pose && <PosedMesh key={id} id={id} pose={pose} index={from + i} load={load} quality={quality} width={width} height={height} />)}
    </>
  );
}

function PosedMesh({ id, pose, index, load, width, height, quality }: { id: string; pose: SpritePose; index: number; load: (image: string, ready: (tex: Texture) => void, normal?: boolean) => void; width: number; height: number; quality: LightingQuality }) {
  const meshRef = useRef<Mesh>(null), shown = useRef<Shown | null>(null);
  const material = useMemo(() => new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: DoubleSide }), []);
  useEffect(() => () => material.dispose(), [material]);
  // Before painting: with the image already loaded, the handover is on the same frame.
  useLayoutEffect(() => () => poseGone(id), [id]);
  useLayoutEffect(() => {
    let current = true;
    // Place and image change at once: until the new one arrives, the previous one stays where it was.
    const lit = pose.receivesLight ? pose.normal : undefined, both = (ready: (tex: Texture, normal: Texture | null) => void) => load(pose.image, (tex) => (lit ? load(lit, (normal) => ready(tex, normal), true) : ready(tex, null)));
    both((tex, normal) => {
      const mesh = meshRef.current;
      if (!current || !mesh) return;
      if (material.map !== tex) { material.map = tex; material.needsUpdate = true; }
      setSpriteTone(material, pose.tone);
      setSpriteNormalFrame(material, normal, 1, pose.rimLight);
      shown.current = pose;
      const [x, y, w, h] = pose.rect;
      mesh.scale.set((pose.flip ? -w : w) * width, h * height, 1);
      mesh.position.set((x + w / 2 - 0.5) * width, (0.5 - y - h / 2) * height, 0.02 + index * 0.001);
      mesh.renderOrder = planeRenderOrder({ id, depth: 0, baseZ: pose.baseZ } as ScenePlane, index);
      mesh.visible = true;
      poseShown(id);
    });
    return () => { current = false; };
  }, [id, pose, index, load, material, width, height]);
  return <>
    <mesh ref={meshRef} name={`scene-sprite:${id}`} geometry={UNIT_PLANE} material={material} frustumCulled={false} raycast={() => null} visible={false} />
    {pose.receivesLight && <LitDrawing castShadow={pose.castShadow} meshRef={meshRef} material={material} shown={shown} width={width} height={height} quality={quality} />}
  </>;
}

function SpriteMesh({ sprite, index, textures, width, height, quality }: {
  sprite: SceneSprite;
  index: number;
  textures: Record<string, Texture>;
  width: number;
  height: number;
  quality: LightingQuality;
}) {
  const meshRef = useRef<Mesh>(null), shown = useRef<Shown | null>(null);
  const material = useMemo(() => new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), []);
  useEffect(() => () => material.dispose(), [material]);
  const request = useSceneAnimationStore((s) => s.requests[sprite.id]);
  /** Current animation, when it started and the request that launched it (to mark it at the end). */
  const playing = useRef({ name: sprite.animation, start: -1, seq: -1 });

  /** Seconds of the scene, without the pause (R3F's clock goes back to zero on resuming). */
  const time = useRef(0);

  useFrame((_, delta) => {
    // Frozen for a studio: only what repeats by itself. What a script waits for has to end.
    const idling = sprite.animations[playing.current.name]?.loop && !(request && !request.done);
    const now = (time.current += idling && !getStudioOverrides().time ? 0 : delta);
    const mesh = meshRef.current;
    if (!mesh) return;
    const state = playing.current;
    if (request && !request.done && request.seq !== state.seq && sprite.animations[request.animation]) {
      playing.current = { name: request.animation, start: now, seq: request.seq };
    } else if (request && !request.done && !sprite.animations[request.animation]) {
      getSceneAnimationState().finish(sprite.id, request.seq); // a name the sprite does not have: nothing to wait for
    }
    let current = playing.current;
    if (current.start < 0) current = playing.current = { ...current, start: now };
    let animation = sprite.animations[current.name] ?? sprite.animations[sprite.animation];
    // An animation without frames hides the sprite ("off", for example); a request for it ends at once.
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
          // A `next` without frames ("hidden", for example) hides the sprite.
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
    if (sprite.receivesLight) { setSpriteNormalFrame(material, (frame.normal && textures[frame.normal]) || null, 1, sprite.rimLight); shown.current = { rect: frame.rect, baseZ: sprite.baseZ }; }
    const [fx, fy, fw, fh] = frame.rect;
    mesh.scale.set(fw * width, fh * height, 1);
    const [sx, sy] = sprite.depth === undefined ? NOWHERE : toPixels(planeParallaxShift(sprite.depth, getCameraFollowOffset()), pixelStep(useSceneStore.getState().scene.pixelArt, height));
    mesh.position.set((fx + fw / 2 - 0.5) * width + sx, (0.5 - fy - fh / 2) * height + sy, 0.02 + index * 0.001);
  });

  // The same axis of order as the planes: with `baseZ`, right before an actor at that z.
  const planes = useSceneStore((s) => s.scene.planes);
  const renderOrder = spriteRenderOrder(sprite, index, planes);
  return <>
    <mesh ref={meshRef} name={`scene-sprite:${sprite.id}`} geometry={UNIT_PLANE} material={material} renderOrder={renderOrder} frustumCulled={false} raycast={() => null} visible={false} />
    {sprite.receivesLight && <LitDrawing castShadow={sprite.castShadow} meshRef={meshRef} material={material} shown={shown} width={width} height={height} quality={quality} />}
  </>;
}
