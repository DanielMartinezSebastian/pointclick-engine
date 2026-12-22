"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { NearestFilter, SRGBColorSpace, TextureLoader, type Mesh } from "three";
import {
  createGameRuntime,
  evaluateCinematic,
  resetGameState,
  toRuntimeScene,
  useSceneStore,
  type GameRuntime,
  type GameVec3,
  type SceneLight,
} from "@pointclick-engine/engine-core";
import {
  actorRenderOrder,
  GameViewportView,
  RuntimeLightHalos,
  sceneHaloOcclusion,
  setRuntimeLights,
  SpriteLightHalo,
  useGameViewportController,
  useSpriteLightTint,
  type LightingQuality,
} from "@pointclick-engine/engine-renderer-r3f";
import { CITY_CAR, CITY_SCENES, CITY_SEQUENCE, carFrame, carLensGlows } from "../../../demo-content/city-cinematic";
import styles from "./cityCinematic.module.css";

/**
 * Reloj de la cinemática: el tiempo sale siempre de `base + (ahora − desde) · velocidad`, sin sumar deltas, así que
 * pausar, buscar o cambiar de velocidad no acumula error y el mismo instante da la misma imagen.
 */
type Clock = { base: number; since: number; speed: number; playing: boolean };
const nowSeconds = () => performance.now() / 1000;
const timeOf = (c: Clock) => Math.min(CITY_SEQUENCE.duration, c.base + (c.playing ? (nowSeconds() - c.since) * c.speed : 0));

/** El coche: un sprite de ocho vistas en la escena del plano, con su tinte de luz y las luces que lleva. */
function CinematicCar({ clockRef, quality, onFrame }: { clockRef: { current: Clock }; quality: LightingQuality; onFrame: (t: number, shot: string, view: number) => void }) {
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

  useFrame(() => {
    const c = clockRef.current;
    const t = timeOf(c);
    if (c.playing && t >= CITY_SEQUENCE.duration) clockRef.current = { ...c, base: CITY_SEQUENCE.duration, playing: false };
    const frame = evaluateCinematic(CITY_SEQUENCE, t);
    const scene = CITY_SCENES.find((s) => s.id === frame.shot.sceneId)!;
    // Corte de plano: la escena del plano nuevo entra de golpe (sin fundido).
    if (useSceneStore.getState().sceneId !== scene.id) useSceneStore.getState().setScene(scene.id, toRuntimeScene(scene));
    setRuntimeLights(frame.lights);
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
      glows.current = carLensGlows(cell, [mesh.position.x, mesh.position.y, mesh.position.z], [w, h]);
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
      <RuntimeLightHalos meshRef={meshRef} quality={quality} />
      {[0, 1, 2, 3].map((i) => (
        <SpriteLightHalo key={i} light={() => glows.current[i] ?? null} occluder={meshRef} onlyBehind={false} getSceneOcclusion={sceneHaloOcclusion} />
      ))}
    </>
  );
}

function Viewport({ runtime, clockRef, quality, onFrame, onReady }: {
  runtime: GameRuntime; clockRef: { current: Clock }; quality: LightingQuality | undefined;
  onFrame: (t: number, shot: string, view: number) => void; onReady: () => void;
}) {
  const controller = useGameViewportController({ runtime, initialSceneId: CITY_SCENES[0]!.id });
  return (
    <GameViewportView controller={controller} layout="container" showPlayer={false} canPickupItems={false}
      lightingQuality={quality} onBackgroundReady={onReady}
      canvasChildren={<CinematicCar clockRef={clockRef} quality={quality ?? "medium"} onFrame={onFrame} />} />
  );
}

const SHOT_NAMES: Record<string, string> = { establishing: "Plano general", columns: "Pórtico", corner: "Esquina" };
const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

export default function CityCinematic() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const clock = useRef<Clock>({ base: 0, since: nowSeconds(), speed: 1, playing: false });
  const [time, setTime] = useState(0), [shot, setShot] = useState("establishing"), [view, setView] = useState(2);
  const [playing, setPlaying] = useState(false), [speed, setSpeed] = useState(1), [ready, setReady] = useState(false);
  const [quality, setQuality] = useState<LightingQuality | undefined>(undefined);
  const lastUi = useRef(0);

  useEffect(() => {
    resetGameState();
    const first = CITY_SCENES[0]!;
    useSceneStore.getState().setScene(first.id, toRuntimeScene(first));
    const created = createGameRuntime({ scenes: CITY_SCENES });
    let active = true;
    queueMicrotask(() => { if (active) setRuntime(created); });
    try {
      const params = new URLSearchParams(window.location.search);
      // `?t=14`: abre parada en ese instante (para revisar un fotograma o comprobarlo en un smoke).
      const start = Number(params.get("t"));
      if (Number.isFinite(start) && start > 0) clock.current = { ...clock.current, base: Math.min(CITY_SEQUENCE.duration, start) };
      const q = params.get("lighting");
      if (q === "low" || q === "medium" || q === "high") queueMicrotask(() => { if (active) setQuality(q); });
    } catch { /* Sin URL, calidad automática. */ }
    return () => { active = false; created.dispose(); resetGameState(); };
  }, []);

  // El fotograma informa al panel unas diez veces por segundo (y siempre al parar).
  const onFrame = useCallback((t: number, s: string, v: number) => {
    const now = performance.now();
    if (now - lastUi.current < 100 && clock.current.playing) return;
    lastUi.current = now;
    setTime(t); setShot(s); setView(v);
    if (!clock.current.playing) setPlaying(false);
  }, []);
  const onReady = useCallback(() => setReady(true), []);

  const set = (next: Partial<Clock>) => {
    const c = clock.current, t = timeOf(c);
    clock.current = { ...c, base: t, since: nowSeconds(), ...next };
  };
  const toggle = () => {
    const c = clock.current;
    if (!c.playing && timeOf(c) >= CITY_SEQUENCE.duration) set({ base: 0, playing: true });
    else set({ playing: !c.playing });
    setPlaying(clock.current.playing);
  };
  const seek = (t: number) => { set({ base: Math.max(0, Math.min(CITY_SEQUENCE.duration, t)) }); setTime(clock.current.base); };
  const restart = () => { set({ base: 0, playing: true }); setPlaying(true); };
  const changeSpeed = (s: number) => { set({ speed: s }); setSpeed(s); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === "Space") { e.preventDefault(); toggle(); }
      if (e.key === "ArrowRight") seek(timeOf(clock.current) + 1 / 12);
      if (e.key === "ArrowLeft") seek(timeOf(clock.current) - 1 / 12);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Mini ciudad · cinemática 2.5D</h1>
        <p>Un coche con dos faros reales del motor: las columnas y las farolas tapan su luz y la proyectan en sombra.</p>
      </header>
      <section className={styles.stage} data-testid="city-cinematic" data-time={time.toFixed(2)} data-shot={shot} data-view={view} data-ready={ready ? "yes" : "no"}>
        {runtime && <Viewport runtime={runtime} clockRef={clock} quality={quality} onFrame={onFrame} onReady={onReady} />}
      </section>
      <div className={styles.controls}>
        <button type="button" onClick={toggle} aria-label={playing ? "Pausa" : "Reproducir"}>{playing ? "❚❚" : "▶"}</button>
        <button type="button" onClick={restart} aria-label="Reiniciar">⟲</button>
        <input aria-label="Tiempo" type="range" min={0} max={CITY_SEQUENCE.duration} step={1 / 24} value={time}
          onChange={(e) => seek(e.target.valueAsNumber)} />
        <output className={styles.time}>{fmt(time)} / {fmt(CITY_SEQUENCE.duration)}</output>
        <select aria-label="Velocidad" value={speed} onChange={(e) => changeSpeed(Number(e.target.value))}>
          {[0.25, 0.5, 1, 2].map((s) => <option key={s} value={s}>{s}×</option>)}
        </select>
        <span className={styles.shot}>{SHOT_NAMES[shot] ?? shot}</span>
      </div>
      <ol className={styles.shots}>
        {CITY_SEQUENCE.shots.map((s) => (
          <li key={s.id}><button type="button" onClick={() => seek(s.start)} aria-current={s.id === shot ? "step" : undefined}>
            {SHOT_NAMES[s.id] ?? s.id} <small>{fmt(s.start)}</small></button></li>
        ))}
      </ol>
      <p className={styles.note}>Espacio: reproducir o pausar · ← →: un fotograma de 12 fps. Láminas renderizadas del blockout de la
        fase 23 con la cámara del motor; coche: hoja de ocho vistas.</p>
    </main>
  );
}
