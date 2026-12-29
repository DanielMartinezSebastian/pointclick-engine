// Free models to try the lab with, reduced to a few hundred KB. Their licences are in public/assets/lab/pixel-character/README.md.
import type { Settings } from "./settings";

const ROOT = "/assets/lab/pixel-character";
export type Sample = { id: string; name: string; file: string; clip?: string; settings?: Partial<Settings> };

export const SAMPLES: readonly Sample[] = [
  { id: "robot", name: "Robot · 14 animaciones", file: `${ROOT}/RobotExpressive.glb`, clip: "Walking" },
  { id: "fox", name: "Zorro · 3 animaciones", file: `${ROOT}/models/fox.glb`, clip: "Run", settings: { angle: 270 } },
  { id: "skull", name: "Calavera", file: `${ROOT}/models/skull.glb`, settings: { motion: "spin", frames: 16, elevation: 5 } },
  { id: "chest", name: "Cofre del tesoro", file: `${ROOT}/models/treasure-chest.glb`, settings: { angle: 330, elevation: 25 } },
  { id: "armchair", name: "Butaca", file: `${ROOT}/models/armchair.glb`, settings: { angle: 325, elevation: 25 } },
  { id: "clock", name: "Reloj de pie", file: `${ROOT}/models/clock.glb`, settings: { angle: 335 } },
  { id: "lantern", name: "Farol", file: `${ROOT}/models/lantern.glb`, settings: { motion: "sway", motionAmount: 25 } },
  { id: "city", name: "Manzana de ciudad", file: `${ROOT}/models/city.glb`, settings: { angle: 315, elevation: 35, motion: "spin", frames: 16 } },
  { id: "horse", name: "Estatua de caballo", file: `${ROOT}/models/horse.glb`, settings: { angle: 300 } },
  { id: "bust", name: "Busto de mármol", file: `${ROOT}/models/bust.glb`, settings: { angle: 330 } },
  { id: "rat", name: "Rata", file: `${ROOT}/models/rat.glb`, settings: { angle: 270, elevation: 15 } },
  { id: "duck", name: "Patito de goma", file: `${ROOT}/models/duck.glb`, settings: { angle: 320, motion: "bounce", motionAmount: 60 } },
];
