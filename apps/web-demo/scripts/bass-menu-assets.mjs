// Cuts out and shrinks the pieces of the menu kits (docs/design/bass-game-menu) that the page loads.
// Use: node apps/web-demo/scripts/bass-menu-assets.mjs
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const design = new URL("../../../docs/design/bass-game-menu/", import.meta.url);
const out = new URL("../public/assets/demos/bass/ui/", import.meta.url);
/**
 * For each kit, which piece comes out with which name and at what height: twice or three times what it measures on the screen. The second kit
 * (desktop frame and controls) repeats names of the first.
 */
const KITS = [
  { atlas: "asset-kit/atlas.json", pieces: {
    "panel-frame": ["panel-frame", 560], "button-normal": ["button-normal", 80], "button-selected": ["button-selected", 80], "button-pressed": ["button-pressed", 80], "button-disabled": ["button-disabled", 80],
    cancel: ["cancel", 84], "slider-thumb": ["slider-thumb", 60], "toggle-off": ["toggle-off", 60], "toggle-on": ["toggle-on", 60],
    // The stick goes at the same scale as its base (476 px tall in the original).
    "joystick-base": ["joystick-base", 240], "joystick-base-active": ["joystick-base-active", 240], "joystick-thumb": ["joystick-thumb", 132], "joystick-thumb-active": ["joystick-thumb-active", 132],
  } },
  { atlas: "desktop-finish-v2/atlas.json", pieces: {
    "desktop-bezel": ["desktop-bezel", 519], "desktop-backdrop": ["desktop-backdrop", 720],
    "toolbar-normal": ["toolbar-normal", 144], "toolbar-selected": ["toolbar-selected", 144], "toolbar-pressed": ["toolbar-pressed", 144],
    inventory: ["glyph-inventory", 84], explore: ["glyph-explore", 84], pause: ["glyph-pause", 84], "sound-on": ["glyph-sound-on", 84], "sound-off": ["glyph-sound-off", 84], fullscreen: ["glyph-fullscreen", 84],
  } },
];

await mkdir(out, { recursive: true });
for (const { atlas, pieces } of KITS) {
  const base = new URL(atlas, design), { files } = JSON.parse(await readFile(base, "utf8"));
  for (const { file, frames } of files) for (const { name, sourceRect, alphaBounds } of frames) {
    const piece = pieces[name];
    if (!piece) continue;
    // Frames come with an empty margin: they are cut to the drawing.
    const { x, y, width, height } = /frame|bezel/.test(name) ? alphaBounds : sourceRect;
    await sharp(fileURLToPath(new URL(file, base))).extract({ left: x, top: y, width, height })
      .resize({ height: piece[1] }).webp({ quality: 88, alphaQuality: 95 }).toFile(fileURLToPath(new URL(`${piece[0]}.webp`, out)));
  }
}
