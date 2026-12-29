"use client";

import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { HalfFloatType, Vector2 } from "three";
import {
  ChromaticAberrationEffect,
  EffectComposer,
  EffectPass,
  NoiseEffect,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
  type Effect,
} from "postprocessing";
import { useSceneStore } from "@pointclick-engine/engine-core";
import { useEffect, useFrame } from "../game";

import type { LightingQuality } from "../lighting/backgroundLights";
import {
  hasScreenEffects,
  MAX_CHROMATIC_OFFSET,
  resolveScreenEffects,
  type ScreenEffects,
} from "../lighting/cameraEffects";

/**
 * Efectos de pantalla de `camera.effects` (viñeta, grano y aberracion cromatica). Sin ninguno
 * encendido no monta nada: R3F pinta como siempre, sin pases extra. El foco por capas no va aqui,
 * sino en el material de cada capa.
 */
export function CameraEffects({ quality = "medium" }: { quality?: LightingQuality }) {
  const effects = useSceneStore((s) => s.scene.camera?.effects);
  const resolved = useMemo(() => resolveScreenEffects(effects, quality), [effects, quality]);
  if (!hasScreenEffects(resolved)) return null;
  return <ScreenEffectComposer effects={resolved} />;
}

function ScreenEffectComposer({ effects }: { effects: ScreenEffects }) {
  const { gl, scene, camera, size } = useThree();
  const { vignette, grain, chromaticAberration } = effects;

  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { frameBufferType: HalfFloatType });
    c.addPass(new RenderPass(scene, camera));
    // Al pintar a un render target three no aplica el tone mapping: se repite aqui el de R3F
    // (ACES Filmic) para que la escena no cambie de color al encender un efecto.
    const list: Effect[] = [new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })];
    if (vignette > 0) list.push(new VignetteEffect({ offset: 0.35, darkness: vignette }));
    if (grain > 0) {
      const noise = new NoiseEffect({ premultiply: true });
      noise.blendMode.opacity.value = grain;
      list.push(noise);
    }
    if (chromaticAberration > 0) {
      const offset = chromaticAberration * MAX_CHROMATIC_OFFSET;
      list.push(
        new ChromaticAberrationEffect({
          offset: new Vector2(offset, offset),
          radialModulation: true,
          modulationOffset: 0.15,
        }),
      );
    }
    c.addPass(new EffectPass(camera, ...list));
    return c;
  }, [gl, scene, camera, vignette, grain, chromaticAberration]);

  useEffect(() => () => composer.dispose(), [composer]);
  useEffect(() => composer.setSize(size.width, size.height), [composer, size.width, size.height]);

  // Prioridad positiva: R3F deja de pintar por su cuenta y pinta el composer.
  useFrame((_, delta) => composer.render(delta), 1);
  return null;
}
