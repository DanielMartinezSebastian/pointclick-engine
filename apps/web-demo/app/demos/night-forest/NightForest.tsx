"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { createGameRuntime, resetGameState, useDialogStore, useSceneStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { GameViewportView, useGameViewportController, type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { ADVENTURE_CHARACTERS } from "../../../adventure-content";
import { adventureCharacter } from "../../../adventure-content/lighting";
import { FOREST_PLAYER_LIGHT, FOREST_RULES, FOREST_SCENE } from "../../../demo-content/night-forest";
import { lanternHeld, lanternItem } from "../../../demo-content/night-forest/held";
import { useMobileInputStore } from "../../store/mobileInputStore";
import styles from "./nightForest.module.css";

// Joystick táctil: solo en cliente (nipplejs necesita `window`) y solo se muestra con puntero táctil.
const Joystick = dynamic(() => import("../../components/Joystick"), { ssr: false });

// David con sus mapas de normales y luz de contorno: la linterna y los faroles lo modelan según de dónde llega la luz.
const FOREST_DAVID = adventureCharacter({ normals: true, normalStrength: 0.4, rimLight: { strength: 0.3, width: 2.5 } });

function Viewport({ runtime, quality }: { runtime: GameRuntime; quality: LightingQuality | undefined }) {
  const controller = useGameViewportController({ runtime, initialSceneId: FOREST_SCENE.id });
  return (
    <GameViewportView controller={controller} layout="container" character={FOREST_DAVID} characters={ADVENTURE_CHARACTERS}
      canPickupItems={false} lightingQuality={quality} spriteRuntimeProps={{ heldItem: lanternHeld, getMobileInput: useMobileInputStore.getState }} />
  );
}

export default function NightForest() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const [quality, setQuality] = useState<LightingQuality | undefined>(undefined);

  useEffect(() => {
    resetGameState();
    useDialogStore.getState().dismiss();
    // `?follow=0`: cámara quieta (para revisar la composición de las capas sin zoom ni parallax).
    const still = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("follow") === "0";
    // `?hide=mid-a,mid-b`: quita planos por id.
    const hide = (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("hide") : null)?.split(",") ?? [];
    const base0 = hide.length ? { ...FOREST_SCENE, planes: FOREST_SCENE.planes?.filter((p) => !hide.includes(p.id)) } : FOREST_SCENE;
    // `?weather=0`: sin clima de pantalla.
    const noWeather = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("weather") === "0";
    const base = noWeather ? { ...base0, weather: undefined } : base0;
    // Diagnóstico: `?fx=0` sin efectos de cámara, `?shadows=0` sin sombras de sprite.
    const q = (k: string) => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get(k) : null);
    const base2 = q("fx") === "0" ? { ...base, camera: { ...base.camera, effects: undefined } } : q("fx")?.startsWith("no") && q("fx") !== "nofocus" ? { ...base, camera: { ...base.camera, effects: { ...base.camera?.effects, [{ novig: "vignette", nograin: "grain", noca: "chromaticAberration" }[q("fx") as string] as "grain"]: 0 } } } : q("fx") === "nofocus" ? { ...base, camera: { ...base.camera, effects: { ...base.camera?.effects, focus: undefined } } } : base;
    const base3 = q("shadows") === "0" && base2.lighting ? { ...base2, lighting: { ...base2.lighting, spriteShadows: { strength: 0, maxLights: 0 } } } : base2;
    const base4 = q("nodark") === "1" ? { ...base3, planes: base3.planes?.map((p) => ({ ...p, dark: undefined })) } : base3;
    const scene = still ? { ...base4, camera: { ...base4.camera, follow: { x: 0, y: 0 } } } : base4;
    const created = createGameRuntime({
      scenes: [scene], items: [lanternItem], rules: FOREST_RULES, playerLight: structuredClone(FOREST_PLAYER_LIGHT),
    });
    useSceneStore.getState().setScene(scene.id, toRuntimeScene(scene));
    let active = true;
    queueMicrotask(() => { if (active) setRuntime(created); });
    try {
      // `?lighting=low|medium|high`: fija la calidad de luces (por defecto, automática).
      const q = new URLSearchParams(window.location.search).get("lighting");
      if (q === "low" || q === "medium" || q === "high") queueMicrotask(() => { if (active) setQuality(q); });
    } catch { /* Sin URL, calidad automática. */ }
    return () => { active = false; created.dispose(); resetGameState(); };
  }, []);

  return (
    <main className={styles.page}>
      <p className={styles.back}><a href="/demos">← Demos</a></p>
      <header className={styles.header}>
        <h1>Bosque nocturno · parallax en capas</h1>
        <p>Camina de lado: once planos a distintas profundidades y, al fondo, el castillo que se va descubriendo entre los árboles.</p>
      </header>
      <section className={styles.stage} data-testid="night-forest">
        {runtime && <Viewport runtime={runtime} quality={quality} />}
      </section>
      <div className={styles.joystick}><Joystick /></div>
      <p className={styles.note}>Clic para andar · clic en el santuario o en el castillo para mirarlos · con <code>?lighting=low</code> la calidad baja.</p>
    </main>
  );
}
