"use client";

import { useEffect, useState } from "react";
import {
  createGameRuntime,
  useSceneStore,
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useWorldStateStore,
  useDialogStore,
  act,
  otherwise,
  sceneAuthoring,
  type GameRuntime,
  type GameSceneConfig,
  type GameItemConfig,
  sceneTransitionOnCollision,
} from "@pointclick-engine/engine-core";
import { GameViewport } from "@pointclick-engine/engine-renderer-r3f";
import { isFastTestMode } from "../lib/fastTestMode";

/** Todas las posiciones son píxeles del fondo (1920x1080): `standAt` es donde van los pies; `boxOver`, una caja que se puede tocar. */
const at = sceneAuthoring();

/** Escena A: Town-like background con dos spawn points */
const SCENE_A: GameSceneConfig = {
  id: "minimal-a",
  label: "Minimal Scene A",
  background: "/assets/background/town.jpg",
  playerSpawn: at.standAt(992, 846),
  // El suelo, trazado sobre el dibujo: por donde pueden ir los pies.
  ground: at.groundWalk([[400, 760], [1200, 700], [1240, 660], [1440, 660], [1500, 740], [1800, 800], [1800, 1060], [400, 1060]]),
  walls: [],
  interactions: [],
  // Hotspot declarado en la propia escena: con un solo verbo (`look`), un click lo ejecuta
  // directamente (sin menú). El guion pone un flag y dice una frase.
  hotspots: [
    {
      id: "notice",
      label: "notice.label",
      // De izquierda a derecha y de arriba abajo; al final, la fila del suelo que tiene debajo.
      ...at.boxOver(1118, 300, 1236, 575, 700),
      verbs: {
        look: [otherwise(act.setFlag("notice.seen"), act.say("notice.look"))],
      },
    },
  ],
  // Ítem inicial declarado en la propia escena (sin callback del host).
  initialItems: [
    {
      item: {
        id: "trophy-in-scene-a",
        itemId: "trophy",
        interactionId: "trophy-pickup-zone",
        name: "Trophy",
        spriteUrl: "/assets/trophy/trophy.png",
        worldPosition: at.itemAt(1184, 810),
        canPickup: true,
      },
    },
  ],
  transitions: [
    sceneTransitionOnCollision({
      id: "transition-a-to-b",
      targetSceneId: "minimal-b",
      ...at.floorZone(1150, 655, 1450, 715),
      // En la escena B: aparece en el primero y anda hasta el segundo.
      spawnPosition: at.standAt(960, 928),
      targetPosition: at.standAt(960, 795),
    }),
  ],
};

/** Escena B: Dungeon-like background */
const SCENE_B: GameSceneConfig = {
  id: "minimal-b",
  label: "Minimal Scene B",
  background: "/assets/background/mazmorra.jpg",
  playerSpawn: at.standAt(960, 840),
  ground: at.groundWalk([[620, 760], [760, 720], [1480, 720], [1560, 900], [1560, 1060], [500, 1060]]),
  walls: [],
  interactions: [],
  transitions: [
    sceneTransitionOnCollision({
      id: "transition-b-to-a",
      targetSceneId: "minimal-a",
      ...at.floorZone(1290, 705, 1480, 740),
      spawnPosition: at.standAt(992, 846),
      targetPosition: at.standAt(1050, 900),
    }),
  ],
};

/** Trophy item: simple configuration with return-to-inventory default */
const TROPHY_ITEM: GameItemConfig = {
  id: "trophy",
  name: "Trophy",
  spriteUrl: "/assets/trophy/trophy.png",
  interactionRules: {},
  defaultRule: {
    outcome: "return",
  },
};

/** Status display showing current scene and inventory count */
function StatusOverlay() {
  const speechVisible = useDialogStore((s) => s.visible);
  const sceneId = useSceneStore((s) => s.sceneId);
  const inventorySlots = useInventoryStateStore((s) => s.slots);
  const inventoryCount = inventorySlots.filter((slot) => slot !== null).length;
  const placedCount = usePlacedItemsStateStore((s) => s.items.length);
  const noticeSeen = useWorldStateStore((s) => s.flags["notice.seen"] === true);

  return (
    <div
      data-testid="minimal-status"
      data-speech={speechVisible ? "on" : "off"}
      style={{
        position: "fixed",
        top: "1rem",
        left: "1rem",
        padding: "0.75rem 1rem",
        background: "rgba(0, 0, 0, 0.7)",
        color: "#fff",
        fontFamily: "monospace",
        fontSize: "0.875rem",
        borderRadius: "4px",
        zIndex: 100,
      }}
    >
      escena: {sceneId} | inventario: {inventoryCount} | en escena: {placedCount} | cartel: {noticeSeen ? "visto" : "sin ver"}
    </div>
  );
}

/** Root component: mount runtime once, then viewport */
function MinimalGame() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);

  useEffect(() => {
    const created = createGameRuntime({
      scenes: [SCENE_A, SCENE_B],
      items: [TROPHY_ITEM],
      // Texto de la frase del hotspot (reglas de diálogo del core).
      rules: [{ key: "notice.look", phrases: ["Un cartel de la plaza: 'SE BUSCA... un buen guía.'"] }],
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publishes the runtime so child hooks can access it before mounting the viewport
    setRuntime(created);

    return () => {
      created.dispose();
      setRuntime(null);
    };
  }, []);

  if (!runtime) {
    return null;
  }

  return (
    <GameViewport
      runtime={runtime}
      initialSceneId="minimal-a"
      spriteRuntimeProps={isFastTestMode() ? { speechCharsPerSecond: Number.POSITIVE_INFINITY } : undefined}
      overlay={<StatusOverlay />}
    />
  );
}

export default MinimalGame;
