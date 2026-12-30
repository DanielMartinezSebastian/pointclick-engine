"use client";

import { useMemo, useRef } from "react";
import { Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector2, Vector4, type IUniform } from "three";
import { useInventoryStateStore, usePlacedItemsStateStore, useSceneStore, useWorldStateStore, type PrecipitationLayer, type PrecipitationSplash } from "@pointclick-engine/engine-core";
import { activeWeather, CLEAR_WEATHER, lightningFlash, planeParallaxShift, scoped } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";
import { getCameraFollowOffset, pixelStep, spriteRenderOrder, toPixels } from "../scene/cameraFollow";
import { getLivingTime } from "../scene/livingClock";
import { useStudioOverrides } from "../viewport/studioOverrides";
import type { LightingQuality } from "./backgroundLights";
import { Moon } from "./Moon";
import { PLAIN_ROWS, Stars } from "./Stars";
import { areaOf, precipitationLook, precipitationRenderOrder, splashPlaces } from "./precipitation";
import { LIGHTNING_FRAGMENT, PRECIPITATION_FRAGMENT, SPLASH_FRAGMENT, SPLASH_VERTEX, WEATHER_VERTEX } from "./weatherShader";

/** The weather as it is now, halfway between two entries if it is changing. `WeatherOverlay` writes it down. */
export const weatherNow = scoped(() => ({ now: CLEAR_WEATHER }));

/** The time of the shader goes back to 0 every so many hours so as not to lose floating point precision. */
const TIME_WRAP_S = 4 * 3600;
/** Pixels of the frame for each place where a drop may land, and most of them in an area. */
const ROOM_PER_DROP = 70, MOST_DROPS: Record<LightingQuality, number> = { low: 90, medium: 260, high: 600 };

/** The active entry of the weather; worked out again when the state changes. */
function useWeatherEntry() {
  const entries = useSceneStore((s) => s.scene.weather), sceneId = useSceneStore((s) => s.sceneId), flags = useWorldStateStore((s) => s.flags), visitedSceneIds = useWorldStateStore((s) => s.visitedSceneIds);
  const inventory = useInventoryStateStore((s) => s.slots), placedItems = usePlacedItemsStateStore((s) => s.items);
  return useMemo(() => activeWeather(entries, { flags, inventory, placedItems, sceneId, visitedSceneIds }), [entries, flags, inventory, placedItems, sceneId, visitedSceneIds]);
}

/** What the weather paints among the planes of the scene: rain, snow or ash, where it lands (`WeatherPrecipitation.layers` and `splashes`), far lightning, the stars and the moon. It goes inside the frame of the background. */
export function PrecipitationLayers({ width, height, quality }: { width: number; height: number; quality: LightingQuality }) {
  const entry = useWeatherEntry(), shown = useStudioOverrides(), falling = shown.weather ? entry?.precipitation : undefined, flashes = shown.weather ? entry?.lightning?.depth : undefined, stars = shown.sky && entry?.stars, moon = shown.sky && entry?.moon;
  if (!falling?.layers?.length && !falling?.splashes?.length && flashes === undefined && !stars && !moon) return null;
  return (
    <>
      {stars && <Stars stars={stars} height={height} />}
      {moon && <Moon moon={moon} width={width} height={height} />}
      {flashes !== undefined && <FarLightning depth={flashes} />}
      {falling?.layers?.map((layer, i) => <Curtain key={`layer-${i}`} layer={layer} index={i} width={width} height={height} />)}
      {falling?.splashes?.map((splash, i) => <Splashes key={`splash-${i}`} splash={splash} index={i} width={width} height={height} quality={quality} />)}
    </>
  );
}

/** A sky that flashes behind everything that is closer than it (`WeatherLightning.depth`). */
function FarLightning({ depth }: { depth: number }) {
  const mesh = useRef<Mesh>(null), planes = useSceneStore((s) => s.scene.planes), order = precipitationRenderOrder({ depth }, 0, planes);
  const { geometry, material, color } = useMemo(() => ({
    geometry: new PlaneGeometry(2, 2), color: new Color(),
    material: new ShaderMaterial({ uniforms: { uLightning: { value: new Vector4() } }, vertexShader: WEATHER_VERTEX, fragmentShader: LIGHTNING_FRAGMENT, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false }),
  }), []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(() => {
    const quad = mesh.current; if (!quad) return;
    const { now: w } = weatherNow.get(), flash = w.lightning > 0 ? lightningFlash(getLivingTime(), w.lightningInterval, w.lightningSeed) * w.lightning : 0; quad.visible = flash > 0.002; if (!quad.visible) return;
    color.setRGB(...w.lightningColor, SRGBColorSpace); ((quad.material as ShaderMaterial).uniforms.uLightning!.value as Vector4).set(color.r, color.g, color.b, flash);
  });
  return <mesh ref={mesh} name="lightning" geometry={geometry} material={material} renderOrder={order} frustumCulled={false} raycast={() => null} visible={false} />;
}

function Curtain({ layer, index, width, height }: { layer: PrecipitationLayer; index: number; width: number; height: number }) {
  const mesh = useRef<Mesh>(null), planes = useSceneStore((s) => s.scene.planes), order = precipitationRenderOrder(layer, index, planes);
  const { geometry, material } = useMemo(() => {
    const uniforms: Record<string, IUniform> = { uTime: { value: 0 }, uAspect: { value: 1 }, uWind: { value: 0 }, uPrecip: { value: [0, 0, 0] }, uPrecipSpeed: { value: 1 }, uPrecipColor: { value: new Color() }, uSheet: { value: 0 }, uSeed: { value: 0 }, uShift: { value: new Vector2() } };
    return { geometry: new PlaneGeometry(2, 2), material: new ShaderMaterial({ uniforms, vertexShader: WEATHER_VERTEX, fragmentShader: PRECIPITATION_FRAGMENT, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false }) };
  }, []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(({ size, camera }) => {
    const quad = mesh.current; if (!quad) return;
    const { now: w } = weatherNow.get(), amount = layer.amount ?? 1, u = (quad.material as ShaderMaterial).uniforms, total = w.rain + w.snow + w.ash; quad.visible = total * amount > 0.002; if (!quad.visible) return;
    u.uTime!.value = (getLivingTime() / 1000) % TIME_WRAP_S; u.uAspect!.value = size.width / Math.max(1, size.height); u.uWind!.value = w.wind; u.uPrecip!.value = [w.rain, w.snow, w.ash].map((v) => Math.min(1, v * amount)); u.uPrecipSpeed!.value = w.precipSpeed;
    (u.uPrecipColor!.value as Color).setRGB(...w.precipColor, SRGBColorSpace); u.uSheet!.value = precipitationLook(layer.depth); u.uSeed!.value = index * 3.7 + 1;
    // It stays in the scene when the camera moves: at its own distance, like a plane.
    const step = pixelStep(useSceneStore.getState().scene.pixelArt, height), [ox, oy] = getCameraFollowOffset(), [sx, sy] = toPixels(planeParallaxShift(layer.depth, [ox, oy]), step), seen = (camera as unknown as { zoom: number }).zoom || 1;
    (u.uShift!.value as Vector2).set((ox - sx) * seen / size.width, (oy - sy) * seen / size.height);
  });
  void width;
  return <mesh ref={mesh} name={`precipitation:${index}`} geometry={geometry} material={material} renderOrder={order} frustumCulled={false} raycast={() => null} visible={false} />;
}

function Splashes({ splash, index, width, height, quality }: { splash: PrecipitationSplash; index: number; width: number; height: number; quality: LightingQuality }) {
  const mesh = useRef<Mesh>(null), planes = useSceneStore((s) => s.scene.planes), pixelArt = useSceneStore((s) => s.scene.pixelArt), depth = splash.depth ?? 0, order = spriteRenderOrder({ id: "splash", depth: splash.baseZ === undefined ? depth : undefined, baseZ: splash.baseZ }, 0, planes) + index * 1e-5;
  const { geometry, material } = useMemo(() => {
    const step = pixelStep(pixelArt, height) ?? [height / PLAIN_ROWS, height / PLAIN_ROWS], columns = width / step[0], rows = height / step[1], places = splashPlaces(splash.area, Math.min(MOST_DROPS[quality], Math.ceil((areaOf(splash.area) * columns * rows) / ROOM_PER_DROP)), index + 1);
    const plane = new PlaneGeometry(1, 1), instanced = new InstancedBufferGeometry(); instanced.index = plane.index; instanced.setAttribute("position", plane.getAttribute("position")); instanced.setAttribute("uv", plane.getAttribute("uv")); instanced.instanceCount = places.length;
    // Each one on a whole pixel, with its own moment.
    instanced.setAttribute("aPlace", new InstancedBufferAttribute(new Float32Array(places.flatMap(([x, y]) => [(Math.floor(x * columns) + 0.5 - columns / 2) * step[0], (rows / 2 - Math.floor(y * rows)) * step[1]])), 2));
    const rows_ = splash.area.map(([, y]) => y), top = Math.min(...rows_), tall = Math.max(...rows_) - top || 1, far = splash.far ?? 1;
    instanced.setAttribute("aNear", new InstancedBufferAttribute(new Float32Array(places.map(([, y]) => far + ((1 - far) * (y - top)) / tall)), 1));
    instanced.setAttribute("aSeed", new InstancedBufferAttribute(new Float32Array(places.map((_, i) => ((i + 1) * 0.6180339887) % 1)), 1));
    const uniforms: Record<string, IUniform> = { uTime: { value: 0 }, uAmount: { value: 0 }, uPixel: { value: new Vector2(...step) }, uShift: { value: new Vector2() }, uColor: { value: new Color() }, uRipple: { value: splash.kind === "ripple" ? 1 : 0 }, uStrength: { value: splash.strength ?? 0.6 } };
    return { geometry: instanced, material: new ShaderMaterial({ uniforms, vertexShader: SPLASH_VERTEX, fragmentShader: SPLASH_FRAGMENT, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false }) };
  }, [splash, index, width, height, quality, pixelArt]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(() => {
    const drops = mesh.current; if (!drops) return;
    const { now: w } = weatherNow.get(), total = Math.min(1, (w.rain + w.snow + w.ash) * (splash.amount ?? 1)), u = (drops.material as ShaderMaterial).uniforms; drops.visible = total > 0.002; if (!drops.visible) return;
    u.uTime!.value = (getLivingTime() / 1000) % TIME_WRAP_S; u.uAmount!.value = total; if (splash.color) (u.uColor!.value as Color).set(splash.color); else (u.uColor!.value as Color).setRGB(...w.precipColor, SRGBColorSpace);
    const [sx, sy] = toPixels(planeParallaxShift(depth, getCameraFollowOffset()), pixelStep(pixelArt, height)); (u.uShift!.value as Vector2).set(sx, sy);
  });
  return <mesh ref={mesh} name={`splashes:${index}`} geometry={geometry} material={material} position={[0, 0, 0.03]} renderOrder={order} frustumCulled={false} raycast={() => null} visible={false} />;
}
