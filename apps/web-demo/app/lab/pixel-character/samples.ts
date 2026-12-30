// Free models and sprite sheets to try the lab with, reduced to a few hundred KB. Their licences are in public/assets/lab/pixel-character/README.md.
import type { Settings } from "@pointclick-engine/engine-studio/pixel";

const ROOT = "/assets/lab/pixel-character";
export type Sample = { id: string; name: string; file: string; clip?: string; settings?: Partial<Settings>; /** In a sprite sheet, what each row does. */ rows?: string[] };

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

/** Drawn large, already pixel art, and effects. How they are cut is left to the lab, as with any other sheet. */
export const SHEET_SAMPLES: readonly Sample[] = [
  { id: "knight", name: "Caballero · 5 animaciones", file: `${ROOT}/sheets/knight.webp`, clip: "Correr", rows: ["En reposo", "Caminar", "Correr", "Atacar", "Saltar"], settings: { fps: 12 } },
  { id: "ninja", name: "Ninja · 4 animaciones", file: `${ROOT}/sheets/ninja.webp`, clip: "Correr", rows: ["En reposo", "Correr", "Atacar", "Saltar"], settings: { fps: 12 } },
  { id: "dino", name: "Dinosaurio · 4 animaciones", file: `${ROOT}/sheets/dino.webp`, clip: "Caminar", rows: ["En reposo", "Caminar", "Correr", "Saltar"], settings: { fps: 12 } },
  { id: "shepherd", name: "Pastor alemán · pixel art", file: `${ROOT}/sheets/shepherd.png`, clip: "Caminar", rows: ["Ladrar", "Caminar", "Correr"], settings: { fps: 8 } },
  { id: "cat", name: "Gato · pixel art", file: `${ROOT}/sheets/cat.png`, clip: "Todas las filas", settings: { fps: 6 } },
  { id: "hero", name: "Héroe con fondo · pixel art", file: `${ROOT}/sheets/hero.png`, settings: { fps: 8 } },
  { id: "ghost", name: "Espectro de hielo · pixel art", file: `${ROOT}/sheets/ghost.png`, clip: "Atacar", rows: ["Morir", "Atacar", "Flotar"], settings: { fps: 8 } },
  { id: "fire", name: "Fuego", file: `${ROOT}/sheets/fire.webp`, settings: { fps: 15 } },
  { id: "explosion", name: "Explosión", file: `${ROOT}/sheets/explosion.webp`, clip: "Todas las filas", settings: { fps: 24 } },
];
