import { useRef } from "react";
import { bindGame } from "@pointclick-engine/engine-core/advanced";
import { useSceneStore, type GameScene } from "@pointclick-engine/engine-core";
import { useEffect } from "../game";

import { preloadAudio } from "../audio/preloadAudio";
import { preloadFiles, preloadModels } from "../scene/modelLoader";
import { preloadImages, reachableSceneIds, sceneAssetUrls } from "../scene/scenePreload";
import type { CharacterDefinition } from "../sprite/character";
import { characterFrameUrls, loadCharacterTextures } from "../sprite/characterTextures";

/** What may be needed soon from a scene and is not written in it (the game's code launches it). */
export interface SceneAhead {
  /** Other scenes one can go to. */
  scenes?: readonly string[];
  /** Music and sounds, from most to least urgent. An audio port that uses `audioSource` makes the most of them. */
  audio?: readonly string[];
}

export interface ScenePreloaderOptions {
  characters?: Record<string, CharacterDefinition>;
  player?: CharacterDefinition;
  /** Other looks the player can take in each scene (other clothes, crouching): they are left ready to change without a wait. */
  playerVariants?: Record<string, readonly CharacterDefinition[]>;
  /** What else is worth loading ahead from a scene. */
  sceneAhead?: (sceneId: string) => SceneAhead;
  /** Scene by id (the neighbours); by default, those registered in the runtime. */
  resolveScene: (id: string) => GameScene | null;
  /** The scene `sceneId` has all its images downloaded and decoded. */
  onReady: (sceneId: string) => void;
}

/**
 * Downloads and decodes everything that is seen of a scene: its images, its NPCs and the player. It can be called before mounting the game (in a menu
 * or an introduction): what has loaded is not asked for again. Never rejects.
 */
export async function preloadScene(scene: GameScene, { characters, player }: Pick<ScenePreloaderOptions, "characters" | "player"> = {}): Promise<void> {
  const shown = [...(scene.npcs ?? []).map((npc) => characters?.[npc.characterId]), player].filter((c) => c !== undefined);
  await Promise.all([preloadImages(sceneAssetUrls(scene, characters, player)), preloadModels(scene), preloadFiles(shown.flatMap(({ modelFiles }) => modelFiles ?? []))]);
  await loadCharacterTextures(shown.flatMap(characterFrameUrls));
}

/** After the current scene, how long to wait before loading its neighbours (it leaves the start clear). */
const NEIGHBOR_DELAY_MS = 300;

/**
 * Loading scenes ahead: on entering one, it downloads and decodes all its images (background, planes, sprites and characters of its NPCs) and tells
 * with `onReady`. Then, in the background, it does the same with the scenes one can go to from it (`reachableSceneIds` and `sceneAhead`), so that the
 * next change is almost immediate, and the audio last.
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
    // First what is going to be seen; the other looks, right afterwards but without delaying the entrance.
    const looks = (id: string) => loadCharacterTextures((options.current.playerVariants?.[id] ?? []).flatMap(characterFrameUrls));
    void preloadScene(scene, { characters: chars, player: me }).then(bindGame(() => {
      if (leave.signal.aborted) return;
      void looks(sceneId);
      options.current.onReady(sceneId);
      timer = setTimeout(bindGame(() => {
        const ahead = options.current.sceneAhead?.(sceneId);
        const nearby = [...new Set([...reachableSceneIds(scene), ...(ahead?.scenes ?? [])])].flatMap((id) => {
          const next = options.current.resolveScene(id);
          return [next ? preloadImages(sceneAssetUrls(next, chars, me)) : undefined, next ? preloadModels(next) : undefined, next ? preloadFiles((next.npcs ?? []).flatMap(({ characterId }) => chars?.[characterId]?.modelFiles ?? [])) : undefined, looks(id)];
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
