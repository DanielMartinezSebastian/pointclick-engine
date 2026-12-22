"use client";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { NearestFilter, SRGBColorSpace, TextureLoader, type Mesh } from "three";
import {
  evaluateCinematic,
  toRuntimeScene,
  useSceneStore,
  type GameSceneConfig,
  type GameVec3,
  type SceneLight,
} from "@pointclick-engine/engine-core";
import {
  actorRenderOrder,
  RuntimeLightHalos,
  sceneHaloOcclusion,
  setRuntimeLights,
  SpriteLightHalo,
  useSpriteLightTint,
  type LightingQuality,
} from "@pointclick-engine/engine-renderer-r3f";
import { CITY_CAR, CITY_SCENES, CITY_SEQUENCE, carFrame, carLensGlows } from "../../../demo-content/city-cinematic";

/**
 * Reloj de la cinemática: el tiempo sale siempre de `base + (ahora − desde) · velocidad`, sin sumar deltas, así que
 * pausar, buscar o cambiar de velocidad no acumula error y el mismo instante da la misma imagen.
 */
export type CinematicClock = { base: number; since: number; speed: number; playing: boolean };
export const nowSeconds = () => performance.now() / 1000;
export const timeOf = (c: CinematicClock) => Math.min(CITY_SEQUENCE.duration, c.base + (c.playing ? (nowSeconds() - c.since) * c.speed : 0));

/** Qué luces del coche se ven (el laboratorio de efectos las enciende y apaga por separado). */
export type CarLightOptions = {
  /** Los faros alumbran (luces de la escena). Por defecto sí. */
  headlights?: boolean;
  /** Multiplica la intensidad de los faros. Por defecto 1. */
  headlightIntensity?: number;
  /** Brillo de las lentes sobre el sprite. Por defecto sí. */
  lensGlows?: boolean;
  /** Halos de las luces de la escena (farolas, neón, deslumbramiento de los faros). Por defecto sí. */
  sceneHalos?: boolean;
};

type Props = {
  clockRef: { current: CinematicClock };
  quality: LightingQuality;
  onFrame: (t: number, shot: string, view: number) => void;
  /** La escena de cada plano; por defecto la de la cinemática. El laboratorio la devuelve con sus ajustes. */
  sceneFor?: (sceneId: string) => GameSceneConfig;
  /** Cambia cuando cambian los ajustes de la escena: se vuelve a poner aunque el plano sea el mismo. */
  sceneKey?: string;
  lights?: CarLightOptions;
};

const defaultScene = (id: string) => CITY_SCENES.find((s) => s.id === id)!;

/** El coche: un sprite de ocho vistas (y el giro) en la escena del plano, con su tinte de luz y las luces que lleva. */
export function CinematicCar({ clockRef, quality, onFrame, sceneFor = defaultScene, sceneKey = "", lights = {} }: Props) {
  const texture = useLoader(TextureLoader, CITY_CAR.image);
  const car = useMemo(() => {
    const t = texture.clone();
    t.colorSpace = SRGBColorSpace;
    t.magFilter = NearestFilter;
    t.minFilter = NearestFilter;
    t.generateMipmaps = false;
    t.repeat.set(1 / CITY_CAR.columns, 1 / CITY_CAR.rows);
    t.needsUpdate = true;
    return t;
  }, [texture]);
  useEffect(() => () => car.dispose(), [car]);
  const meshRef = useRef<Mesh>(null);
  const feet = useRef<GameVec3>([0, 0, 0]);
  const getFeet = useCallback(() => feet.current, []);
  useSpriteLightTint(meshRef, getFeet, quality, undefined, "characters");
  // Brillo de las lentes que enseña el fotograma (lo lee cada halo en su fotograma); como mucho cuatro a la vez.
  const glows = useRef<SceneLight[]>([]);
  // La escena puesta (plano y ajustes): se repone al cambiar cualquiera de los dos.
  const applied = useRef("");
  const { headlights = true, headlightIntensity = 1, lensGlows = true, sceneHalos = true } = lights;

  useFrame(() => {
    const c = clockRef.current;
    const t = timeOf(c);
    if (c.playing && t >= CITY_SEQUENCE.duration) clockRef.current = { ...c, base: CITY_SEQUENCE.duration, playing: false };
    const frame = evaluateCinematic(CITY_SEQUENCE, t);
    const scene = sceneFor(frame.shot.sceneId);
    // Corte de plano: la escena del plano nuevo entra de golpe (sin fundido).
    const key = `${scene.id}|${sceneKey}`;
    if (applied.current !== key || useSceneStore.getState().sceneId !== scene.id) {
      applied.current = key;
      useSceneStore.getState().setScene(scene.id, toRuntimeScene(scene));
    }
    setRuntimeLights(frame.lights.flatMap((light) => light.kind !== "spot" ? [light]
      : headlights ? [headlightIntensity === 1 ? light : { ...light, intensity: light.intensity * headlightIntensity }] : []));
    feet.current = frame.actor.position;
    const mesh = meshRef.current;
    if (mesh) {
      const scale = frame.shot.space.scale;
      const [w, h] = [CITY_CAR.size[0] * scale, CITY_CAR.size[1] * scale];
      mesh.scale.set(w, h, 1);
      // El ancla de la celda (su punto de apoyo) va en los pies: el centro del cuadro queda por encima.
      const [cw, ch] = CITY_CAR.cell, [ax, ay] = CITY_CAR.anchor;
      const [x, y, z] = frame.actor.position;
      mesh.position.set(x + (0.5 - ax / cw) * w, y + (ay / ch - 0.5) * h, z);
      mesh.renderOrder = actorRenderOrder(scene, z);
      const cell = carFrame(frame.actor.heading, frame.actor.view);
      // UV con el origen abajo: la fila 0 del atlas es la de arriba.
      car.offset.set(cell.column / CITY_CAR.columns, 1 - (cell.row + 1) / CITY_CAR.rows);
      glows.current = lensGlows ? carLensGlows(cell, [mesh.position.x, mesh.position.y, mesh.position.z], [w, h]) : [];
    }
    onFrame(frame.time, frame.shot.id, frame.actor.view);
  });
  useEffect(() => () => setRuntimeLights([]), []);

  return (
    <>
      <mesh ref={meshRef} raycast={() => null}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={car} transparent alphaTest={0.4} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Halos de la escena (farolas, neón, deslumbramiento de los faros): el coche los tapa al pasar delante. */}
      {sceneHalos && <RuntimeLightHalos meshRef={meshRef} quality={quality} />}
      {[0, 1, 2, 3].map((i) => (
        <SpriteLightHalo key={i} light={() => glows.current[i] ?? null} occluder={meshRef} onlyBehind={false} getSceneOcclusion={sceneHaloOcclusion} />
      ))}
    </>
  );
}
