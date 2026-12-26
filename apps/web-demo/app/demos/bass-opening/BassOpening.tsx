"use client";
import { useEffect, useMemo, useState } from "react";
import { CutscenePlayer, type CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { useWorldStateStore, type CutsceneSequence, type GameRuntime } from "@pointclick-engine/engine-core";
import intro from "../../../demo-content/bass-opening/intro.json";
import { OPENING_CONTENT, OPENING_DEATH, OPENING_END, OPENING_RULES, OPENING_START } from "../../../demo-content/bass-opening";
import { BassGame, type BassGameProps } from "../bass-ref/BassRef";
import { BassLabel } from "../bass-ref/BassLabel";
import { loadBassFont, renderBassText, type BassFont } from "../bass-ref/bassText";
import own from "./bassOpening.module.css";
import { CLIMBING_PLAYER_CHARACTERS, CROUCHED_PLAYER_CHARACTERS, HIDDEN_PLAYER, OPENING_CHARACTERS, OPENING_PLAYER_CHARACTERS } from "../../../demo-content/bass-opening/visuals";

/** Color de los subtítulos por quien habla (la voz del CD es inglesa; el texto, traducción propia). */
const SUBTITLE_COLORS: Record<string, string> = { Foster: "#c7b6b6", Joey: "#a29ecb", Reich: "#e2b0a0" };

export const STAIRS_DEATH = { title: "El vigilante ha visto a Foster", text: "La escalera estaba vigilada. Busca otra salida antes de bajar a la fábrica." };

type Stage = "title" | "intro" | "game" | "end" | "death";

/** Un juego montado sobre la interfaz del comienzo. La aventura completa tiene sus propios menús (`BassAdventure`). */
export interface BassAdventureConfiguration {
  game: Pick<BassGameProps, "content" | "rules" | "start" | "characters" | "title" | "blurb" | "playerCharacters" | "layer">;
  description: string;
  /** Evento que cierra la partida con un panel final; la ampliación no tiene. */
  endEvent?: string;
  endText?: string;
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
export function Subtitle({ font, text, speaker }: { font: BassFont | null; text: string; speaker?: string }) {
  const src = useMemo(() => {
    if (!font) return null;
    const color = (speaker && SUBTITLE_COLORS[speaker]) ?? "#e8e8f0";
    return renderBassText(font, text, 288, color, "center").canvas.toDataURL();
  }, [font, text, speaker]);
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <div className={own.subtitle}><img alt={text} src={src} /></div>;
}

/** Cuánto se ve el aviso de saltar la introducción (ms). */
const SKIP_HINT_MS = 30_000;
/** Aviso de la introducción, con la letra del juego: abajo, centrado y parpadeando despacio, al principio. */
export function SkipHint() {
  const [visible, setVisible] = useState(true);
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), SKIP_HINT_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return <div className={own.skip} data-testid="skip-hint"><BassLabel text={touch ? "Toca la pantalla para saltar la introducción" : "Haz clic o pulsa Escape para saltar la introducción"} scale={null} align="center" /></div>;
}

/** Todos los aspectos que `useFoster` puede dar en cada sala. */
export function fosterVariants({ game, playerSets }: Pick<BassAdventureConfiguration, "game" | "playerSets">): Record<string, CharacterDefinition[]> {
  const all: Record<string, CharacterDefinition>[] = [OPENING_PLAYER_CHARACTERS, CROUCHED_PLAYER_CHARACTERS, game.playerCharacters ?? {}, ...Object.values(playerSets ?? {})];
  const variants: Record<string, CharacterDefinition[]> = {};
  for (const map of all) for (const [scene, character] of Object.entries(map)) (variants[scene] ??= [HIDDEN_PLAYER]).push(character);
  return variants;
}

/** El personaje de Foster en cada sala: su aspecto, agachado, u oculto mientras un sprite de escena hace de él (escalera, cornisa, foso). */
export function useFoster(configuration: Pick<BassAdventureConfiguration, "game" | "playerSets" | "playerSet">): NonNullable<BassGameProps["playerCharacters"]> {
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

const OPENING_VARIANTS = fosterVariants(OPENING_CONFIGURATION);

/**
 * Comienzo de *Beneath a Steel Sky*: la introducción en CD (importada a `CutsceneSequence` y reproducida por el motor),
 * las tres primeras pantallas jugables y un final de la prueba con reinicio.
 */
export default function BassOpening({ configuration = OPENING_CONFIGURATION }: { configuration?: BassAdventureConfiguration }) {
  const [stage, setStage] = useState<Stage>("title");
  const [font, setFont] = useState<BassFont | null>(null);
  useEffect(() => { void loadBassFont().then(setFont); }, []);
  const sequence = intro as unknown as CutsceneSequence;

  const { game } = configuration;
  const restart = () => setStage("title");
  const playerCharacters = useFoster(configuration);
  if (stage === "game") {
    return (
      <BassGame {...game}
        playerCharacters={playerCharacters}
        playerVariants={OPENING_VARIANTS}
        onRuntime={(runtime) => {
          const cleanup = configuration.setup?.(runtime);
          const off = runtime.on("custom", (event) => {
            if (configuration.endEvent && event.name === configuration.endEvent) setStage("end");
            if (event.name === OPENING_DEATH) setStage("death");
          });
          return () => { cleanup?.(); off(); };
        }} />
    );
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
              skipHint={<SkipHint />}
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
              <h2>{STAIRS_DEATH.title}</h2>
              <p>{STAIRS_DEATH.text}</p>
              <button type="button" onClick={restart}>Reintentar</button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
