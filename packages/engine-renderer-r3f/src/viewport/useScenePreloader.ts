import { useEffect, useRef } from "react";
import { useSceneStore, type GameScene } from "@pointclick-engine/engine-core";

import { preloadImages, reachableSceneIds, sceneAssetUrls } from "../scene/scenePreload";
import type { CharacterDefinition } from "../sprite/character";

export interface ScenePreloaderOptions {
  characters?: Record<string, CharacterDefinition>;
  player?: CharacterDefinition;
  /** Escena por id (las vecinas); por defecto, las registradas en el runtime. */
  resolveScene: (id: string) => GameScene | null;
  /** La escena `sceneId` tiene todas sus imágenes descargadas y decodificadas. */
  onReady: (sceneId: string) => void;
}

/** Tras la escena actual, cuánto se espera antes de precargar las vecinas (deja libre el arranque). */
const NEIGHBOR_DELAY_MS = 300;

/**
 * Precarga de escenas: al entrar en una, descarga y decodifica todas sus imágenes (fondo, planos, sprites y
 * personajes de sus NPCs) y avisa con `onReady`. Después, en segundo plano, hace lo mismo con las escenas a las que se
 * puede ir desde ella (`reachableSceneIds`), para que el siguiente cambio sea casi inmediato.
 */
export function useScenePreloader({ characters, player, resolveScene, onReady }: ScenePreloaderOptions): void {
  const sceneId = useSceneStore((s) => s.sceneId);
  const options = useRef({ characters, player, resolveScene, onReady });
  options.current = { characters, player, resolveScene, onReady };

  useEffect(() => {
    if (!sceneId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const { characters: chars, player: me } = options.current;
    const scene = useSceneStore.getState().scene;
    void preloadImages(sceneAssetUrls(scene, chars, me)).then(() => {
      if (cancelled) return;
      options.current.onReady(sceneId);
      timer = setTimeout(() => {
        for (const id of reachableSceneIds(scene)) {
          const next = options.current.resolveScene(id);
          if (next) void preloadImages(sceneAssetUrls(next, chars, me));
        }
      }, NEIGHBOR_DELAY_MS);
    });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [sceneId]);
}
