import { getGameRuntime, useSceneStore, type GameScene } from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../game";

/** Port that keeps the progress. Only the scene, for now. */
export type SceneProgressStorage = {
  loadSceneId(): string | null;
  saveSceneId(id: string): void;
};

export type UseSceneRuntimeOptions = {
  /** Scene to start with if there is no stored one (or it does not exist). */
  initialSceneId?: string;
  /** Without it nothing is persisted. */
  storage?: SceneProgressStorage;
  /** Finds the complete scene by id. By default, the registry of the runtime through `toRuntimeScene`. */
  resolveScene?: (id: string) => GameScene | null;
};

/**
 * Decides which scene to start with: the stored one if it exists; if not, the initial one if it exists; if not, `null` (none). Pure, without React.
 */
export function resolveInitialSceneId(args: {
  savedId: string | null | undefined;
  initialSceneId: string | undefined;
  hasScene: (id: string) => boolean;
}): string | null {
  const { savedId, initialSceneId, hasScene } = args;
  const wanted = savedId || initialSceneId;
  if (wanted && hasScene(wanted)) return wanted;
  if (initialSceneId && hasScene(initialSceneId)) return initialSceneId;
  return null;
}

/** Default resolver: registry of the runtime; `null` if there is no runtime. */
export function resolveSceneFromRuntime(id: string): GameScene | null {
  const config = getGameRuntime()?.getScenes()[id];
  return config ? toRuntimeScene(config) : null;
}

/** Scene state of `useSceneStore`, the first scene on mounting (if the store is empty) and the scene id kept in storage. */
export function useSceneRuntime(options: UseSceneRuntimeOptions = {}) {
  const { initialSceneId, storage, resolveScene = resolveSceneFromRuntime } = options;

  const sceneId = useSceneStore((s) => s.sceneId);
  const sceneBackground = useSceneStore((s) => s.scene.background);
  const storeSetScene = useSceneStore((s) => s.setScene);
  const sceneInteractions = useSceneStore((s) => s.scene.interactions);
  const requestRespawn = useSceneStore((s) => s.requestRespawn);
  const playerPosition = useSceneStore((s) => s.playerPosition);
  const scenePlayerSpawn = useSceneStore((s) => s.scene.playerSpawn);
  const updateInteraction = useSceneStore((s) => s.updateInteraction);
  const resetInteractionsFromSceneConfig = useSceneStore(
    (s) => s.resetInteractionsFromSceneConfig,
  );

  // The store of the core starts empty: it is filled only once, on mounting.
  useEffect(() => {
    if (useSceneStore.getState().sceneId) return;
    const id = resolveInitialSceneId({
      savedId: storage?.loadSceneId() ?? null,
      initialSceneId,
      hasScene: (candidate) => resolveScene(candidate) !== null,
    });
    if (!id) return;
    const scene = resolveScene(id);
    if (scene) storeSetScene(id, scene);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the current scene every time it changes.
  useEffect(() => {
    if (sceneId) storage?.saveSceneId(sceneId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneId]);

  return {
    sceneId,
    sceneBackground,
    storeSetScene,
    sceneInteractions,
    requestRespawn,
    playerPosition,
    scenePlayerSpawn,
    updateInteraction,
    resetInteractionsFromSceneConfig,
  };
}
