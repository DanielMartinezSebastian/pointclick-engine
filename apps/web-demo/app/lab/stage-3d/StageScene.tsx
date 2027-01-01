"use client";

import { useEffect, useState } from "react";
import { createGameRuntime, getGameRuntime, getI18nStore, getSceneState, getWorldState, registerDictionary, resetGameState, useSpeechStore, usePartyStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { editorAsked, useEditedGame, useStudioFromUrl } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { GameViewport, modelCharacter, useGamepad, PLACEHOLDER_CHARACTER, type CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { PLAYERS, STAGE, TEXTS, VERBS } from "../../../lab-content/stage-3d/scene";
import styles from "./stage.module.css";
import { FollowCamera, Porter, StageSet, Walker } from "./StageSet";

export type StageOptions = { model: boolean; barrels: boolean; names: boolean; large: boolean; debug: boolean };

const WALKER = modelCharacter("walker", Walker), PORTER = modelCharacter("porter", Porter);
/** The usual sprite, at the height of the dummy. */
const FLAT: CharacterDefinition = { ...PLACEHOLDER_CHARACTER, size: [1.05, 1.05] };

const bringStudio = () => import("@pointclick-engine/engine-studio"), PEOPLE = [{ id: "porter", label: "Mozo" }, { id: "walker", label: "Paseante" }];

const SOLID = { walker: WALKER, porter: PORTER }, MIXED = { walker: FLAT, porter: PORTER };

export default function StageScene({ model, barrels, names, large, debug }: StageOptions) {
  const playing = usePartyStore((s) => s.active), [shown, setShown] = useState(false);
  useGamepad({ onReveal: setShown });
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  // Rapier is only downloaded if the barrels are asked for.
  const [heavy, setHeavy] = useState<typeof import("./Barrels") | null>(null);
  useEffect(() => { if (barrels) void import("./Barrels").then(setHeavy); }, [barrels]);
  useEffect(() => {
    resetGameState();
    useSpeechStore.getState().dismiss();
    for (const [locale, texts] of Object.entries(TEXTS)) registerDictionary(locale, texts);
    getI18nStore().hydrate({ locale: "es", availableLocales: ["es"] }); // like the rest of the page
    const created = createGameRuntime({ scenes: [STAGE], verbs: VERBS, players: PLAYERS, rules: Object.entries(TEXTS.es!).map(([key, { phrases }]) => ({ key, phrases })) });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the viewport only mounts with the runtime created
    setRuntime(created);
    // For the browser tests.
    (window as unknown as { stage: unknown }).stage = { at: () => getSceneState().playerPosition, npc: (id: string) => getSceneState().npcPositions[id], flags: () => getWorldState().flags, verb: (verb: string, hotspotId: string) => getGameRuntime()?.executeCommand({ type: "hotspot:interact", verb, hotspotId }), run: (script: never) => getGameRuntime()?.runScript(script) };
    return () => { created.dispose(); resetGameState(); };
  }, []);
  const studio = useStudioFromUrl(bringStudio); useEditedGame(runtime, { name: "Un muelle con volumen", people: PEOPLE });
  if (!runtime || (barrels && !heavy)) return null;
  const physics = barrels ? heavy!.rapierPhysics : undefined;
  return (
    <GameViewport key={barrels ? "heavy" : "plain"} runtime={runtime} initialSceneId={STAGE.id} layout={typeof location !== "undefined" && editorAsked(location.search) ? "fullscreen" : "container"} studio={studio} characters={model ? SOLID : MIXED} accessible revealHotspots={names || shown} textScale={large ? 1.6 : 1}
      overlay={<button type="button" className={styles.swap} onClick={() => runtime.executeCommand({ type: "player:switch", playerId: playing === "porter" ? "walker" : "porter" })}>{playing === "porter" ? "Manejar al paseante" : "Manejar al mozo"}</button>}
      camera={<FollowCamera />} shadows physics={physics} debug={debug} spriteRuntimeProps={{ showDebugGround: debug }}>
      <StageSet />
      {barrels && heavy && <heavy.Barrels />}
    </GameViewport>
  );
}
