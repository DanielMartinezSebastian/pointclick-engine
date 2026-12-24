"use client";
import BassOpening, { type BassAdventureConfiguration } from "../bass-opening/BassOpening";
import { OPENING_CHARACTERS } from "../../../demo-content/bass-opening/visuals";
import { BASS_FULL_CONTENT, BASS_FULL_RULES, BASS_FULL_START } from "../../../demo-content/bass-full";
import { FURNACE_PLAYER_CHARACTERS, MACHINE_CHARACTERS } from "../../../demo-content/bass-full/machineVisuals";
import { BASS_FULL_END, BASS_MUSIC, installBassFurnace } from "../../../demo-content/bass-full/furnace";
import { installBassMachine } from "../../../demo-content/bass-full/machine";
import { WORKSHOP_JOBSWORTH, WORKSHOP_PLAYER_CHARACTERS } from "../../../demo-content/bass-full/visuals";
import { installBassAlarm } from "../../../demo-content/bass-full/alarm";
import { installBassWorkshop } from "../../../demo-content/bass-full/cycle";

const configuration: BassAdventureConfiguration = {
  setup: (runtime) => {
    const offs = [installBassAlarm(runtime), installBassWorkshop(runtime), installBassMachine(runtime), installBassFurnace(runtime),
      runtime.on("custom", (event) => {
        if (event.name === BASS_MUSIC) runtime.emit({ type: "audio:musicRequested", trackUrl: (event.payload as { track: string }).track, fadeMs: 0, loop: false });
      })];
    return () => offs.forEach((off) => off());
  },
  game: { content: BASS_FULL_CONTENT, rules: BASS_FULL_RULES, start: BASS_FULL_START,
    characters: { ...OPENING_CHARACTERS, ...MACHINE_CHARACTERS, "workshop-jobsworth": WORKSHOP_JOBSWORTH },
    playerCharacters: { ...WORKSHOP_PLAYER_CHARACTERS, ...FURNACE_PLAYER_CHARACTERS },
    title: "Beneath a Steel Sky · Aventura",
    blurb: "Ampliación por fases del freeware original (© Revolution Software). Clic izquierdo mira, derecho usa o habla; inventario arriba." },
  description: "Huye de los guardias, reactiva a Joey y usa la alarma para investigar el taller de Hobbins. Repara el transportador, baja al horno y encuentra la salida. Las plantas superiores siguen en construcción.",
  endEvent: BASS_FULL_END,
  endText: "Foster y Joey salen del horno. Aquí termina, de momento, la parte jugable de la aventura.",
};

export default function BassAdventure() {
  return <BassOpening configuration={configuration} />;
}
