// The title screen of BASS: Foster and Joey, each on a sheet of drawings at their original size (those of the game are scaled up 5 x 6).
// Use, from the repository: node apps/web-demo/scripts/bass-title-assets.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const PUBLIC = "apps/web-demo/public", ACTORS = `${PUBLIC}/assets/demos/bass-ref/actors`, OUT = `${PUBLIC}/assets/demos/bass/title`, SCALE = [5, 6];
const run = (name, from, to, every = 1) => Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => [name, from + i * every]);
/** The drawings of each one, in the order of the sheet. */
const SHEETS = {
  foster: { size: [64, 56], frames: [...run("walk", 21, 50), ...run("talk_down", 1, 72, 6), ...run("talk_left", 1, 72, 6), ...run("talk_right", 1, 72, 6), ...run("get_anchor", 1, 9), ...run("get_ticket", 1, 11), ...run("give_mag", 1, 9), ...run("push_globe", 1, 6), ...run("shrug", 1, 6), ["talk_up", 1], ["walk", 11]] },
  joey: { size: [32, 28], frames: [...run("left", 1, 8), ...run("right", 1, 8), ["st_down", 1], ["st_left", 1], ["st_right", 1], ["st_up", 1], ...run("talk_down", 1, 24, 2), ...run("talk_left", 1, 24, 2), ...run("talk_right", 1, 24, 2)] },
};
mkdirSync(OUT, { recursive: true });
const index = {};
for (const [actor, { size: [w, h], frames }] of Object.entries(SHEETS)) {
  const tiles = await Promise.all(frames.map(async ([name, n], i) => {
    const { data, info } = await sharp(`${ACTORS}/${actor}/${name}_${String(n).padStart(3, "0")}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), small = Buffer.alloc(w * h * 4);
    if (info.width !== w * SCALE[0] || info.height !== h * SCALE[1]) throw Error(`${name} ${n}: ${info.width}x${info.height}`);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.copy(small, (y * w + x) * 4, (y * SCALE[1] * info.width + x * SCALE[0]) * 4, (y * SCALE[1] * info.width + x * SCALE[0]) * 4 + 4);
    return { input: small, raw: { width: w, height: h, channels: 4 }, left: i * w, top: 0 };
  }));
  await sharp({ create: { width: w * frames.length, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(tiles).png({ palette: true, dither: 0, compressionLevel: 9, effort: 10 }).toFile(`${OUT}/${actor}.png`);
  index[actor] = { size: [w, h], frames: frames.map(([name, n]) => `${name}-${n}`) };
}
writeFileSync("apps/web-demo/demo-content/bass-opening/title.json", `${JSON.stringify(index)}\n`);
console.log(Object.entries(index).map(([actor, { frames }]) => `${actor}: ${frames.length}`).join(", "));
