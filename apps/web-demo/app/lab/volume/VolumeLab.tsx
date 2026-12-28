"use client";

import { Suspense, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { CharacterSprite, type SpriteVolumeLighting } from "@pointclick-engine/engine-renderer-r3f";
import { SpriteLightHalo, toSpriteAnimation } from "@pointclick-engine/engine-renderer-r3f/advanced";
import type { SceneLight } from "@pointclick-engine/engine-core";
import type { Mesh } from "three";
import { DAVID_WITH_NORMALS } from "../../../demo-content/characters/david-volume";
import styles from "./volume.module.css";

type Pose = "idle" | "north" | "south" | "west" | "east" | "speaking";
type Settings = { side: number; height: number; depth: number; ambient: number; strength: number; mirror: boolean; sphere: boolean; on: boolean; kind: SceneLight["kind"]; color: string; pose: Pose; proxy: boolean; paused: boolean; rim: boolean; halo: boolean; rimStrength: number; haloStrength: number };
const INITIAL: Settings = { side: 0, height: 0.95, depth: 1.55, ambient: 0.05, strength: 1.4, mirror: false, sphere: false, on: true, kind: "point", color: "#ffd4aa", pose: "idle", proxy: false, paused: false, rim: true, halo: true, rimStrength: 1, haloStrength: 0.55 };
const subscribe = () => () => {};

function Pair({ settings: s, onReady }: { settings: Settings; onReady: () => void }) {
  const reported = useRef(false);
  useFrame(({ camera, size }) => {
    const zoom = Math.min(85, size.width / 6, size.height / 5);
    if (camera.zoom !== zoom) { camera.zoom = zoom; camera.updateProjectionMatrix(); }
    if (!reported.current) { reported.current = true; onReady(); }
  });
  return <>{[-1.45, 1.45].map((x, index) => <Figure key={index} x={x} strength={index ? s.strength : 0} settings={s} />)}</>;
}

function Figure({ x, strength, settings: s }: { x: number; strength: number; settings: Settings }) {
  const meshRef = useRef<Mesh>(null);
  const animation = useMemo(() => {
    const clip = s.pose === "speaking" ? DAVID_WITH_NORMALS.speaking! : DAVID_WITH_NORMALS.clips[s.pose];
    const resolved = s.sphere
      ? { frames: ["/assets/lab/volume/sphere.png"], normalFrames: ["/assets/lab/volume/sphere-normal.png"], fps: 1, flipX: false }
      : s.proxy
        ? { frames: ["/assets/sprites/david/david_idle.png"], normalFrames: ["/assets/lab/volume/david-idle-normal.png"], fps: 1, flipX: false }
        : toSpriteAnimation(clip);
    return { ...resolved, normalStrength: strength, flipX: Boolean(resolved.flipX) !== s.mirror,
      rimLight: { strength: s.rim && strength > 0 ? s.rimStrength : 0, width: 1.75 } };
  }, [s.sphere, s.mirror, s.pose, s.proxy, s.rim, s.rimStrength, strength]);
  const lighting = useMemo<SpriteVolumeLighting>(() => ({
    ambient: { color: "#ffffff", intensity: s.ambient },
    lights: s.on ? [{ id: "preview", kind: s.kind, position: [x + s.side, s.height, s.depth],
      color: s.color, radius: 10, intensity: 1.25, size: [1.4, 1.4],
      direction: [-s.side, -s.height, -s.depth], angle: Math.PI / 3, softness: 0.4 }] : [],
  }), [x, s]);
  return <group position={[x, 0, 0]}>
    <CharacterSprite meshRef={meshRef} animation={animation} lighting={lighting} isPaused={s.paused} scale={s.sphere ? [0.85, 0.85, 1] : [2.05, 2.05, 1]} />
    {s.halo && lighting.lights[0] && <SpriteLightHalo light={lighting.lights[0]} occluder={meshRef} strength={s.haloStrength} />}
  </group>;
}

export default function VolumeLab() {
  const [settings, setSettings] = useState(INITIAL);
  const [loadedContent, setLoadedContent] = useState("");
  const contentKey = `${settings.sphere}:${settings.proxy}:${settings.pose}`;
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const change = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((s) => ({ ...s, [key]: value }));
  return <main className={styles.lab}>
    <header><div><p>POINT & CLICK / LABORATORIO</p><h1>La luz dibuja el volumen.</h1></div><a href="/lab">Todos los labs ↗</a></header>
    <div className={styles.workspace}>
      <section>
        <div className={styles.labels}><span>Plano</span><span>Con relieve</span></div>
        <div className={styles.stage} data-testid="volume-stage" data-ready={loadedContent === contentKey} data-pose={settings.pose} data-source={settings.proxy ? "proxy" : "spritefusion"}>
          {mounted && <Canvas orthographic camera={{ position: [0, 0, 12], zoom: 85 }} dpr={[1, 1.5]} gl={{ antialias: false }}>
            <color attach="background" args={["#10151f"]} />
            <Suspense fallback={null}><Pair key={contentKey} settings={settings} onReady={() => setLoadedContent(contentKey)} /></Suspense>
          </Canvas>}
        </div>
        <p>La misma imagen recibe la misma luz. A la derecha, cada píxel tiene su propia orientación.</p>
        <p className={styles.note}>David utiliza mapas generados con Sprite Fusion Sprite Normals a partir de sus imágenes originales. Puedes compararlos con el proxy inicial. El relieve es estimado y esta prueba no añade autosombras.</p>
      </section>
      <aside aria-label="Controles del volumen">
        <fieldset><legend>David</legend>
          <label>Animación<select aria-label="Animación" value={settings.pose} onChange={(e) => setSettings((s) => ({ ...s, pose: e.target.value as Pose, proxy: false, sphere: false }))}>
            <option value="idle">Reposo</option><option value="north">Paseo de espaldas</option>
            <option value="south">Paseo de frente</option><option value="east">Paseo lateral</option>
            <option value="west">Paseo lateral reflejado</option><option value="speaking">Habla</option>
          </select></label>
          <label><input type="checkbox" checked={settings.paused} onChange={(e) => change("paused", e.target.checked)} /> Pausar animación</label>
          <label><input type="checkbox" checked={settings.proxy} onChange={(e) => setSettings((s) => ({ ...s, proxy: e.target.checked, pose: "idle", sphere: false }))} /> Comparar con proxy inicial</label>
        </fieldset>
        <fieldset><legend>Dirección de la luz</legend>
          <div className={styles.buttons}>
            <button onClick={() => change("side", -2.5)}>Izquierda</button>
            <button onClick={() => change("side", 0)}>Frente</button>
            <button onClick={() => change("side", 2.5)}>Derecha</button>
          </div>
          {([
            ["side", "Posición lateral", -4, 4], ["height", "Altura", -3, 3], ["depth", "Distancia frontal", -3, 5],
            ["ambient", "Luz ambiental", 0, 1], ["strength", "Relieve", 0, 2],
          ] as const).map(([key, label, min, max]) => <label key={key}>{label}<output>{settings[key].toFixed(2)}</output>
            <input aria-label={label} type="range" min={min} max={max} step="0.05" value={settings[key]} onChange={(e) => change(key, +e.target.value)} />
          </label>)}
          <label>Tipo de luz<select aria-label="Tipo de luz" value={settings.kind} onChange={(e) => change("kind", e.target.value as SceneLight["kind"])}>
            <option value="point">Puntual</option><option value="spot">Foco</option><option value="area">Área</option>
          </select></label>
          <label>Color<input aria-label="Color" type="color" value={settings.color} onChange={(e) => change("color", e.target.value)} /></label>
        </fieldset>
        <fieldset><legend>Contraluz</legend>
          <div className={styles.buttons}>
            <button onClick={() => setSettings((s) => ({ ...s, side: 0, depth: -1.55, on: true }))}>Detrás</button>
            <button onClick={() => setSettings((s) => ({ ...s, side: 0.8, depth: -1.55, on: true }))}>Asomar por un lado</button>
          </div>
          <label><input type="checkbox" checked={settings.rim} onChange={(e) => change("rim", e.target.checked)} /> Ribete de contraluz</label>
          <label>Intensidad del ribete<output>{settings.rimStrength.toFixed(2)}</output>
            <input aria-label="Intensidad del ribete" type="range" min="0" max="2" step="0.05" value={settings.rimStrength} onChange={(e) => change("rimStrength", +e.target.value)} /></label>
          <label><input type="checkbox" checked={settings.halo} onChange={(e) => change("halo", e.target.checked)} /> Halo detrás del personaje</label>
          <label>Intensidad del halo<output>{settings.haloStrength.toFixed(2)}</output>
            <input aria-label="Intensidad del halo" type="range" min="0" max="1.5" step="0.05" value={settings.haloStrength} onChange={(e) => change("haloStrength", +e.target.value)} /></label>
        </fieldset>
        <label><input type="checkbox" checked={settings.on} onChange={(e) => change("on", e.target.checked)} /> Luz encendida</label>
        <label><input type="checkbox" checked={settings.mirror} onChange={(e) => change("mirror", e.target.checked)} /> Reflejar personaje</label>
        <label><input type="checkbox" checked={settings.sphere} onChange={(e) => change("sphere", e.target.checked)} /> Esfera de calibración</label>
        <button onClick={() => setSettings(INITIAL)}>Restablecer</button>
      </aside>
    </div>
  </main>;
}
