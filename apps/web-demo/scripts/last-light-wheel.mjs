// The flywheel of the generator, turning. In the painting it is seen at an angle: an oval rim with depth, and six spokes set back inside it. They are drawn again here, in the
// colours of the painting, and turned in their own plane; the rim in front and the hub stay those of the painting.
import sharp from "sharp";

/** In pixels of the painting at 1600 x 900: the inner edge of the rim in front, the hole behind, and the plane of the spokes. */
export const RIM = { x: 413, y: 500, rx: 104, ry: 137 };
const BACK = { x: 443, y: 502, rx: 103, ry: 133 }, SPOKES = { x: 425, y: 503, rx: 105, ry: 138 }, HUB = { x: 421, y: 505, rx: 37, ry: 39 }, DEEP = 16;
const COUNT = 6, INK = "#0a1413";
/** Half the width of a spoke at each distance from the middle: it opens where it meets the rim. */
const SHAPE = [[.2, .1], [.55, .115], [.82, .15], [.95, .21], [1.08, .3]];

const oval = ({ x, y, rx, ry }, fill, more = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
function spoke(angle, shift) {
  const at = (r, side) => { const c = Math.cos(angle), s = Math.sin(angle), u = r * c - side * s, v = r * s + side * c; return `${(SPOKES.x + shift + u * SPOKES.rx).toFixed(1)} ${(SPOKES.y + shift / 8 + v * SPOKES.ry).toFixed(1)}`; };
  return `M${SHAPE.map(([r, w]) => at(r, -w)).join("L")}L${[...SHAPE].reverse().map(([r, w]) => at(r, w)).join("L")}Z`;
}
const mix = (a, b, t) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("")}`;

/** The painting with the wheel turned `turn` of the way from one spoke to the next. */
export async function turned(painting, turn) {
  const angles = Array.from({ length: COUNT }, (_, i) => ((i + turn) / COUNT) * Math.PI * 2 - Math.PI / 2), { width, height } = await sharp(painting).metadata();
  const sides = angles.map((a) => Array.from({ length: DEEP / 2 }, (_, i) => `<path d="${spoke(a, DEEP - i * 2)}" fill="#0c1716"/>`).join("")).join("");
  const faces = angles.map((a) => `<path d="${spoke(a, 0)}" fill="${mix("#1a2f2a", "#294a40", (Math.sin(a) + 1) / 2)}" stroke="${INK}" stroke-width="3"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs>
    <clipPath id="rim">${oval(RIM, "#fff")}</clipPath><clipPath id="hole">${oval(BACK, "#fff")}</clipPath>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f7a73"/><stop offset=".55" stop-color="#69736e"/><stop offset="1" stop-color="#525d5b"/></linearGradient>
    <linearGradient id="inner" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1717"/><stop offset=".7" stop-color="#10221f"/><stop offset="1" stop-color="#1d3831"/></linearGradient></defs>
    <g clip-path="url(#rim)">${oval(RIM, "url(#inner)")}<g clip-path="url(#hole)">${oval(BACK, "url(#wall)")}<path d="M468 482H620V500H468Z" fill="#466a5e"/><path d="M462 500H620V720H470V560Z" fill="#1d3a33"/><circle cx="452" cy="505" r="27" fill="#0d1918"/></g>${oval(BACK, "none", `stroke="${INK}" stroke-width="3"`)}${sides}${faces}</g>${oval(RIM, "none", `stroke="${INK}" stroke-width="3"`)}</svg>`;
  const hub = await sharp(painting).ensureAlpha().composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${oval(HUB, "#fff")}</svg>`), blend: "dest-in" }]).png().toBuffer();
  return sharp(painting).composite([{ input: Buffer.from(svg) }, { input: hub }]).png().toBuffer();
}
