"use client";

import { useEffect, useState } from "react";
import { createGameRuntime, getGameRuntime, getI18nStore, getSceneState, getWorldState, registerDictionary, resetGameState, useDialogStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { GameViewport, modelCharacter, PLACEHOLDER_CHARACTER, type CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { STAGE, TEXTS, VERBS } from "../../../lab-content/stage-3d/scene";
import { FollowCamera, Porter, StageSet, Walker } from "./StageSet";

export type StageOptions = { model: boolean; barrels: boolean; debug: boolean };

const WALKER = modelCharacter("walker", Walker), CHARACTERS = { porter: modelCharacter("porter", Porter) };
/** El sprite de siempre, a la altura del muñeco. */
const FLAT: CharacterDefinition = { ...PLACEHOLDER_CHARACTER, size: [1.05, 1.05] };

export default function StageScene({ model, barrels, debug }: StageOptions) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  // Rapier solo se descarga si se piden los barriles.
  const [heavy, setHeavy] = useState<typeof import("./Barrels") | null>(null);
  useEffect(() => { if (barrels) void import("./Barrels").then(setHeavy); }, [barrels]);
  useEffect(() => {
    resetGameState();
    useDialogStore.getState().dismiss();
    for (const [locale, texts] of Object.entries(TEXTS)) registerDictionary(locale, texts);
    getI18nStore().hydrate({ locale: "es", availableLocales: ["es"] }); // como el resto de la página
    const created = createGameRuntime({ scenes: [STAGE], verbs: VERBS, rules: Object.entries(TEXTS.es!).map(([key, { phrases }]) => ({ key, phrases })) });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el viewport solo monta con el runtime creado
    setRuntime(created);
    // Para las pruebas en navegador.
    (window as unknown as { stage: unknown }).stage = { at: () => getSceneState().playerPosition, npc: (id: string) => getSceneState().npcPositions[id], flags: () => getWorldState().flags, verb: (verb: string, hotspotId: string) => getGameRuntime()?.executeCommand({ type: "hotspot:interact", verb, hotspotId }), run: (script: never) => getGameRuntime()?.runScript(script) };
    return () => { created.dispose(); resetGameState(); };
  }, []);
  if (!runtime || (barrels && !heavy)) return null;
  const physics = barrels ? heavy!.rapierPhysics : undefined;
  return (
    <GameViewport key={barrels ? "heavy" : "plain"} runtime={runtime} initialSceneId={STAGE.id} layout="container" character={model ? WALKER : FLAT} characters={CHARACTERS}
      camera={<FollowCamera />} shadows physics={physics} debug={debug} spriteRuntimeProps={{ showDebugGround: debug }}>
      <StageSet />
      {barrels && heavy && <heavy.Barrels />}
    </GameViewport>
  );
}
