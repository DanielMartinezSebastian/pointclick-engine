import type { EventBus } from "../../events";
import type { CommandHandler } from "../commands/CommandHandler";
import { activeGroundAreas, activeWalkable, activeWalls, findPath, isStraightWalk, liftPath } from "../logic";
import { getConditionContext } from "../narrative/conditions";
import {
  useSceneStore,
  useDialogStore,
  useInventoryUiStore,
  useWorldStateStore,
  applySnapshot,
  clearSave,
  loadGame,
  resetGameState,
  saveGame,
} from "../state";
import type { GameVec3 } from "../types";
import type { GameRuntimeConfig } from "./types";
import { ruleRegistry, sceneRegistry, toRuntimeScene } from "./registry";

/** Registra en `commands` todos los executors del runtime. Devuelve la función que suelta sus oyentes del bus. */
export function registerRuntimeExecutors(
  commands: CommandHandler,
  bus: EventBus,
  config: GameRuntimeConfig,
  beforeRestore?: () => void,
): () => void {
  commands.register("audio:playSfx", (cmd) => {
    bus.emit("audio:sfxRequested", {
      type: "audio:sfxRequested", soundUrl: cmd.soundUrl,
      category: cmd.category ?? "sfx", ...(cmd.volume !== undefined ? { volume: cmd.volume } : {}),
    });
  });
  commands.register("scene:set", (cmd) => {
    const sceneConfig = sceneRegistry.get(cmd.sceneId);
    if (!sceneConfig) {
      console.warn(`[runtime] scene:set — scene not registered: ${cmd.sceneId}`);
      return;
    }
    useSceneStore
      .getState()
      .setScene(sceneConfig.id, toRuntimeScene(sceneConfig), cmd.spawnPosition);
  });

  commands.register("scene:respawn", () => {
    useSceneStore.getState().requestRespawn();
  });

  commands.register("player:move", (cmd) => {
    useSceneStore.getState().setPlayerPosition(cmd.position);
  });

  commands.register("player:place", (cmd) => {
    useSceneStore.getState().placePlayer(cmd.position);
  });

  commands.register("player:walkTo", (cmd) => {
    const state = useSceneStore.getState();
    const from: GameVec3 = [
      state.playerPosition[0],
      state.playerPosition[1],
      state.playerPosition[2],
    ];
    // Un paseo de guion corto junto a un borde va recto: el margen de la ruta lo obligaría a dar un rodeo.
    const walkable = activeWalkable(state.scene.ground);
    const straight = cmd.through && walkable && !state.scene.walls.length && !state.scene.interactions.length && isStraightWalk([from[0], from[2]], [cmd.position[0], cmd.position[2]], walkable);
    const pathResult = straight ? [{ x: cmd.position[0], z: cmd.position[2] }] : findPath({
      start: { x: from[0], z: from[2] },
      goal: { x: cmd.position[0], z: cmd.position[2] },
      bounds: {
        minX: state.scene.ground.minX,
        maxX: state.scene.ground.maxX,
        minZ: state.scene.ground.minZ,
        maxZ: state.scene.ground.maxZ,
      },
      // Solo los muros que existen ahora (`when`).
      walls: [...activeWalls(state.scene.walls, getConditionContext())],
      interactions: state.scene.interactions,
      walkable,
    });

    // Con `through`, el paseo termina en su destino aunque esté fuera de la zona transitable.
    const goal = { x: cmd.position[0], z: cmd.position[2] }, last = pathResult?.at(-1) ?? { x: from[0], z: from[2] };
    const route = cmd.through && Math.hypot(last.x - goal.x, last.z - goal.z) > 1e-3 ? [...(pathResult ?? []), goal] : pathResult;
    if (route && route.length > 0) {
      // Siempre incluye el punto de partida para garantizar ≥2 puntos. Sin relieve la caminata
      // es plana: conserva la `y` del jugador (centro del cuerpo, como `playerSpawn`). Con la
      // `y` del suelo el renderer hundia el cuerpo en el suelo al terminar.
      const pathPoints: GameVec3[] = [
        from,
        ...liftPath(from, route.map((p) => [p.x, from[1], p.z] as GameVec3), activeGroundAreas(state.scene.ground)),
      ];
      state.setPlayerWalkingState({
        targetPosition: cmd.position,
        pathPoints,
        progress: 0,
        isActive: true,
      });
      bus.emit("player:walkStarted", {
        type: "player:walkStarted",
        targetPosition: cmd.position,
      });
    } else {
      bus.emit("player:walkAborted", {
        type: "player:walkAborted",
        reason: "unreachable",
      });
    }
  });

  commands.register("inventory:toggle", () => {
    if (config.inventoryAdapter) config.inventoryAdapter.toggle();
    else useInventoryUiStore.getState().toggle();
  });

  // Clave del diálogo activo para que dialog:dismiss la incluya en el evento.
  let activeDialogKey: string | undefined;

  commands.register("dialog:trigger", (cmd) => {
    const phrases = ruleRegistry.get(cmd.dialogKey)?.phrases ?? [];
    const text =
      phrases.length > 0
        ? phrases[Math.floor(Math.random() * phrases.length)]!
        : cmd.dialogKey;
    activeDialogKey = cmd.dialogKey;
    const speaker = cmd.speaker;
    if (config.dialogAdapter) {
      if (speaker !== undefined) config.dialogAdapter.show(text, cmd.dialogKey, speaker);
      else config.dialogAdapter.show(text, cmd.dialogKey);
    } else if (speaker !== undefined) useDialogStore.getState().show(text, cmd.dialogKey, speaker);
    else useDialogStore.getState().show(text, cmd.dialogKey);
    bus.emit("dialog:triggered", {
      type: "dialog:triggered",
      text,
      dialogKey: cmd.dialogKey,
      source: "command",
      ...(speaker !== undefined ? { speaker } : {}),
    });
  });

  const dismissDialog = () => {
    const key = activeDialogKey;
    activeDialogKey = undefined;
    if (config.dialogAdapter) config.dialogAdapter.hide();
    else useDialogStore.getState().dismiss();
    bus.emit("dialog:dismissed", { type: "dialog:dismissed", dialogKey: key });
  };
  commands.register("dialog:dismiss", dismissDialog);

  // Un bocadillo no sobrevive al cambio de escena: sin cerrarlo, la frase de un NPC de la
  // escena anterior salia sobre el jugador (su NPC ya no esta) y volvia a escribirse al
  // montarse la escena nueva. Se cierra con `dialog:dismissed`, asi que un `say` que lo
  // esperaba sigue su guion. Es de los primeros oyentes del bus: un guion de entrada que
  // hable despues no se ve afectado.
  const offSceneChanged = bus.on("scene:changed", () => {
    const open = activeDialogKey !== undefined || (!config.dialogAdapter && useDialogStore.getState().visible);
    if (open) dismissDialog();
  });

  commands.register("transition:activate", (cmd) => {
    const state = useSceneStore.getState();
    const transition = state.scene.transitions?.find((t) => t.id === cmd.transitionId);
    if (!transition) {
      console.warn(`[runtime] transition:activate — unknown transition: ${cmd.transitionId}`);
      return;
    }
    const fromSceneId = state.sceneId;
    bus.emit("transition:started", {
      type: "transition:started",
      transitionId: cmd.transitionId,
    });
    const sceneConfig = sceneRegistry.get(transition.targetSceneId);
    if (!sceneConfig) {
      console.warn(
        `[runtime] transition:activate — target scene not registered: ${transition.targetSceneId}`,
      );
      return;
    }
    useSceneStore
      .getState()
      .setScene(sceneConfig.id, toRuntimeScene(sceneConfig), transition.spawnPosition);
    bus.emit("transition:completed", {
      type: "transition:completed",
      fromSceneId,
      toSceneId: transition.targetSceneId,
    });
  });

  commands.register("transition:cancel", (cmd) => {
    useSceneStore.getState().setTransitionItemOccupying(cmd.transitionId, undefined);
  });

  commands.register("player:stop", () => {
    const state = useSceneStore.getState();
    if (state.playerWalkingState?.isActive) {
      state.setPlayerWalkingState(null);
      bus.emit("player:walkAborted", {
        type: "player:walkAborted",
        reason: "user-input",
      });
    }
  });

  commands.register("state:setFlag", (cmd) => {
    useWorldStateStore.getState().setFlag(cmd.name, cmd.value);
  });

  commands.register("state:clearFlag", (cmd) => {
    useWorldStateStore.getState().clearFlag(cmd.name);
  });

  commands.register("game:save", (cmd) => {
    if (!config.storage) {
      console.warn("[runtime] game:save — no storage configured");
      return;
    }
    saveGame(config.storage, { key: config.saveKey, extra: cmd.extra });
    bus.emit("game:saved", { type: "game:saved" });
  });

  commands.register("game:load", () => {
    if (!config.storage) {
      console.warn("[runtime] game:load — no storage configured");
      return;
    }
    const snapshot = loadGame(config.storage, { key: config.saveKey });
    if (!snapshot) {
      bus.emit("game:loaded", { type: "game:loaded", found: false });
      return;
    }
    if (sceneRegistry.has(snapshot.sceneId)) beforeRestore?.();
    const applied = applySnapshot(snapshot);
    bus.emit("game:loaded", {
      type: "game:loaded",
      found: true,
      applied,
      ...(snapshot.extra ? { extra: snapshot.extra } : {}),
    });
  });

  commands.register("game:reset", () => {
    beforeRestore?.();
    resetGameState();
    if (config.storage) clearSave(config.storage, { key: config.saveKey });
    bus.emit("game:reset", { type: "game:reset" });
  });

  return offSceneChanged;
}
