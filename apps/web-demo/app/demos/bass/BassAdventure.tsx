"use client";
import BassOpening, { type BassAdventureConfiguration } from "../bass-opening/BassOpening";
import { OPENING_CHARACTERS } from "../../../demo-content/bass-opening/visuals";
import { JOEY } from "../bass-ref/characters";
import { BASS_FULL_CONTENT, BASS_FULL_RULES, BASS_FULL_START } from "../../../demo-content/bass-full";
import { WORKSHOP_JOBSWORTH, WORKSHOP_PLAYER_CHARACTERS } from "../../../demo-content/bass-full/visuals";

const configuration: BassAdventureConfiguration = {
  game: { content: BASS_FULL_CONTENT, rules: BASS_FULL_RULES, start: BASS_FULL_START,
    characters: { ...OPENING_CHARACTERS, joey: JOEY, "workshop-jobsworth": WORKSHOP_JOBSWORTH },
    playerCharacters: WORKSHOP_PLAYER_CHARACTERS,
    title: "Beneath a Steel Sky · Aventura",
    blurb: "Ampliación por fases del freeware original (© Revolution Software). Clic izquierdo mira, derecho usa o habla; inventario arriba." },
  description: "Aventura en construcción por fases: huye de los guardias, reactiva a Joey y explora el taller de Hobbins. La alarma y el descenso son el siguiente bloque.",
  endEvent: "bass.full.end",
  endText: "Has completado el contenido disponible de esta fase.",
};

export default function BassAdventure() {
  return <BassOpening configuration={configuration} />;
}
