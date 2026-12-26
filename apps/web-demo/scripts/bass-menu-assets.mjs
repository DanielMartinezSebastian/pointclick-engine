// Recorta y reduce las piezas del kit de menús (docs/design/bass-game-menu/asset-kit) a lo que carga la página.
// Uso: node apps/web-demo/scripts/bass-menu-assets.mjs
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const kit = new URL("../../../docs/design/bass-game-menu/asset-kit/", import.meta.url);
const out = new URL("../public/assets/demos/bass/ui/", import.meta.url);
const atlas = JSON.parse(await readFile(new URL("atlas.json", kit), "utf8"));
/** Alto de salida por archivo: el doble o el triple de lo que mide en pantalla. */
const HEIGHT = { "panel-frame.png": 560, "button-states.png": 80, "touch-button-states.png": 144, "mobile-icons.png": 84, "option-controls.png": 60, "joystick-parts.png": 240 };

await mkdir(out, { recursive: true });
for (const { file, frames } of atlas.files) for (const { name, sourceRect, alphaBounds } of frames) {
  // El marco trae mucho margen vacío: su recorte es el del dibujo.
  const { x, y, width, height } = name === "panel-frame" ? alphaBounds : sourceRect;
  // La palanca del joystick va a la misma escala que su base.
  const scale = name.startsWith("joystick") ? HEIGHT[file] / 476 : HEIGHT[file] / height;
  await sharp(fileURLToPath(new URL(file, kit))).extract({ left: x, top: y, width, height })
    .resize(Math.round(width * scale), Math.round(height * scale)).webp({ quality: 88, alphaQuality: 95 }).toFile(fileURLToPath(new URL(`${name}.webp`, out)));
}
