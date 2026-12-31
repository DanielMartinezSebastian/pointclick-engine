import { chance } from "../logic/chance";
import type { EventBus } from "../../events";
import type { CommandHandler } from "../commands/CommandHandler";
import { activeGroundAreas, activeWalkable, activeWalls, hasRelief, isStraightWalk, planWalk } from "../logic";
import { getConditionContext } from "../narrative/conditions";
import {
  useSceneStore,
  useSpeechStore,
  useInventoryUiStore,
  useWorldStateStore,
  applySnapshot,
  clearSave,
  loadGame,
  resetGameState,
  saveGame,
} from "../state";
import { getRandomPhrase } from "../i18n/translator";
import type { GameVec3 } from "../types";
import type { GameRuntimeConfig } from "./types";
import { ruleRegistry, sceneRegistry, toRuntimeScene } from "./registry";

/** Registers every executor of the runtime in `commands`. Returns the function that drops its listeners of the bus. */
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
    // A short scripted walk along an edge goes straight: the margin of the route would send it the long way round.
    const walkable = activeWalkable(state.scene.ground);
    const straight = cmd.straight || cmd.through && walkable && !hasRelief(activeGroundAreas(state.scene.ground)) && !state.scene.walls.length && !state.scene.interactions.length && isStraightWalk([from[0], from[2]], [cmd.position[0], cmd.position[2]], walkable);
    // On flat ground the walk is flat: it keeps the `y` of the player (the middle of the body, like `playerSpawn`). With the `y` of the floor, the
    // renderer sank the body into it at the end.
    const pathResult: GameVec3[] | null = straight ? [[cmd.position[0], from[1], cmd.position[2]]] : planWalk({
      ground: state.scene.ground, from, to: cmd.position,
      // Only the walls that exist now (`when`).
      walls: activeWalls(state.scene.walls, getConditionContext()), interactions: state.scene.interactions,
    });

    // With `through`, the walk ends where it was told to, even outside the walkable area.
    const last = pathResult?.at(-1) ?? from, goal: GameVec3 = [cmd.position[0], last[1], cmd.position[2]];
    const route = cmd.through && Math.hypot(last[0] - goal[0], last[2] - goal[2]) > 1e-3 ? [...(pathResult ?? []), goal] : pathResult;
    if (route && route.length > 0) {
      // It always includes the starting point, so that there are at least 2 points.
      const pathPoints: GameVec3[] = [from, ...route];
      state.setPlayerWalkingState({
        targetPosition: cmd.position,
        pathPoints,
        progress: 0,
        isActive: true,
        ...(cmd.pace !== undefined && cmd.pace > 0 ? { pace: cmd.pace } : {}),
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

  // Key of the active line, so that dialog:dismiss puts it in the event.
  let activeDialogKey: string | undefined;

  commands.register("dialog:trigger", (cmd) => {
    const rule = ruleRegistry.get(cmd.dialogKey), phrases = rule?.phrases ?? [];
    const chosen = Math.floor((config.random ?? chance)() * phrases.length);
    // Without a rule, the text is the one in the dictionary, in the current language; without that, the key.
    const text = phrases[chosen] ?? getRandomPhrase(cmd.dialogKey, { random: config.random });
    const voice = rule?.voices?.[chosen] ?? cmd.voice ?? cmd.dialogKey;
    activeDialogKey = cmd.dialogKey;
    const speaker = cmd.speaker;
    if (config.dialogAdapter) {
      if (speaker !== undefined) config.dialogAdapter.show(text, cmd.dialogKey, speaker);
      else config.dialogAdapter.show(text, cmd.dialogKey);
    } else useSpeechStore.getState().show(text, cmd.dialogKey, speaker, { voice, ms: cmd.ms });
    bus.emit("dialog:triggered", {
      type: "dialog:triggered",
      text,
      dialogKey: cmd.dialogKey,
      source: "command",
      voice,
      ...(speaker !== undefined ? { speaker } : {}),
    });
  });

  const dismissDialog = () => {
    const key = activeDialogKey;
    activeDialogKey = undefined;
    if (config.dialogAdapter) config.dialogAdapter.hide();
    else useSpeechStore.getState().dismiss();
    bus.emit("dialog:dismissed", { type: "dialog:dismissed", dialogKey: key });
  };
  commands.register("dialog:dismiss", dismissDialog);

  // A bubble does not outlive the change of scene: left open, the line of an NPC of the last scene came out over the player and was typed again in
  // the new one. It closes with `dialog:dismissed`, so a `say` that was waiting for it goes on. It is one of the first listeners of the bus: an
  // entrance script that speaks afterwards is not affected.
  const offSceneChanged = bus.on("scene:changed", () => {
    const open = activeDialogKey !== undefined || (!config.dialogAdapter && useSpeechStore.getState().visible);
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
