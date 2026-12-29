"use client";

// The exported drawings inside the real engine: its sprite, its normals and its lights. What is seen here is what a game will show.
import { Suspense, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { CharacterSprite, type SpriteVolumeLighting } from "@pointclick-engine/engine-renderer-r3f";
import { SpriteLightHalo } from "@pointclick-engine/engine-renderer-r3f/advanced";
import type { Mesh } from "three";
import styles from "./studio.module.css";

export type EngineFrames = { width: number; height: number; frames: string[]; normals: string[]; fps: number };
type Lamp = { x: number; y: number; z: number };

function Figure({ sprite, lamp, colour, ambient }: { sprite: EngineFrames; lamp: Lamp; colour: string; ambient: number }) {
  const mesh = useRef<Mesh>(null);
  // Whole screen pixels for each pixel of the drawing, as a pixel art scene does.
  useFrame(({ camera, size, gl }) => {
    const ratio = gl.getPixelRatio(), k = Math.max(1, Math.floor(Math.min(size.width / sprite.width, size.height / sprite.height) * ratio * .86)), zoom = k * sprite.height / 2 / ratio;
    if (camera.zoom !== zoom) { camera.zoom = zoom; camera.updateProjectionMatrix(); }
  });
  const animation = useMemo(() => ({ frames: sprite.frames, normalFrames: sprite.normals, normalStrength: 1, fps: sprite.fps, loop: true, flipX: false }), [sprite]);
  const lighting = useMemo<SpriteVolumeLighting>(() => ({ ambient: { color: "#c4d3ff", intensity: ambient }, lights: [{ id: "lamp", kind: "point", position: [lamp.x, lamp.y, lamp.z], color: colour, radius: 7, intensity: 1.35 }] }), [lamp, colour, ambient]);
  return <><CharacterSprite meshRef={mesh} animation={animation} lighting={lighting} scale={[1, 1, 1]} /><SpriteLightHalo light={lighting.lights[0]!} occluder={mesh} strength={.5} /></>;
}

export default function EngineLight({ sprite }: { sprite: EngineFrames | null }) {
  const [lamp, setLamp] = useState<Lamp>({ x: -.9, y: .5, z: 1.1 }), [colour, setColour] = useState("#ffd4a0"), [ambient, setAmbient] = useState(18);
  return <>
    <div className={`${styles.stage} ${styles.engineStage}`} role="img" aria-label="Sprite exportado, iluminado por el motor" onPointerMove={(e) => {
      const r = e.currentTarget.getBoundingClientRect(); setLamp((l) => ({ ...l, x: ((e.clientX - r.left) / r.width - .5) * 3.2, y: (.5 - (e.clientY - r.top) / r.height) * 3 }));
    }}>
      {sprite && <Canvas orthographic flat camera={{ position: [0, 0, 5], zoom: 100 }} gl={{ antialias: false }} dpr={[1, 2]}>
        <Suspense fallback={null}><Figure key={sprite.frames[0]} sprite={sprite} lamp={lamp} colour={colour} ambient={ambient / 100} /></Suspense>
      </Canvas>}
    </div>
    <div className={styles.engineControls}>
      <label>Lámpara <input type="color" aria-label="Color de la lámpara" value={colour} onChange={(e) => setColour(e.target.value)} /></label>
      <label>Cercanía <input type="range" min={-1.5} max={2.5} step={.1} value={lamp.z} aria-label="Cercanía de la lámpara" onChange={(e) => setLamp((l) => ({ ...l, z: Number(e.target.value) }))} /></label>
      <label>Ambiente <input type="range" min={0} max={100} value={ambient} aria-label="Luz de ambiente del motor" onChange={(e) => setAmbient(Number(e.target.value))} /></label>
    </div>
  </>;
}
