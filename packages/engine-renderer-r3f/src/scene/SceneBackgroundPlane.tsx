"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, Mesh, NearestFilter, Vector3 } from "three";

import { useSceneStore } from "@pointclick-engine/engine-core";
import { PackedTextureLoader } from "./imagePacks";
import type { LightingQuality } from "../lighting/backgroundLights";
import { BLUR_QUALITY, fullscreenBlurUv } from "../lighting/cameraEffects";
import { readFocus, useFocusActive } from "../lighting/useCameraFocus";
import { createLightingMaterial, syncLightCount } from "../lighting/lightingMaterial";
import { useShadowCount } from "../lighting/planeShadows";
import { useBackgroundLighting } from "../lighting/useBackgroundLighting";
import { CAMERA_POSITION, WORLD_VIEW_HEIGHT } from "./cameraConstants";
import { SceneOverlayPlanes } from "./SceneOverlays";
import { ScenePlaneMeshes } from "./ScenePlanes";
import { SceneSpriteMeshes } from "./SceneSprites";

/** Vector de trabajo para la dirección de la cámara (sin reservar memoria por frame). */
const VIEW_DIR = new Vector3();

/** Precarga el fondo de una escena en el caché del navegador. */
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
  /** Cuantas luces de la escena se pintan (solo si la escena tiene `lighting`). */
  lightingQuality?: LightingQuality;
}) {
  const [texture, setTexture] = useState<import("three").Texture | null>(null);
  const meshRef = useRef<Mesh | null>(null);
  const groundCenterXRef = useRef<number>(0);
  const ground = useSceneStore((s) => s.scene.ground);
  const sceneId = useSceneStore((s) => s.sceneId);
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
        // Arte de píxel: sin suavizado ni mipmaps (a cualquier tamaño en pantalla, píxeles nítidos).
        if (useSceneStore.getState().scene.pixelArt) {
          tex.magFilter = tex.minFilter = NearestFilter;
          tex.generateMipmaps = false;
        }
        setTexture(tex);
        onReadyRef.current?.();
      },
      undefined,
      (err) => {
        console.warn("SceneBackgroundPlane: texture load error", err);
      },
    );

    return () => {
      mounted = false;
      if (loadedTexture) {
        loadedTexture.dispose();
      }
    };
  }, [url]);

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

  // Con `lighting` o con foco por capas, el fondo (y sus capas) pasan al material con luz y
  // desenfoque; sin ninguno de los dos, el de siempre.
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
            // El suelo del fondo recibe las sombras de los planos (ADR-0017).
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
    // Fijo en el mundo frente a la camara en reposo: si la camara se desplaza (seguimiento), el
    // fondo se mueve en pantalla igual que el suelo jugable y no se descoloca.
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
      <SceneSpriteMeshes width={width} height={height} />
    </mesh>
  );
}