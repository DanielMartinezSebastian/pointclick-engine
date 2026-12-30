"use client";

import { useMemo } from "react";
import { Color, ShaderMaterial, Vector2, type OrthographicCamera } from "three";
import { useSceneStore, type WeatherMoon } from "@pointclick-engine/engine-core";
import { planeParallaxShift } from "@pointclick-engine/engine-core/advanced";
import { getCameraFollowOffset, pixelStep } from "../scene/cameraFollow";
import { PASS_VERTEX, PicturePass } from "./PicturePass";
import { precipitationRenderOrder } from "./precipitation";
import { PLAIN_ROWS, STARS_DEPTH } from "./Stars";
import { MOON_FRAGMENT } from "./weatherShader";

/** The moon of the sky (`SceneWeather.moon`): right after the stars, and behind everything that is closer. */
export function Moon({ moon, width, height }: { moon: WeatherMoon; width: number; height: number }) {
  const planes = useSceneStore((s) => s.scene.planes), depth = moon.depth ?? STARS_DEPTH;
  const materials = useMemo(() => [new ShaderMaterial({
    uniforms: { uSize: { value: new Vector2(1, 1) }, uMoon: { value: new Vector2() }, uRadius: { value: 1 }, uCell: { value: 1 }, uGlow: { value: 0 }, uColor: { value: new Color() } },
    vertexShader: PASS_VERTEX, fragmentShader: MOON_FRAGMENT, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, toneMapped: false,
  })], []);
  return <PicturePass name="moon" materials={materials} renderOrder={precipitationRenderOrder({ depth }, 1, planes)} onFrame={(u, { camera }) => {
    const size = u.uSize!.value as Vector2, step = pixelStep(useSceneStore.getState().scene.pixelArt, height), unit = step ?? [height / PLAIN_ROWS, height / PLAIN_ROWS];
    const { top, bottom, zoom } = camera as OrthographicCamera, cell = Math.max(1, size.y / ((top - bottom) / (zoom || 1) / unit[1])), offset = getCameraFollowOffset(), [sx, sy] = planeParallaxShift(depth, offset);
    // Its middle, on a whole pixel, at its own distance from the camera.
    const right = (moon.at[0] - 0.5) * width + sx - offset[0], down = (moon.at[1] - 0.5) * height - sy + offset[1];
    (u.uMoon!.value as Vector2).set(Math.round(size.x / cell / 2 + right / unit[0]) + 0.5, Math.round(size.y / cell / 2 + down / unit[1]) + 1);
    u.uCell!.value = cell; u.uRadius!.value = (moon.radius * height) / unit[1]; u.uGlow!.value = ((moon.glow ?? 0.48) * height) / unit[1]; (u.uColor!.value as Color).set(moon.color ?? "#ffffff");
  }} />;
}
