"use client";

import { useEffect, useState } from "react";
import { createGameRuntime, registerDictionary, usePauseStore, useSceneStore, useWorldStateStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { GameProvider, GameViewport } from "@pointclick-engine/engine-renderer-r3f";
import { GAMES } from "./content";
import stage from "../stage-3d/stage.module.css";
import own from "./games.module.css";

/** Fuera del visor: lee lo de su juego gracias a `GameProvider`. */
function Panel({ name, runtime }: { name: string; runtime: GameRuntime }) {
  const times = useWorldStateStore((s) => Number(s.flags.times ?? 0)), x = useSceneStore((s) => s.playerPosition[0]), paused = usePauseStore((s) => s.paused);
  return (
    <div className={own.panel} data-testid={`panel-${name}`}>
      <b>{name}</b><span>Usos: {times}</span><span>x: {x.toFixed(1)}</span>
      <button type="button" onClick={() => (paused ? runtime.resume() : runtime.pause())}>{paused ? "Seguir" : "Parar"}</button>
    </div>
  );
}

export default function Games() {
  const [runtimes, setRuntimes] = useState<GameRuntime[]>([]);
  useEffect(() => {
    const created = GAMES.map(({ config, texts }) => {
      const runtime = createGameRuntime(config);
      // Las mismas claves en los dos: cada uno tiene su diccionario.
      runtime.inside(() => registerDictionary("en", Object.fromEntries(Object.entries(texts).map(([key, text]) => [key, { phrases: [text] }]))));
      return runtime;
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- los visores solo montan con sus juegos creados
    setRuntimes(created);
    Object.assign(window, { games: created }); // para las pruebas en navegador
    return () => { for (const runtime of created) runtime.dispose(); setRuntimes([]); };
  }, []);
  return runtimes.map((runtime, i) => (
    <GameProvider key={i} runtime={runtime}>
      <section aria-label={GAMES[i]!.name}>
        <div className={stage.stage}><GameViewport runtime={runtime} initialSceneId={GAMES[i]!.start} layout="container" accessible /></div>
        <Panel name={GAMES[i]!.name} runtime={runtime} />
      </section>
    </GameProvider>
  ));
}
