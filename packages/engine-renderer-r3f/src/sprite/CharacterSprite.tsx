"use client";

import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import {
  FrontSide,
  Mesh,
  MeshBasicMaterial,
  Matrix3,
  Texture,
} from "three";
import { useEffect, useFrame } from "../game";

import type { ResolvedSpriteAnimation as SpriteAnimation } from "./character";
import { validateSpriteSurface } from "./character";
import { holdTextures, spriteTexture, useCharacterTextures } from "./characterTextures";
import { setSpriteNormalFrame, spriteVolumeBasis, updateSpriteVolume, type SpriteVolumeLighting } from "../lighting/spriteVolume";
import { FRAME_PHASE } from "../lighting/framePhases";
import { getStudioOverrides } from "../viewport/studioOverrides";

const SHOULD_LOG_SPRITE_STATE = process.env.NODE_ENV !== "production";
let spriteInstanceCounter = 0;

function logSpriteState(event: string, payload: Record<string, unknown>) {
  if (!SHOULD_LOG_SPRITE_STATE) return;
  if (typeof window !== "undefined") {
    const nextEntry = { scope: "sprite", event, payload, ts: Date.now() };
    const currentTrace = ((window as unknown as { __gameTrace?: unknown[] }).__gameTrace ?? []);
    (window as unknown as { __gameTrace: unknown[] }).__gameTrace = [...currentTrace, nextEntry].slice(-300);
  }
  console.info(`[sprite-state] ${event}`, payload);
}

type CharacterSpriteProps = {
  animation: SpriteAnimation;
  preloadAnimations?: readonly SpriteAnimation[];
  meshRef?: React.RefObject<Mesh | null>;
  scale?: [number, number, number];
  isPaused?: boolean;
  /** Optional explicit lighting for a standalone sprite; the game runtime supplies its own. */
  lighting?: SpriteVolumeLighting;
};

export type CharacterSpriteHandle = {
  nextFrame: () => void;
};

/** How long each frame spends uploading textures to the GPU ahead of time (ms): all at once would make it stutter. */
const UPLOAD_BUDGET_MS = 2;

const CharacterSprite = forwardRef<CharacterSpriteHandle, CharacterSpriteProps>(
  ({ animation, preloadAnimations, meshRef, scale = [2.2, 2.2, 1], isPaused = false, lighting }, ref) => {
    const spriteInstanceIdRef = useRef<number | null>(null);
    if (spriteInstanceIdRef.current == null) {
      spriteInstanceIdRef.current = ++spriteInstanceCounter;
    }

    const internalRef = useRef<Mesh>(null);
    const targetRef = meshRef ?? internalRef;
    const materialRef = useRef<MeshBasicMaterial>(null);
    const renderer = useThree((state) => state.gl);
    validateSpriteSurface(animation);
    // Changing pose must not create/upload again every texture that is already loaded.
    const clipsToLoad = useMemo(() => {
      if (!preloadAnimations?.length) return [animation];
      const urls = new Set(preloadAnimations.flatMap((clip) => [...clip.frames, ...(clip.normalFrames ?? [])]));
      return [...animation.frames, ...(animation.normalFrames ?? [])].every((url) => urls.has(url))
        ? preloadAnimations : [...preloadAnimations, animation];
    }, [preloadAnimations, animation]);
    const preloadedFrames = useMemo(() => {
      const uniqueFrames = new Set<string>();
      clipsToLoad.forEach((clip) => {
        validateSpriteSurface(clip);
        clip.frames.forEach((frame) => {
          uniqueFrames.add(frame);
        });
        clip.normalFrames?.forEach((frame) => uniqueFrames.add(frame));
      });

      return Array.from(uniqueFrames);
    }, [clipsToLoad]);

    const framesToLoad = preloadedFrames;

    const sourceTextures = useCharacterTextures(framesToLoad);

    const texturesByFrame = useMemo(() => {
      const byFrame = new Map<string, Texture>();
      const colorFrames = new Set(clipsToLoad.flatMap((clip) => [...clip.frames]));
      framesToLoad.forEach((frame, index) => {
        if (!colorFrames.has(frame)) return;
        const sourceTexture = sourceTextures[index];
        if (!sourceTexture) return;
        byFrame.set(frame, spriteTexture(frame));
      });
      return byFrame;
    }, [framesToLoad, sourceTextures, clipsToLoad]);

    const normalsByFrame = useMemo(() => {
      const byFrame = new Map<string, Texture>();
      for (const clip of clipsToLoad) {
        clip.normalFrames?.forEach((url, index) => {
          const color = sourceTextures[framesToLoad.indexOf(clip.frames[index])];
          const normal = sourceTextures[framesToLoad.indexOf(url)];
          const c = color.image as { width: number; height: number };
          const n = normal.image as { width: number; height: number };
          if (c.width !== n.width || c.height !== n.height) {
            throw new Error(`Normal map must match color frame dimensions: ${url}`);
          }
          if (!byFrame.has(url)) byFrame.set(url, spriteTexture(url, true));
        });
      }
      return byFrame;
    }, [clipsToLoad, sourceTextures, framesToLoad]);

    useEffect(() => holdTextures([...texturesByFrame.values(), ...normalsByFrame.values()]), [texturesByFrame, normalsByFrame]);

    const normalTextures = useMemo(() => animation.normalFrames?.map((url) => normalsByFrame.get(url)!), [animation, normalsByFrame]);
    const volumeBasis = useMemo(() => new Matrix3(), []);
    const hadExplicitLighting = useRef(false);

    const textures = useMemo(
      () =>
        animation.frames
          .map((frame) => texturesByFrame.get(frame))
          .filter((texture): texture is Texture => Boolean(texture)),
      [animation.frames, texturesByFrame],
    );

    // Those still to upload, a few on each frame; the one being drawn uploads by itself if its turn has not come.
    const uploads = useRef<Texture[]>([]);
    useEffect(() => { uploads.current = [...texturesByFrame.values()]; }, [texturesByFrame]);
    useFrame(() => {
      const queue = uploads.current;
      if (!queue.length) return;
      const start = performance.now();
      while (queue.length && performance.now() - start < UPLOAD_BUDGET_MS) renderer.initTexture(queue.shift()!);
    }, FRAME_PHASE.animation);

    const frameAspect = useMemo(() => {
      const image = textures[0]?.image as { width?: number; height?: number } | undefined;
      if (!image?.width || !image?.height) {
        return 1;
      }

      return image.width / image.height;
    }, [textures]);
    const frameCursorRef = useRef(0);
    const frameTimeRef = useRef(0);

    useEffect(() => {
      const instanceId = spriteInstanceIdRef.current;
      logSpriteState("mount", {
        instanceId,
        preloadClipCount: preloadAnimations?.length ?? 1,
        loadedFrameCount: framesToLoad.length,
      });

      return () => {
        logSpriteState("unmount", { instanceId });
      };
    }, [framesToLoad.length, preloadAnimations]);

    useEffect(() => {
      logSpriteState("animation-change", {
        instanceId: spriteInstanceIdRef.current,
        fps: animation.fps,
        frameCount: animation.frames.length,
        firstFrame: animation.frames[0],
      });
    }, [animation]);

    useEffect(() => {
      frameCursorRef.current = 0;
      frameTimeRef.current = 0;

      const firstTexture = textures[0];
      const material = materialRef.current;

      if (material && firstTexture) {
        material.map = firstTexture;
        setSpriteNormalFrame(material, normalTextures?.[0] ?? null, animation.normalStrength, animation.rimLight);
        material.needsUpdate = true;
      }
    }, [animation, textures, normalTextures]);

    useImperativeHandle(
      ref,
      () => ({
        nextFrame: () => {
          if (textures.length <= 1) {
            return;
          }

          const clipLength = textures.length;
          frameCursorRef.current = animation.loop ?? true
            ? (frameCursorRef.current + 1) % clipLength
            : Math.min(frameCursorRef.current + 1, clipLength - 1);

          const material = materialRef.current;
          const nextTexture = textures[frameCursorRef.current];

          if (material && nextTexture) {
            material.map = nextTexture;
            setSpriteNormalFrame(material, normalTextures?.[frameCursorRef.current] ?? null, animation.normalStrength, animation.rimLight);
            material.needsUpdate = true;
          }
        },
      }),
      [animation.loop, animation.normalStrength, animation.rimLight, textures, normalTextures],
    );

    useFrame((_, delta) => {
      const mesh = targetRef.current;
      if (lighting && mesh && materialRef.current) {
        mesh.updateWorldMatrix(true, false);
        materialRef.current.color.setRGB(1, 1, 1);
        updateSpriteVolume(materialRef.current, spriteVolumeBasis(mesh.matrixWorld, volumeBasis), lighting);
        hadExplicitLighting.current = true;
      } else if (hadExplicitLighting.current && materialRef.current) {
        updateSpriteVolume(materialRef.current, volumeBasis, null);
        hadExplicitLighting.current = false;
      }
      if (isPaused || textures.length <= 1) {
        return;
      }
      // Frozen for a studio: what repeats stays on its first drawing, always the same one.
      if (!getStudioOverrides().time && (animation.loop ?? true)) {
        frameTimeRef.current = 0;
        const first = textures[0];
        if (materialRef.current && first && frameCursorRef.current !== 0) {
          frameCursorRef.current = 0;
          materialRef.current.map = first;
          setSpriteNormalFrame(materialRef.current, normalTextures?.[0] ?? null, animation.normalStrength, animation.rimLight);
          materialRef.current.needsUpdate = true;
        }
        return;
      }

      frameTimeRef.current += delta;
      const stepTime = 1 / animation.fps;

      if (frameTimeRef.current < stepTime) {
        return;
      }

      const steps = Math.floor(frameTimeRef.current / stepTime);
      frameTimeRef.current -= steps * stepTime;

      frameCursorRef.current = animation.loop ?? true
        ? (frameCursorRef.current + steps) % textures.length
        : Math.min(frameCursorRef.current + steps, textures.length - 1);

      const material = materialRef.current;
      const nextTexture = textures[frameCursorRef.current];

      if (material && nextTexture) {
        material.map = nextTexture;
        setSpriteNormalFrame(material, normalTextures?.[frameCursorRef.current] ?? null, animation.normalStrength, animation.rimLight);
        material.needsUpdate = true;
      }
    }, FRAME_PHASE.animation);

    const [sx, sy, sz] = scale;
    const meshScale = useMemo<[number, number, number]>(
      () => [animation.flipX ? -Math.abs(sx) : Math.abs(sx), sy, sz],
      [animation.flipX, sx, sy, sz],
    );
    const planeWidth = 2 * frameAspect;
    const planeHeight = 2;

    return (
      <mesh ref={targetRef} name="pointclick-character" scale={meshScale} userData={{ foot: animation.foot ?? 0 }}>
        <planeGeometry args={[planeWidth, planeHeight]} />
        {/* `alphaTest`: the empty pixels of the canvas write no depth; otherwise a character would erase the one behind. */}
        <meshBasicMaterial ref={materialRef} map={textures[0]} transparent alphaTest={0.01} toneMapped={false} side={FrontSide} />
      </mesh>
    );
  },
);

CharacterSprite.displayName = "CharacterSprite";

export default CharacterSprite;
