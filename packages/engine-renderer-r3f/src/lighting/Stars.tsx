"use client";

import { useMemo, useRef } from "react";
import { AdditiveBlending, Color, Mesh, OrthographicCamera, PlaneGeometry, ShaderMaterial, Vector2, Vector3, type IUniform } from "three";
import { useSceneStore, type WeatherStars } from "@pointclick-engine/engine-core";
import { planeParallaxShift, shootingStarAt } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";
import { getCameraFollowOffset, pixelStep, toPixels } from "../scene/cameraFollow";
import { getLivingTime } from "../scene/livingClock";
import { precipitationRenderOrder } from "./precipitation";
import { STARS_FRAGMENT, WEATHER_VERTEX } from "./weatherShader";

/** Where they are if the scene does not say: as far as a sky. */
export const STARS_DEPTH = -0.94;
/** Rows of the picture that a scene which is not pixel art is measured with, and seconds they take to come out. */
export const PLAIN_ROWS = 360;
const COME_OUT_S = 1.5;

/** The stars of the sky (`SceneWeather.stars`), behind everything that is closer: the clouds that cross them, the hills, the frame of a window. */
export function Stars({ stars, height }: { stars: WeatherStars; height: number }) {
  const mesh = useRef<Mesh>(null), planes = useSceneStore((s) => s.scene.planes), depth = stars.depth ?? STARS_DEPTH, order = precipitationRenderOrder({ depth }, 0, planes), out = useRef(0);
  const { geometry, material } = useMemo(() => {
    const uniforms: Record<string, IUniform> = { uTime: { value: 0 }, uSize: { value: new Vector2(1, 1) }, uCell: { value: 1 }, uShift: { value: new Vector2() }, uAmount: { value: 0 }, uDown: { value: 0.5 }, uColor: { value: new Color() }, uShow: { value: 0 }, uFall: { value: new Vector3(0, 0, -1) }, uWay: { value: new Vector2(1, 0) } };
    return { geometry: new PlaneGeometry(2, 2), material: new ShaderMaterial({ uniforms, vertexShader: WEATHER_VERTEX, fragmentShader: STARS_FRAGMENT, transparent: true, blending: AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }) };
  }, []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(({ gl, camera }, delta) => {
    const quad = mesh.current; if (!quad) return;
    const u = (quad.material as ShaderMaterial).uniforms, size = gl.getDrawingBufferSize(u.uSize!.value as Vector2), step = pixelStep(useSceneStore.getState().scene.pixelArt, height), now = getLivingTime();
    // A star is a pixel of the game, wherever it is seen.
    const { top, bottom, zoom } = camera as OrthographicCamera, rows = step ? (top - bottom) / (zoom || 1) / step[1] : PLAIN_ROWS, cell = Math.max(1, size.y / rows);
    out.current = Math.min(1, out.current + Math.max(0, delta) / COME_OUT_S);
    u.uTime!.value = (now / 1000) % 3600; u.uCell!.value = cell; u.uAmount!.value = stars.amount; u.uDown!.value = stars.height ?? 0.5; u.uShow!.value = out.current; (u.uColor!.value as Color).set(stars.color ?? "#dfe9ff");
    // Still in the sky while the camera moves, at their own distance.
    const [ox, oy] = getCameraFollowOffset(), [sx, sy] = toPixels(planeParallaxShift(depth, [ox, oy]), step), unit = step ?? [height / PLAIN_ROWS, height / PLAIN_ROWS];
    (u.uShift!.value as Vector2).set(Math.round((ox - sx) / unit[0]), Math.round((oy - sy) / unit[1]));
    const falling = stars.shooting && shootingStarAt(now, stars.shooting.intervalSec ?? 25, stars.shooting.seed);
    if (falling) { (u.uFall!.value as Vector3).set(falling.x * size.x / cell, falling.y * size.y / cell, falling.life); (u.uWay!.value as Vector2).set(...falling.direction); } else (u.uFall!.value as Vector3).setZ(-1);
  });
  return <mesh ref={mesh} name="stars" geometry={geometry} material={material} renderOrder={order} frustumCulled={false} raycast={() => null} />;
}
