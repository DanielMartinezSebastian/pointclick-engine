"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Joystick from "../components/Joystick";

import {
  GameViewportView,
  useGameViewportController,
  useI18n,
  usePointedHotspot,
} from "@pointclick-engine/engine-renderer-r3f";
import {
  createGameRuntime,
  getGameRuntime,
  registerDictionaries,
  useSceneStore,
  type GameRuntime,
} from "@pointclick-engine/engine-core";

import { textsWithWork, withWork } from "@pointclick-engine/engine-core/advanced";
import { editorAsked, useEditedGame, useGameWork, useStudioFromUrl } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ADVENTURE_CHARACTERS, adventureDictionaries } from "../../adventure-content";
import { FLASHLIGHT_ITEM_ID, flashlightHeld } from "../../adventure-content/flashlight";
import { publishedAdventureScenes, useAdventureLighting } from "./useAdventureLighting";
import { PixelLoader } from "../components/PixelLoader";
import { webAudioAdapter } from "../lib/platform-web-audio";
import { isFastTestMode } from "../lib/fastTestMode";
import { useInventoryStore } from "../store/inventoryStore";
import { AdventureDragGhost, AdventureInventory } from "./AdventureInventory";
import { BackgroundProjection } from "./BackgroundProjection";
import styles from "./adventure.module.css";
import {
  ADVENTURE_RUNTIME_CONFIG,
  ADVENTURE_VIEWPORT_OPTIONS,
  adventureAudioSettings,
  hydrateAdventure,
} from "./adventureRuntime";


/** Only with `?editor`: nobody who plays downloads it. */
const bringStudio = () => import("@pointclick-engine/engine-studio"), PEOPLE = Object.keys(ADVENTURE_CHARACTERS).map((id) => ({ id, label: id }));
/** What was done in `?editor` and saved goes over the content. While developing, the editor puts it itself, to go on with it. */
const WORK = "/assets/studio/adventure/game.json", PROJECT = process.env.NODE_ENV === "development" ? "/api/studio/adventure" : undefined;

/** Makes the Programmer speak: a random letter sound of the bubble. */
function playSpeechLetter(): void {
  const n = Math.floor(Math.random() * 4) + 1;
  const url = `/assets/audio/sfx/speak (${n}).mp3`;
  webAudioAdapter.playSound({ id: url, url, category: "sfx" }, { volume: 0.35 });
}

/**
 * Position of the player for the smoke test (`data-player="x,y,z"`, without a visual effect). It is written from a subscription to the store so as
 * not to paint the game again at every step.
 */
function PlayerStatus() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      useSceneStore.subscribe((state) => {
        ref.current?.setAttribute("data-player", state.playerPosition.join(","));
        // Walk under way: the smoke test does not take David as arrived while it lasts (even if it starts late).
        ref.current?.setAttribute("data-walking", String(Boolean(state.playerWalkingState?.isActive)));
        // Applied ambient: the smoke test checks that a setting of the tuner reaches the game.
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
  const { t } = useI18n(), studio = useStudioFromUrl(bringStudio);
  useEditedGame(runtime, { name: "Backlog Town", people: PEOPLE, ...(PROJECT ? { project: PROJECT } : {}) });
  const character = useAdventureLighting(runtime);
  const [sceneReady, setSceneReady] = useState(false);
  const handleSceneReady = useCallback(() => setSceneReady(true), []);

  // Exposes the sceneStore (only with debug) to look into the scene from outside.
  useEffect(() => {
    if (!debug) return;
    (window as unknown as Record<string, unknown>).__sceneStore = useSceneStore;
    return () => {
      delete (window as unknown as Record<string, unknown>).__sceneStore;
    };
  }, [debug]);

  // The audio settings (in memory) rule the web adapter.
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

  // Dropping an item on ANOTHER taken slot combines them (`inventory:combine`). On an empty slot, the same item or the scene, the drop goes its usual
  // way.
  const handleDropOnSlot = useCallback(
    (slotIndex: number): boolean => {
      const target = inventorySlots[slotIndex];
      if (!draggedStack || !target) return false;
      // Dropping an item on its own slot uses it (the flashlight goes on and off).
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

  // An impossible combination: a phrase, and the items stay where they were.
  useEffect(() => {
    return runtime.on("item:combineFailed", () => {
      showSpeechBubble(t("adv.combineFailed"), { dialogKey: "adv.combineFailed" });
    });
  }, [runtime, showSpeechBubble, t]);

  // F switches the flashlight on and off (like "use" from the inventory). Without it, it does nothing.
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
  // The magnifier over what can be looked at, and the hand over the rest (`.stage canvas`).
  const stage = useRef<HTMLDivElement>(null), pointed = usePointedHotspot(stage);
  const toggleInventory = useInventoryStore((s) => s.toggle);

  const overlay = (
    <>
      {/* Observable state for the smoke test: visible bubble and current scene (without a visual effect). */}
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
      <div ref={stage} className={styles.stage} data-over={pointed ? "" : undefined} data-testid="adventure-stage">
        <GameViewportView
          layout="container"
          controller={controller}
            character={character}
          characters={ADVENTURE_CHARACTERS}
          debug={debug}
          studio={studio}
          onSceneReady={handleSceneReady}
          spriteRuntimeProps={{
            ...(isFastTestMode() ? { speechCharsPerSecond: Number.POSITIVE_INFINITY } : {}),
            onSpeechLetterSound: playSpeechLetter,
            heldItem: flashlightHeld,
          }}
          overlay={overlay}
          canvasChildren={isFastTestMode() && <BackgroundProjection />}
        />
      </div>
      <Joystick />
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
 * The adventure. It creates the runtime in an effect (with its dispose in the clean-up) and mounts the viewport once it exists: the effects of the
 * children run before those of the parent, and setting the first scene needs the runtime and the audio already subscribed (StrictMode is safe).
 */
export function AdventureGame({
  debug = false,
  onCredits,
}: {
  debug?: boolean;
  /** Called when the script fires the handler `credits`. */
  onCredits: () => void;
}) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null), [editing] = useState(() => typeof window !== "undefined" && editorAsked(window.location.search)), work = useGameWork(editing && PROJECT ? null : WORK);

  useEffect(() => {
    if (work === undefined) return; if (work) registerDictionaries(textsWithWork(adventureDictionaries, work));
    // The saved game (if there is one) fills the inventory, the items and the flags before mounting.
    hydrateAdventure();
    const { scenes, items, dialogues } = ADVENTURE_RUNTIME_CONFIG, content = withWork({ scenes: scenes && publishedAdventureScenes(), items, dialogues }, work), created = createGameRuntime({ ...ADVENTURE_RUNTIME_CONFIG, ...content,
      playerLight: structuredClone(ADVENTURE_RUNTIME_CONFIG.playerLight) });
    const offCredits = created.registerHandler("credits", () => onCredits());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publishes the runtime so that the viewport mounts once it exists
    setRuntime(created);
    return () => {
      offCredits();
      created.dispose();
      setRuntime(null);
    };
  }, [onCredits, work]);

  return runtime ? <AdventureViewport runtime={runtime} debug={debug} /> : null;
}
