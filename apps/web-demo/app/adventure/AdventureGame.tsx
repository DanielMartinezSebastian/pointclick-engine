"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

import {
  GameViewportView,
  useGameViewportController,
  useI18n,
} from "@pointclick-engine/engine-renderer-r3f";
import {
  createGameRuntime,
  getGameRuntime,
  useSceneStore,
  type GameRuntime,
} from "@pointclick-engine/engine-core";

import { ADVENTURE_CHARACTERS } from "../../adventure-content";
import { FLASHLIGHT_ITEM_ID, flashlightHeld } from "../../adventure-content/flashlight";
import { publishedAdventureScenes, useAdventureLighting } from "./useAdventureLighting";
import { PixelLoader } from "../components/PixelLoader";
import { webAudioAdapter } from "../lib/platform-web-audio";
import { isFastTestMode } from "../lib/fastTestMode";
import { useInventoryStore } from "../store/inventoryStore";
import { useMobileInputStore } from "../store/mobileInputStore";
import { AdventureCursor } from "./AdventureCursor";
import { AdventureDragGhost, AdventureInventory } from "./AdventureInventory";
import { BackgroundProjection } from "./BackgroundProjection";
import styles from "./adventure.module.css";
import {
  ADVENTURE_RUNTIME_CONFIG,
  ADVENTURE_VIEWPORT_OPTIONS,
  adventureAudioSettings,
  hydrateAdventure,
} from "./adventureRuntime";

// Joystick táctil: solo en cliente (nipplejs necesita `window`).
const Joystick = dynamic(() => import("../components/Joystick"), { ssr: false });

/** Hace hablar al Programador: sonido de letra aleatorio del bocadillo. */
function playSpeechLetter(): void {
  const n = Math.floor(Math.random() * 4) + 1;
  const url = `/assets/audio/sfx/speak (${n}).mp3`;
  webAudioAdapter.playSound({ id: url, url, category: "sfx" }, { volume: 0.35 });
}

/**
 * Posicion del jugador para el smoke (`data-player="x,y,z"`, sin efecto visual). Se escribe desde
 * una suscripcion al store para no volver a pintar el juego en cada paso.
 */
function PlayerStatus() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      useSceneStore.subscribe((state) => {
        ref.current?.setAttribute("data-player", state.playerPosition.join(","));
        // Paseo en curso: el smoke no da a David por llegado mientras dure (aunque tarde en arrancar).
        ref.current?.setAttribute("data-walking", String(Boolean(state.playerWalkingState?.isActive)));
        // Ambiente aplicado: el smoke comprueba que un ajuste del afinador llega a la partida.
        ref.current?.setAttribute("data-ambient", String(state.scene?.lighting?.ambient.intensity ?? ""));
      }),
    [],
  );
  return <div hidden ref={ref} data-testid="adventure-player" />;
}

function AdventureViewport({
  runtime,
  debug,
}: {
  runtime: GameRuntime;
  debug: boolean;
}) {
  const { t } = useI18n();
  const character = useAdventureLighting(runtime);
  const [sceneReady, setSceneReady] = useState(false);
  const handleSceneReady = useCallback(() => setSceneReady(true), []);

  // Expone el sceneStore (solo con debug) para inspeccionar la escena desde fuera.
  useEffect(() => {
    if (!debug) return;
    (window as unknown as Record<string, unknown>).__sceneStore = useSceneStore;
    return () => {
      delete (window as unknown as Record<string, unknown>).__sceneStore;
    };
  }, [debug]);

  // Los ajustes de audio (en memoria) gobiernan el adaptador web.
  useEffect(() => {
    const apply = (state: ReturnType<typeof adventureAudioSettings.getState>) => {
      webAudioAdapter.setMuted("master", state.masterMuted);
      webAudioAdapter.setMuted("music", state.musicMuted);
      webAudioAdapter.setMuted("sfx", state.sfxMuted);
      webAudioAdapter.setVolume("master", state.masterVolume);
      webAudioAdapter.setVolume("music", state.musicVolume);
      webAudioAdapter.setVolume("sfx", state.sfxVolume);
    };
    apply(adventureAudioSettings.getState());
    return adventureAudioSettings.subscribe(apply);
  }, []);

  const controller = useGameViewportController({
    ...ADVENTURE_VIEWPORT_OPTIONS,
    runtime,
    debug,
  });
  const { draggedStack, inventorySlots, clearDrag, showSpeechBubble } = controller;

  // Soltar un ítem sobre OTRO slot ocupado los combina (`inventory:combine`). Con un slot vacío,
  // el mismo ítem o la escena, la suelta sigue su camino de siempre.
  const handleDropOnSlot = useCallback(
    (slotIndex: number): boolean => {
      const target = inventorySlots[slotIndex];
      if (!draggedStack || !target) return false;
      // Soltar un ítem sobre su propio slot lo usa (la linterna se enciende y se apaga).
      if (slotIndex === draggedStack.fromSlotIndex) {
        (runtime ?? getGameRuntime())?.executeCommand({ type: "inventory:use", itemId: draggedStack.stack.id });
        clearDrag();
        return true;
      }
      if (target.id === draggedStack.stack.id) return false;
      (runtime ?? getGameRuntime())?.executeCommand({
        type: "inventory:combine",
        itemId: draggedStack.stack.id,
        withItemId: target.id,
      });
      clearDrag();
      return true;
    },
    [clearDrag, draggedStack, inventorySlots, runtime],
  );

  // Combinación imposible: una frase, y los ítems siguen donde estaban.
  useEffect(() => {
    return runtime.on("item:combineFailed", () => {
      showSpeechBubble(t("adv.combineFailed"), { dialogKey: "adv.combineFailed" });
    });
  }, [runtime, showSpeechBubble, t]);

  // F enciende y apaga la linterna (como «usar» desde el inventario). Sin ella no hace nada.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "KeyF" || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      runtime.executeCommand({ type: "inventory:use", itemId: FLASHLIGHT_ITEM_ID });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [runtime]);

  const isInventoryOpen = useInventoryStore((s) => s.isOpen);
  const toggleInventory = useInventoryStore((s) => s.toggle);

  const overlay = (
    <>
      {/* Estado observable para el smoke: bocadillo visible y escena actual (sin efecto visual). */}
      <div
        hidden
        data-testid="adventure-status"
        data-speech={controller.speechVisible ? "on" : "off"}
        data-scene={controller.sceneId}
      />
      <PlayerStatus />
      <PixelLoader ready={sceneReady} />
    </>
  );

  return (
    <main className={styles.shell}>
      <div className={styles.stage} data-testid="adventure-stage">
        <GameViewportView
          layout="container"
          controller={controller}
            character={character}
          characters={ADVENTURE_CHARACTERS}
          debug={debug}
          onSceneReady={handleSceneReady}
          spriteRuntimeProps={{
            ...(isFastTestMode() ? { speechCharsPerSecond: Number.POSITIVE_INFINITY } : {}),
            onSpeechLetterSound: playSpeechLetter,
            getMobileInput: useMobileInputStore.getState,
            heldItem: flashlightHeld,
          }}
          overlay={overlay}
          canvasChildren={<><AdventureCursor />{isFastTestMode() && <BackgroundProjection />}</>}
        />
      </div>
      <div className={styles.joystick}><Joystick /></div>
      <AdventureInventory
        isOpen={isInventoryOpen}
        slots={controller.inventorySlots}
        onToggle={toggleInventory}
        onStartDrag={controller.handleStartInventoryDrag}
        isDragging={controller.draggedStack !== null}
        onDropOnSlot={handleDropOnSlot}
      />
      {controller.draggedStack && (
        <AdventureDragGhost
          stack={controller.draggedStack.stack}
          pointerX={controller.draggedStack.pointerX}
          pointerY={controller.draggedStack.pointerY}
        />
      )}
      {controller.speechVisible && <p className={styles.speech} role="status" aria-live="polite">{controller.speechText}</p>}
    </main>
  );
}

/**
 * Juego de la aventura. Crea el runtime en un efecto (con su dispose en el cleanup) y monta el
 * viewport cuando ya existe: los efectos de los hijos corren antes que los del padre, y la siembra
 * de la escena inicial necesita el runtime y el audio ya suscritos (StrictMode es seguro).
 */
export function AdventureGame({
  debug = false,
  onCredits,
}: {
  debug?: boolean;
  /** Se llama cuando el guion dispara el manejador `credits`. */
  onCredits: () => void;
}) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);

  useEffect(() => {
    // La partida guardada (si la hay) vuelca el inventario, los ítems y los flags antes de montar.
    hydrateAdventure();
    const created = createGameRuntime({ ...ADVENTURE_RUNTIME_CONFIG, scenes: publishedAdventureScenes(),
      playerLight: structuredClone(ADVENTURE_RUNTIME_CONFIG.playerLight) });
    const offCredits = created.registerHandler("credits", () => onCredits());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publica el runtime para que el viewport se monte cuando ya existe
    setRuntime(created);
    return () => {
      offCredits();
      created.dispose();
      setRuntime(null);
    };
  }, [onCredits]);

  return runtime ? <AdventureViewport runtime={runtime} debug={debug} /> : null;
}
