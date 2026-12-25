"use client";
import BassOpening, { type BassAdventureConfiguration } from "../bass-opening/BassOpening";
import { OPENING_CHARACTERS } from "../../../demo-content/bass-opening/visuals";
import { BASS_FULL_CONTENT, BASS_FULL_RULES, BASS_FULL_START } from "../../../demo-content/bass-full";
import { FURNACE_PLAYER_CHARACTERS, MACHINE_CHARACTERS } from "../../../demo-content/bass-full/machineVisuals";
import { installBassFurnace } from "../../../demo-content/bass-full/furnace";
import LincTerminal from "./LincTerminal";
import { SPEECH_COLORS } from "../bass-ref/characters";
import { SKY_SAVE } from "../../../demo-content/bass-full/sky/runtime";
import { installSkies, SKY_CHARACTERS, SKY_COLORS, SKY_PLAYER_SETS } from "../../../demo-content/bass-full/sky";
import { installBassMachine } from "../../../demo-content/bass-full/machine";
import { WORKSHOP_JOBSWORTH, WORKSHOP_PLAYER_CHARACTERS } from "../../../demo-content/bass-full/visuals";
import { installBassAlarm } from "../../../demo-content/bass-full/alarm";
import { installBassWorkshop } from "../../../demo-content/bass-full/cycle";

const TEXTS = new Map(BASS_FULL_RULES.map((rule) => [rule.key, rule.phrases[0] ?? ""]));
for (const [id, color] of Object.entries(SKY_COLORS)) SPEECH_COLORS[id] ??= color;
export const configuration: BassAdventureConfiguration = {
  setup: (runtime) => {
    const offs = [installBassAlarm(runtime), installBassWorkshop(runtime), installBassMachine(runtime), installBassFurnace(runtime), installSkies(runtime)];
    return () => offs.forEach((off) => off());
  },
  game: { content: BASS_FULL_CONTENT, rules: BASS_FULL_RULES, start: BASS_FULL_START,
    characters: { ...OPENING_CHARACTERS, ...MACHINE_CHARACTERS, ...SKY_CHARACTERS, "workshop-jobsworth": WORKSHOP_JOBSWORTH },
    playerCharacters: { ...WORKSHOP_PLAYER_CHARACTERS, ...FURNACE_PLAYER_CHARACTERS },
    layer: <LincTerminal texts={(id) => TEXTS.get(`t.${id}`) ?? ""} />,
    title: "Beneath a Steel Sky · Aventura",
    blurb: "Ampliación por fases del freeware original (© Revolution Software). Clic izquierdo mira, derecho usa o habla; inventario arriba." },
  description: "Huye de los guardias, reactiva a Joey y usa la alarma para investigar el taller de Hobbins. Repara el transportador, baja al horno y sal con Joey a la pasarela, la planta motriz y el vestíbulo de Seguridad. El resto del nivel sigue en construcción.",
  playerSet: (flags) => String(flags["foster.set"] ?? 1),
  playerSets: SKY_PLAYER_SETS,
  autosave: true,
  beforeSave: (runtime) => runtime.emit({ type: "custom", name: SKY_SAVE }),
  death: () => ({ title: "Foster ha muerto", text: "«Reintentar» vuelve al momento en que entraste en la sala." }),
};

export default function BassAdventure() {
  return <BassOpening configuration={configuration} />;
}
