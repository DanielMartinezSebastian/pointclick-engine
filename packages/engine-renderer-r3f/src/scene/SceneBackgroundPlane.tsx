"use client";

import { useMemo, useRef, useState } from "react";
import { DoubleSide, Mesh, NearestFilter, Vector3 } from "three";

import { useSceneStore } from "@pointclick-engine/engine-core";
import { useEffect, useFrame } from "../game";
import { PackedTextureLoader } from "./imagePacks";
import type { LightingQuality } from "../lighting/backgroundLights";
import { BLUR_QUALITY, fullscreenBlurUv } from "../lighting/cameraEffects";
import { readFocus, useFocusActive } from "../lighting/useCameraFocus";
import { PrecipitationLayers } from "../lighting/PrecipitationLayers";
import { createLightingMaterial, syncLightCount } from "../lighting/lightingMaterial";
import { useShadowCount } from "../lighting/planeShadows";
import { useBackgroundLighting } from "../lighting/useBackgroundLighting";
import { CAMERA_POSITION, WORLD_VIEW_HEIGHT } from "./cameraConstants";
import { SceneOverlayPlanes } from "./SceneOverlays";
import { ScenePlaneMeshes } from "./ScenePlanes";
import { SceneSpriteMeshes } from "./SceneSprites";

/** Working vector for the direction of the camera (without allocating on every frame). */
const VIEW_DIR = new Vector3();

/** Loads the background of a scene into the browser's cache ahead of time. */
export function preloadSceneBackground(url: string): void {
  if (typeof window === "undefined" || !url) return;
  const img = new window.Image();
  img.src = url;
}

export function SceneBackgroundPlane({
  url,
  onReady,
  lightingQuality = "medium",
}: {
  url: string | null | undefined;
  onReady?: () => void;
  /** How many lights of the scene are painted (only if the scene has `lighting`). */
  lightingQuality?: LightingQuality;
}) {
  const [texture, setTexture] = useState<import("three").Texture | null>(null);
  const meshRef = useRef<Mesh | null>(null);
  const groundCenterXRef = useRef<number>(0);
  const ground = useSceneStore((s) => s.scene.ground);
  const sceneId = useSceneStore((s) => s.sceneId);
  /** The image that is on the plane now. */
  const loadedUrlRef = useRef<string | null>(null);
  const onReadyRef = useRef(onReady);
  useEffect(() => { onReadyRef.current = onReady; });

  useEffect(() => {
    if (!url) return;

    const loader = new PackedTextureLoader();
    let mounted = true;
    let loadedTexture: import("three").Texture | null = null;

    loader.load(
      url,
      (tex) => {
        if (!mounted) {
          tex.dispose();
          return;
        }

        loadedTexture = tex;
        // Pixel art: no smoothing or mipmaps (sharp pixels at any size on the screen).
        if (useSceneStore.getState().scene.pixelArt) {
          tex.magFilter = tex.minFilter = NearestFilter;
          tex.generateMipmaps = false;
        }
        setTexture(tex);
        loadedUrlRef.current = url;
        onReadyRef.current?.();
      },
      undefined,
      (err) => {
        console.warn("SceneBackgroundPlane: texture load error", err);
      },
    );

    return () => {
      mounted = false;
      loadedUrlRef.current = null;
      if (loadedTexture) {
        loadedTexture.dispose();
      }
    };
  }, [url]);

  // Two scenes with the same background: there is nothing to load, and whoever waits for it (the curtain) has to know all the same.
  const shownFor = useRef(sceneId);
  useEffect(() => {
    if (shownFor.current === sceneId) return;
    shownFor.current = sceneId;
    if (loadedUrlRef.current === url) onReadyRef.current?.();
  }, [sceneId, url]);

  useEffect(() => {
    groundCenterXRef.current = (ground.minX + ground.maxX) / 2;
  }, [sceneId]);

  let aspect = 16 / 9;
  const textureImage = texture?.image as { width?: number; height?: number } | undefined;
  if (textureImage?.width && textureImage?.height) {
    aspect = textureImage.width / textureImage.height;
  }

  const height = WORLD_VIEW_HEIGHT;
  const groundCenterX = groundCenterXRef.current;
  const width = height * aspect;

  // With `lighting` or layered focus, the background (and its layers) go through the lit, blurring material; with neither, the usual one.
  const { lighting, shared, dark, emissive } = useBackgroundLighting(lightingQuality, {
    width,
    height,
    centerX: groundCenterX,
  });
  const focusActive = useFocusActive();
  const shadows = useShadowCount(lightingQuality);
  const shaded = lighting !== null || focusActive;
  const lightingMaterial = useMemo(
    () =>
      shaded && texture
        ? createLightingMaterial(shared, {
            lit: texture,
            dark: lighting ? dark : null,
            emissive: lighting ? emissive : null,
            blur: focusActive,
            // The floor of the background receives the shadows of the planes (ADR-0017).
            shadows: lighting ? shadows : 0,
          })
        : null,
    [shaded, lighting, texture, shared, dark, emissive, focusActive, shadows],
  );
  useEffect(() => () => lightingMaterial?.dispose(), [lightingMaterial]);
  useFrame(() => {
    if (!lightingMaterial) return;
    syncLightCount(lightingMaterial);
    const blur = BLUR_QUALITY[lightingQuality];
    const [u, v] = fullscreenBlurUv(focusActive ? readFocus().background : 0);
    lightingMaterial.uniforms.uBlur.value.set(u, v);
    lightingMaterial.uniforms.uBlurTaps.value = blur.taps;
    lightingMaterial.uniforms.uBlurBias.value = blur.bias;
  });

  useFrame(({ camera }) => {
    if (!meshRef.current) return;
    const dir = camera.getWorldDirection(VIEW_DIR);
    const distance = 10;
    // Fixed in the world, facing the camera at rest: if the camera moves (following), the background moves on the screen like the playable floor and
    // stays in place.
    meshRef.current.position.set(...CAMERA_POSITION).addScaledVector(dir, distance);
    meshRef.current.position.x = groundCenterX;
    meshRef.current.quaternion.copy(camera.quaternion);
  });

  if (!url) return null;
  if (!texture) return null;

  return (
    <mesh ref={meshRef} frustumCulled={false} renderOrder={-100}>
      <planeGeometry args={[width, height]} />
      {lightingMaterial ? (
        <primitive object={lightingMaterial} attach="material" />
      ) : (
        <meshBasicMaterial map={texture} side={DoubleSide} depthTest={false} depthWrite={false} />
      )}
      <SceneOverlayPlanes
        width={width}
        height={height}
        lighting={shaded ? shared : null}
        backgroundDark={lighting ? dark : null}
        backgroundEmissive={lighting ? emissive : null}
        lightingQuality={lightingQuality}
      />
      <ScenePlaneMeshes
        width={width}
        height={height}
        lighting={shared}
        background={{ lit: texture, dark: lighting ? dark : null, emissive: lighting ? emissive : null }}
        hasLighting={lighting !== null}
        lightingQuality={lightingQuality}
      />
      <SceneSpriteMeshes width={width} height={height} quality={lightingQuality} />
      <PrecipitationLayers width={width} height={height} quality={lightingQuality} />
    </mesh>
  );
}