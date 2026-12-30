// The approved art of the template `mist-post`, out of what the painter delivered (`raw/template-pilot/delivery/art`, that git ignores). Nothing is painted here: each step takes the
// colours of its standing pose, the steps go in the order in which one walks, the objects lose the purple of the background they were cut from, and three icons are drawn again.
// Use: node apps/web-demo/scripts/mist-post-art.mjs
import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const FROM = "apps/web-demo/assets-src/generated/raw/template-pilot/delivery/art", TO = "apps/web-demo/assets-src/templates/mist-post";
const walk = (dir) => readdirSync(dir).flatMap((name) => (statSync(`${dir}/${name}`).isDirectory() ? walk(`${dir}/${name}`) : [`${dir}/${name}`]));
const raw = async (file) => { const { data: p, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { p, w: info.width, h: info.height }; };
const save = async ({ p, w, h }, file) => { mkdirSync(path.dirname(`${TO}/${file}`), { recursive: true }); await sharp(p, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 94, alphaQuality: 100, effort: 6 }).toFile(`${TO}/${file}`); };

/** The delivered steps, in the order in which they are walked: a leg goes up, is at its highest and lands, and then the other one. Seen from the side, a single step from heel to heel. */
const STEPS = { south: [2, 3, 1, 5, 4, 6], north: [2, 3, 1, 6, 4, 5], east: [1, 2, 3, 6, 4] };
const two = (n) => String(n).padStart(2, "0");

/** How the light of a picture is spread: how bright each part of its solid pixels is, from the darkest to the brightest. */
const PARTS = [0.02, 0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 0.95], light = (p, i) => (p[i] + p[i + 1] + p[i + 2]) / 3;
function spread({ p }) { const all = []; for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 240) all.push(light(p, i)); all.sort((x, y) => x - y); return PARTS.map((part) => all[Math.floor(part * (all.length - 1))]); }
/** Gives a picture the light of another one of the same character, and leaves its hues alone: each edit of a drawing came out a little paler than the one before. */
function likened(image, model) {
  const points = [[0, 0]]; spread(image).forEach((v, n) => { if (v > points.at(-1)[0]) points.push([v, Math.max(points.at(-1)[1], model[n])]); }); if (points.at(-1)[0] < 255) points.push([255, 255]);
  for (let i = 0; i < image.p.length; i += 4) {
    const v = light(image.p, i); if (!v) continue; const n = Math.max(1, points.findIndex(([x]) => x >= v)), [x0, y0] = points[n - 1], [x1, y1] = points[n], gain = (y0 + ((v - x0) * (y1 - y0)) / (x1 - x0)) / v;
    for (let k = 0; k < 3; k++) image.p[i + k] = Math.min(255, Math.round(image.p[i + k] * gain));
  }
  return image;
}
/** What was left of the magenta on the edge of an object: the same darkness, in the ink of the rest of the drawings. */
function withoutPurple(image) {
  const { p } = image, INK = [38, 30, 34];
  for (let i = 0; i < p.length; i += 4) { const [r, g, b] = p.subarray(i, i + 3); if (p[i + 3] && Math.min(r, b) > g + 14 && b > r * 0.6) { const light = Math.min(1.5, (r + g + b) / 3 / 34); for (let k = 0; k < 3; k++) p[i + k] = Math.round(INK[k] * light); } }
  return image;
}

const CREAM = "#FFF1D6", DARK = "#263244";
/** An open hand, a hand that pushes a door, and a menu that is seen over anything. */
const ICONS = {
  "ui/verb-take": `<path d="M18 38 10 30V24H16L20 28V14H26V10H32V8H38V12H44V18H50V42L42 56H26Z"/><path d="M26 14V28M32 10V28M38 12V28M44 18V30" fill="none" stroke-width="3"/>`,
  "ui/verb-push": `<path d="M4 36V26H12L18 22H34V28H40V34H42V40H40V46H34V50H16L10 46H4Z"/><path d="M26 28H34M26 34H40M26 40H40" fill="none" stroke-width="3"/><rect x="48" y="6" width="10" height="52" fill="#72B3AE"/>`,
  "ui/menu": `<rect x="8" y="10" width="48" height="10"/><rect x="8" y="27" width="48" height="10"/><rect x="8" y="44" width="48" height="10"/>`,
};

mkdirSync(TO, { recursive: true });
const models = {}; for (const way of ["south", "east", "north"]) models[way] = spread(await raw(`${FROM}/player/idle-${way}.webp`));
let count = 0;
for (const file of walk(FROM)) {
  const name = file.slice(FROM.length + 1), step = /^player\/walk-(\w+)-/.exec(name); count++;
  if (step) { count--; continue; }
  const way = /^player\/\w+-(south|east|north)/.exec(name)?.[1];
  if (way && !name.includes("idle")) await save(likened(await raw(file), models[way]), name);
  else if (/^(items|props)\//.test(name)) await save(withoutPurple(await raw(file)), name);
  else if (ICONS[name.replace(".webp", "")]) { const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" shape-rendering="crispEdges"><g fill="${CREAM}" stroke="${DARK}" stroke-width="4" stroke-linejoin="miter">${ICONS[name.replace(".webp", "")]}</g></svg>\n`; mkdirSync(`${TO}/ui`, { recursive: true }); writeFileSync(`${TO}/${name.replace(".webp", ".svg")}`, svg); await sharp(Buffer.from(svg)).webp({ lossless: true }).toFile(`${TO}/${name}`); }
  else { mkdirSync(path.dirname(`${TO}/${name}`), { recursive: true }); copyFileSync(file, `${TO}/${name}`); }
}
for (const [way, order] of Object.entries(STEPS)) for (const [i, from] of order.entries()) { await save(likened(await raw(`${FROM}/player/walk-${way}-${two(from)}.webp`), models[way]), `player/walk-${way}-${two(i + 1)}.webp`); count++; }
console.log(count, "files", (walk(TO).reduce((sum, file) => sum + statSync(file).size, 0) / 1e6).toFixed(2), "MB");
