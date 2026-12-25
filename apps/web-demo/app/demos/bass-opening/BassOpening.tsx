"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CutscenePlayer } from "@pointclick-engine/engine-renderer-r3f";
import { useInputLockStore, useWorldStateStore, type CutsceneSequence, type GameRuntime } from "@pointclick-engine/engine-core";
import intro from "../../../demo-content/bass-opening/intro.json";
import { OPENING_CONTENT, OPENING_DEATH, OPENING_END, OPENING_RULES, OPENING_START } from "../../../demo-content/bass-opening";
import { BassGame, type BassGameProps } from "../bass-ref/BassRef";
import { loadBassFont, renderBassText, type BassFont } from "../bass-ref/bassText";
import own from "./bassOpening.module.css";
import { CLIMBING_PLAYER_CHARACTERS, CROUCHED_PLAYER_CHARACTERS, HIDDEN_PLAYER, OPENING_CHARACTERS, OPENING_PLAYER_CHARACTERS } from "../../../demo-content/bass-opening/visuals";

/** Color de los subtítulos por quien habla (la voz del CD es inglesa; el texto, traducción propia). */
const SUBTITLE_COLORS: Record<string, string> = { Foster: "#c7b6b6", Joey: "#a29ecb", Reich: "#e2b0a0" };

const STAIRS_DEATH = { title: "El vigilante ha visto a Foster", text: "La escalera estaba vigilada. Busca otra salida antes de bajar a la fábrica." };

type Stage = "title" | "intro" | "game" | "end" | "death";

/** La ampliación comparte la introducción, los finales y la interfaz del comienzo. */
export interface BassAdventureConfiguration {
  game: Pick<BassGameProps, "content" | "rules" | "start" | "characters" | "title" | "blurb" | "playerCharacters" | "layer">;
  description: string;
  /** Evento que cierra la partida con un panel final; la ampliación no tiene. */
  endEvent?: string;
  endText?: string;
  /** Aviso breve sobre la partida, sin interrumpirla. */
  notice?: (event: { name: string; payload?: unknown }) => string | undefined;
  /** Cartel de una muerte según su motivo; sin él, el de la escalera vigilada. */
  death?: (reason: string) => { title: string; text: string } | undefined;
  /** Guarda la partida en memoria al entrar en cada sala: tras una muerte, «Reintentar» vuelve a ese punto. */
  autosave?: boolean;
  /** Aviso previo a guardar, para apuntar lo que no está en las marcas. */
  beforeSave?: (runtime: GameRuntime) => void;
  /** Aspectos del protagonista: cuál toca según las marcas, y sus personajes por sala. */
  playerSet?: (flags: Record<string, unknown>) => string;
  playerSets?: Record<string, NonNullable<BassGameProps["playerCharacters"]>>;
  setup?: (runtime: GameRuntime) => () => void;
}
const OPENING_CONFIGURATION: BassAdventureConfiguration = {
  game: { content: OPENING_CONTENT, rules: OPENING_RULES, start: OPENING_START, characters: OPENING_CHARACTERS,
    title: "Beneath a Steel Sky · Comienzo",
    blurb: "Las tres primeras pantallas del freeware original (© Revolution Software). Clic izquierdo mira, derecho usa; el inventario, arriba." },
  description: "La introducción y las primeras pantallas del juego, montadas sobre el motor para comparar sus cinemáticas y su forma de jugar con las del original.",
  endEvent: OPENING_END,
  endText: "Joey vuelve a la vida en su armazón de robot. Aquí terminan las primeras escenas del juego montadas sobre el motor.",
};

/** Subtítulo con la fuente del juego, a resolución nativa (288 de los 320 píxeles), ampliado sin suavizar. */
function Subtitle({ font, text, speaker }: { font: BassFont | null; text: string; speaker?: string }) {
  const src = useMemo(() => {
    if (!font) return null;
    const color = (speaker && SUBTITLE_COLORS[speaker]) ?? "#e8e8f0";
    return renderBassText(font, text, 288, color, "center").canvas.toDataURL();
  }, [font, text, speaker]);
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <div className={own.subtitle}><img alt={text} src={src} /></div>;
}

/** El personaje de Foster en cada sala: su aspecto, agachado, u oculto mientras un sprite de escena hace de él (escalera, cornisa, foso). */
export function useFoster(configuration: BassAdventureConfiguration): NonNullable<BassGameProps["playerCharacters"]> {
  const { game, playerSets, playerSet } = configuration;
  const climbing = useWorldStateStore((s) => Boolean(s.flags["opening.stairs"] || s.flags["opening.staged"] || s.flags["h.foster"]));
  const crouched = useWorldStateStore((s) => Boolean(s.flags["opening.crouched"]));
  const look = useWorldStateStore((s) => playerSet?.(s.flags) ?? "");
  return useMemo(() => {
    const own = { ...game.playerCharacters, ...playerSets?.[look] };
    if (climbing) return { ...CLIMBING_PLAYER_CHARACTERS, ...Object.fromEntries(Object.keys(own).map((scene) => [scene, HIDDEN_PLAYER])) };
    return { ...(crouched ? CROUCHED_PLAYER_CHARACTERS : OPENING_PLAYER_CHARACTERS), ...own };
  }, [climbing, crouched, look, playerSets, game.playerCharacters]);
}

/**
 * Comienzo de *Beneath a Steel Sky*: la introducción en CD (importada a `CutsceneSequence` y reproducida por el motor),
 * las tres primeras pantallas jugables y un final de la prueba con reinicio.
 */
export default function BassOpening({ configuration = OPENING_CONFIGURATION }: { configuration?: BassAdventureConfiguration }) {
  const [stage, setStage] = useState<Stage>("title");
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  const [death, setDeath] = useState(STAIRS_DEATH);
  const [resume, setResume] = useState(false);
  const saved = useRef<Map<string, string>>(null);
  const [font, setFont] = useState<BassFont | null>(null);
  useEffect(() => { void loadBassFont().then(setFont); }, []);
  const sequence = intro as unknown as CutsceneSequence;

  const { game } = configuration;
  const content = useMemo(() => {
    const memory = (saved.current ??= new Map<string, string>());
    return { ...game.content, storage: { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); }, removeItem: (key: string) => { memory.delete(key); } } };
  }, [game.content]);
  const restart = () => { saved.current?.clear(); setResume(false); setStage("title"); };
  const retry = () => { if (!saved.current?.size) { restart(); return; } setResume(true); setStage("game"); };
  const playerCharacters = useFoster(configuration);
  if (stage === "game") {
    return (<>
      <BassGame {...game} content={content} resume={resume}
        playerCharacters={playerCharacters}
        onRuntime={(runtime) => {
          const cleanup = configuration.setup?.(runtime);
          const off = runtime.on("custom", (event) => {
          const message = configuration.notice?.(event);
          if (message) setNotice(message);
          if (configuration.endEvent && event.name === configuration.endEvent) setStage("end");
          if (event.name === OPENING_DEATH) {
            setDeath(configuration.death?.(String((event.payload as { reason?: string } | undefined)?.reason)) ?? STAIRS_DEATH);
            setStage("death");
          }
          });
          // Se guarda al recuperar el control en cada sala nueva, no a mitad de una escena.
          let entered = false;
          const save = () => { if (!entered || useInputLockStore.getState().inputLocked || useWorldStateStore.getState().flags["opening.failed"]) return; entered = false; configuration.beforeSave?.(runtime); runtime.executeCommand({ type: "game:save" }); };
          const saving = configuration.autosave ? [runtime.on("scene:changed", () => { entered = true; setTimeout(save, 500); }), runtime.on("input:lockChanged", () => queueMicrotask(save))] : [];
          return () => { cleanup?.(); off(); saving.forEach((stop) => stop()); };
        }} />
      {notice && <p className={own.notice} role="status">{notice}</p>}
    </>);
  }

  return (
    <main className={own.page}>
      <header className={own.bar}>
        <a href="/demos">← Demos</a>
        <h1>{game.title}</h1>
        <p>Introducción en CD y primeras pantallas del freeware original (© Revolution Software). Voces en inglés con subtítulos propios.</p>
      </header>
      <div className={own.fit}>
        <div className={own.screen}>
          {stage === "title" && (
            <div className={own.panel}>
              <h2>Beneath a Steel Sky</h2>
              <p>{configuration.description}</p>
              <button type="button" onClick={() => setStage("intro")}>Empezar</button>
            </div>
          )}
          {stage === "intro" && (
            <CutscenePlayer
              style={{ position: "absolute", inset: 0 }}
              sequence={sequence}
              onEnd={() => setStage("game")}
              renderSubtitle={(text, speaker) => <Subtitle font={font} text={text} speaker={speaker} />}
            />
          )}
          {stage === "end" && (
            <div className={own.panel}>
              <h2>Hasta aquí llega la prueba</h2>
              <p>{configuration.endText}</p>
              <button type="button" onClick={restart}>Reiniciar</button>
            </div>
          )}
          {stage === "death" && (
            <div className={own.panel}>
              <h2>{death.title}</h2>
              <p>{death.text}</p>
              <button type="button" onClick={retry}>Reintentar</button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
