import { useRef } from "react";
import { bindGame } from "@pointclick-engine/engine-core/advanced";
import { useSceneStore, type GameScene } from "@pointclick-engine/engine-core";
import { useEffect } from "../game";

import { preloadAudio } from "../audio/preloadAudio";
import { preloadImages, reachableSceneIds, sceneAssetUrls } from "../scene/scenePreload";
import type { CharacterDefinition } from "../sprite/character";
import { characterFrameUrls, loadCharacterTextures } from "../sprite/characterTextures";

/** Lo que puede hacer falta pronto desde una escena y no está escrito en ella (lo lanza el código del juego). */
export interface SceneAhead {
  /** Otras escenas a las que se puede ir. */
  scenes?: readonly string[];
  /** Música y sonidos, de más a menos urgente. Los aprovecha un puerto de audio que use `audioSource`. */
  audio?: readonly string[];
}

export interface ScenePreloaderOptions {
  characters?: Record<string, CharacterDefinition>;
  player?: CharacterDefinition;
  /** Otros aspectos que puede tomar el jugador en cada escena (otro traje, agachado): quedan listos para cambiar sin esperas. */
  playerVariants?: Record<string, readonly CharacterDefinition[]>;
  /** Qué más conviene adelantar desde una escena. */
  sceneAhead?: (sceneId: string) => SceneAhead;
  /** Escena por id (las vecinas); por defecto, las registradas en el runtime. */
  resolveScene: (id: string) => GameScene | null;
  /** La escena `sceneId` tiene todas sus imágenes descargadas y decodificadas. */
  onReady: (sceneId: string) => void;
}

/**
 * Descarga y decodifica todo lo que se ve de una escena: sus imágenes, sus NPCs y el jugador. Se puede llamar antes de
 * montar el juego (en un menú o una introducción): lo ya cargado no se vuelve a pedir. Nunca rechaza.
 */
export async function preloadScene(scene: GameScene, { characters, player }: Pick<ScenePreloaderOptions, "characters" | "player"> = {}): Promise<void> {
  await preloadImages(sceneAssetUrls(scene, characters, player));
  const shown = [...(scene.npcs ?? []).map((npc) => characters?.[npc.characterId]), player].filter((c) => c !== undefined);
  await loadCharacterTextures(shown.flatMap(characterFrameUrls));
}

/** Tras la escena actual, cuánto se espera antes de precargar las vecinas (deja libre el arranque). */
const NEIGHBOR_DELAY_MS = 300;

/**
 * Precarga de escenas: al entrar en una, descarga y decodifica todas sus imágenes (fondo, planos, sprites y
 * personajes de sus NPCs) y avisa con `onReady`. Después, en segundo plano, hace lo mismo con las escenas a las que se
 * puede ir desde ella (`reachableSceneIds` y `sceneAhead`), para que el siguiente cambio sea casi inmediato, y al final
 * el audio.
 */
export function useScenePreloader({ characters, player, playerVariants, sceneAhead, resolveScene, onReady }: ScenePreloaderOptions): void {
  const sceneId = useSceneStore((s) => s.sceneId);
  const options = useRef({ characters, player, playerVariants, sceneAhead, resolveScene, onReady });
  options.current = { characters, player, playerVariants, sceneAhead, resolveScene, onReady };

  useEffect(() => {
    if (!sceneId) return;
    const leave = new AbortController();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const { characters: chars, player: me } = options.current;
    const scene = useSceneStore.getState().scene;
    // Primero lo que se va a ver; los demás aspectos, enseguida pero sin retrasar la entrada.
    const looks = (id: string) => loadCharacterTextures((options.current.playerVariants?.[id] ?? []).flatMap(characterFrameUrls));
    void preloadScene(scene, { characters: chars, player: me }).then(bindGame(() => {
      if (leave.signal.aborted) return;
      void looks(sceneId);
      options.current.onReady(sceneId);
      timer = setTimeout(bindGame(() => {
        const ahead = options.current.sceneAhead?.(sceneId);
        const nearby = [...new Set([...reachableSceneIds(scene), ...(ahead?.scenes ?? [])])].flatMap((id) => {
          const next = options.current.resolveScene(id);
          return [next ? preloadImages(sceneAssetUrls(next, chars, me)) : undefined, looks(id)];
        });
        if (ahead?.audio?.length) void Promise.all(nearby).then(() => preloadAudio(ahead.audio!, leave.signal));
      }), NEIGHBOR_DELAY_MS);
    }));
    return () => {
      leave.abort();
      if (timer) clearTimeout(timer);
    };
  }, [sceneId]);
}
