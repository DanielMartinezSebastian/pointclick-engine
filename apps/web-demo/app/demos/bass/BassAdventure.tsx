"use client";
import BassOpening, { type BassAdventureConfiguration } from "../bass-opening/BassOpening";
import { OPENING_CHARACTERS } from "../../../demo-content/bass-opening/visuals";
import { BASS_FULL_CONTENT, BASS_FULL_RULES, BASS_FULL_START } from "../../../demo-content/bass-full";
import { FURNACE_PLAYER_CHARACTERS, MACHINE_CHARACTERS } from "../../../demo-content/bass-full/machineVisuals";
import { installBassFurnace } from "../../../demo-content/bass-full/furnace";
import { BASS_PENDING, installBassWalkway } from "../../../demo-content/bass-full/walkway";
import { WALKWAY_CHARACTERS, WALKWAY_PLAYER_CHARACTERS } from "../../../demo-content/bass-full/walkwayVisuals";
import { BASS_CHECKPOINT, installBassPower } from "../../../demo-content/bass-full/power";
import { POWER_CHARACTERS, POWER_PLAYER_CHARACTERS } from "../../../demo-content/bass-full/powerVisuals";
import { installBassMachine } from "../../../demo-content/bass-full/machine";
import { WORKSHOP_JOBSWORTH, WORKSHOP_PLAYER_CHARACTERS } from "../../../demo-content/bass-full/visuals";
import { installBassAlarm } from "../../../demo-content/bass-full/alarm";
import { installBassWorkshop } from "../../../demo-content/bass-full/cycle";

const DEATHS: Record<string, { title: string; text: string }> = {
  blowoff: { title: "Foster ha recibido una descarga", text: "El casquillo tenía corriente. Conviene cortarla antes de poner nada en él." },
  scandie: { title: "El escáner ha fulminado a Foster", text: "La tarjeta de Reich no está autorizada para ese ascensor. Aquí no sirve insistir." },
};
const configuration: BassAdventureConfiguration = {
  setup: (runtime) => {
    const offs = [installBassAlarm(runtime), installBassWorkshop(runtime), installBassMachine(runtime), installBassFurnace(runtime), installBassWalkway(runtime), installBassPower(runtime)];
    return () => offs.forEach((off) => off());
  },
  game: { content: BASS_FULL_CONTENT, rules: BASS_FULL_RULES, start: BASS_FULL_START,
    characters: { ...OPENING_CHARACTERS, ...MACHINE_CHARACTERS, ...WALKWAY_CHARACTERS, ...POWER_CHARACTERS, "workshop-jobsworth": WORKSHOP_JOBSWORTH },
    playerCharacters: { ...WORKSHOP_PLAYER_CHARACTERS, ...FURNACE_PLAYER_CHARACTERS, ...WALKWAY_PLAYER_CHARACTERS, ...POWER_PLAYER_CHARACTERS },
    title: "Beneath a Steel Sky · Aventura",
    blurb: "Ampliación por fases del freeware original (© Revolution Software). Clic izquierdo mira, derecho usa o habla; inventario arriba." },
  description: "Huye de los guardias, reactiva a Joey y usa la alarma para investigar el taller de Hobbins. Repara el transportador, baja al horno y sal con Joey a la pasarela, la planta motriz y el vestíbulo de Seguridad. El resto del nivel sigue en construcción.",
  checkpointEvent: BASS_CHECKPOINT,
  death: (reason) => DEATHS[reason],
  notice: (event) => event.name !== BASS_PENDING ? undefined : (event.payload as { what: string }).what === "terminal"
    ? "El terminal de LINC todavía no está montado." : "Esa zona todavía no está montada: de momento no se puede pasar.",
};

export default function BassAdventure() {
  return <BassOpening configuration={configuration} />;
}
