"use client";

import { useMemo, useRef } from "react";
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
import { useEffect, useFrame } from "../game";
import { getLivingTime } from "../scene/livingClock";
import type { LightingQuality } from "./backgroundLights";
import { weatherNow } from "./PrecipitationLayers";
import { WEATHER_FRAGMENT, WEATHER_VERTEX } from "./weatherShader";

/** Seconds the weather takes to blend into another entry (time constant of the smoothing). */
export const WEATHER_FADE_S = 1.5;
/** Above the floor and the planes in front (10000), below the bubbles (20000). */
export const WEATHER_RENDER_ORDER = 10500;
/** The time of the shader goes back to 0 every so many hours so as not to lose floating point precision. */
const TIME_WRAP_S = 4 * 3600;

/** Octaves of the haze and layers of precipitation by quality. */
export const WEATHER_DETAIL: Record<LightingQuality, { octaves: number; layers: number }> = {
  low: { octaves: 2, layers: 1 },
  medium: { octaves: 3, layers: 2 },
  high: { octaves: 4, layers: 3 },
};

/**
 * Weather of the scene (`scene.weather`, ADR-0023): a single full-screen quad. Without entries it mounts nothing. It blends one entry into another
 * and switches itself off (without drawing) when the weather is clear.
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
    const entry = activeWeather(entries, getConditionContext()), target = weatherState(entry);
    // On changing scene the weather does not blend from the previous one: it appears as it is.
    if (current.entries !== entries) { current.entries = entries; current.now = target; }
    else current.now = blendWeather(current.now, target, 1 - Math.exp(-Math.max(0, delta) / WEATHER_FADE_S));
    const w = weatherNow.get().now = current.now;
    quad.visible = hasWeather(w);
    if (!quad.visible) return;

    const { material, scratch } = resources;
    const u = material.uniforms;
    const detail = WEATHER_DETAIL[quality];
    const timeMs = getLivingTime();
    // Far away, it is painted among the planes too.
    const flash = w.lightning > 0 && entry?.lightning?.depth === undefined ? lightningFlash(timeMs, w.lightningInterval, w.lightningSeed) * w.lightning : 0;
    const set = (key: string, value: number[]) => { u[key]!.value = value; };
    u.uTime!.value = (timeMs / 1000) % TIME_WRAP_S;
    u.uAspect!.value = size.width / Math.max(1, size.height);
    u.uWind!.value = w.wind;
    u.uOctaves!.value = detail.octaves;
    u.uLayers!.value = detail.layers;
    asColor(scratch, w.mistColor); set("uMist", [scratch.r, scratch.g, scratch.b, w.mist]);
    set("uMistParams", [w.mistScale, w.mistHeight, 0]);
    // Among the planes, it is painted there (`PrecipitationLayers`).
    set("uPrecip", entry?.precipitation?.layers?.length ? [0, 0, 0] : [w.rain, w.snow, w.ash]);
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
