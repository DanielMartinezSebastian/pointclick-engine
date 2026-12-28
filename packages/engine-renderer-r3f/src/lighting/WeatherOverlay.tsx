"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, type IUniform, Mesh, PlaneGeometry, ShaderMaterial, SRGBColorSpace } from "three";
import { useSceneStore, type LightColor, type WeatherState } from "@pointclick-engine/engine-core";
import {
  activeWeather,
  blendWeather,
  CLEAR_WEATHER,
  getConditionContext,
  hasWeather,
  lightningFlash,
  weatherState,
} from "@pointclick-engine/engine-core/advanced";
import { getLivingTime } from "../scene/livingClock";
import type { LightingQuality } from "./backgroundLights";
import { WEATHER_FRAGMENT, WEATHER_VERTEX } from "./weatherShader";

/** Segundos que tarda el clima en fundirse a otra entrada (constante de tiempo del suavizado). */
export const WEATHER_FADE_S = 1.5;
/** Por encima del suelo y los planos de delante (10000), por debajo de los bocadillos (20000). */
export const WEATHER_RENDER_ORDER = 10500;
/** El tiempo del shader vuelve a 0 cada tantas horas para no perder precision en coma flotante. */
const TIME_WRAP_S = 4 * 3600;

/** Octavas de la bruma y capas de precipitacion por calidad. */
export const WEATHER_DETAIL: Record<LightingQuality, { octaves: number; layers: number }> = {
  low: { octaves: 2, layers: 1 },
  medium: { octaves: 3, layers: 2 },
  high: { octaves: 4, layers: 3 },
};

/**
 * Clima de la escena (`scene.weather`, ADR-0023): un solo quad a pantalla completa. Sin entradas no
 * monta nada. Funde de una entrada a otra y se apaga solo (sin dibujar) cuando el clima es despejado.
 */
export function WeatherOverlay({ quality }: { quality: LightingQuality }) {
  const entries = useSceneStore((s) => s.scene.weather);
  return entries?.length ? <WeatherQuad quality={quality} /> : null;
}

const asColor = (target: Color, [r, g, b]: LightColor) => target.setRGB(r, g, b, SRGBColorSpace);

function WeatherQuad({ quality }: { quality: LightingQuality }) {
  const entries = useSceneStore((s) => s.scene.weather);
  const mesh = useRef<Mesh>(null);
  const state = useRef<{ now: WeatherState; entries: unknown }>({ now: CLEAR_WEATHER, entries: undefined });

  const resources = useMemo(() => {
    const color = () => ({ value: new Color() });
    const uniforms: Record<string, IUniform> = {
      uTime: { value: 0 }, uAspect: { value: 1 }, uWind: { value: 0 },
      uOctaves: { value: 3 }, uLayers: { value: 2 },
      uMist: { value: [0, 0, 0, 0] }, uMistParams: { value: [1, 1, 0] },
      uPrecip: { value: [0, 0, 0] }, uPrecipSpeed: { value: 1 }, uPrecipColor: color(),
      uShafts: { value: [0, 0, 0, 0] }, uShaftAngle: { value: 0 },
      uLightning: { value: [0, 0, 0, 0] }, uGloom: { value: [0, 0, 0, 0] },
    };
    const material = new ShaderMaterial({
      uniforms, vertexShader: WEATHER_VERTEX, fragmentShader: WEATHER_FRAGMENT,
      transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    });
    return { geometry: new PlaneGeometry(2, 2), material, scratch: new Color() };
  }, []);
  useEffect(() => () => { resources.geometry.dispose(); resources.material.dispose(); }, [resources]);

  useFrame(({ size }, delta) => {
    const quad = mesh.current;
    if (!quad) return;
    const current = state.current;
    const target = weatherState(activeWeather(entries, getConditionContext()));
    // Al cambiar de escena el clima no se funde desde el de la anterior: aparece como esta.
    if (current.entries !== entries) { current.entries = entries; current.now = target; }
    else current.now = blendWeather(current.now, target, 1 - Math.exp(-Math.max(0, delta) / WEATHER_FADE_S));
    const w = current.now;
    quad.visible = hasWeather(w);
    if (!quad.visible) return;

    const { material, scratch } = resources;
    const u = material.uniforms;
    const detail = WEATHER_DETAIL[quality];
    const timeMs = getLivingTime();
    const flash = w.lightning > 0 ? lightningFlash(timeMs, w.lightningInterval, w.lightningSeed) * w.lightning : 0;
    const set = (key: string, value: number[]) => { u[key]!.value = value; };
    u.uTime!.value = (timeMs / 1000) % TIME_WRAP_S;
    u.uAspect!.value = size.width / Math.max(1, size.height);
    u.uWind!.value = w.wind;
    u.uOctaves!.value = detail.octaves;
    u.uLayers!.value = detail.layers;
    asColor(scratch, w.mistColor); set("uMist", [scratch.r, scratch.g, scratch.b, w.mist]);
    set("uMistParams", [w.mistScale, w.mistHeight, 0]);
    set("uPrecip", [w.rain, w.snow, w.ash]);
    u.uPrecipSpeed!.value = w.precipSpeed;
    asColor(u.uPrecipColor!.value as Color, w.precipColor);
    asColor(scratch, w.shaftColor); set("uShafts", [scratch.r, scratch.g, scratch.b, w.shafts]);
    u.uShaftAngle!.value = (w.shaftAngle * Math.PI) / 180;
    asColor(scratch, w.lightningColor); set("uLightning", [scratch.r, scratch.g, scratch.b, flash]);
    asColor(scratch, w.gloomColor); set("uGloom", [scratch.r, scratch.g, scratch.b, w.gloom]);
  });

  return (
    <mesh ref={mesh} geometry={resources.geometry} material={resources.material}
      frustumCulled={false} renderOrder={WEATHER_RENDER_ORDER} raycast={() => null} visible={false} />
  );
}
