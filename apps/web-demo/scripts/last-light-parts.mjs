// Two pieces of the paintings of "The Last Light" drawn again, in pixels of the painting at 1600 x 900: the lever of the lamp, that has to move, and the clips of the fuse box,
// that have to hold a fuse lying across them.
import sharp from "sharp";

const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900">${body}</svg>`);
const INK = "#15100e";

// ── The lever ──
/** Where it turns, how long it is, and how far it leans, in degrees, from at rest to pulled. */
const PIVOT = [1117, 526], LONG = 97; export const LEANS = [25, 11, -4, -18, -31];
/** The box, in the room, where the lever is seen at any moment. */
export const LEVER_BOX = { x0: 1044, y0: 410, x1: 1182, y1: 536 };
const REST = `<g transform="rotate(${LEANS[0]} ${PIVOT.join(" ")})"><path d="M${PIVOT[0] - 13} ${PIVOT[1] + 8}V${PIVOT[1] - LONG + 6}H${PIVOT[0] + 13}V${PIVOT[1] + 8}Z"/><circle cx="${PIVOT[0]}" cy="${PIVOT[1] - LONG}" r="20"/></g>`;
/** What was behind it: the upright of the window, the top of the box, and its slot. */
const BEHIND = `<path d="M1137 410H1145.500V505H1137Z" fill="#40272f"/><path d="M1145.500 410H1150V505H1145.500Z" fill="#10131b"/>
  <path d="M1096 493H1119Q1133 494 1146 501L1136 509Q1120 501 1096 503Z" fill="#bb8742"/><path d="M1096 493.5H1119Q1133 494.5 1146 501.5" fill="none" stroke="#dca253" stroke-width="3"/><path d="M1119 491.5Q1134 492.5 1147 499.5" fill="none" stroke="${INK}" stroke-width="2.5"/>
  <path d="M1104 502Q1120 498 1137 507L1141 536H1100Z" fill="#7d5729"/><path d="M1102 502.500Q1120 498.500 1136 506" fill="none" stroke="${INK}" stroke-width="3"/><path d="M1102 507Q1118 503 1134 509" fill="none" stroke="#c99549" stroke-width="3"/>
  <path d="M1098 534A22 16 0 0 1 1142 534Z" fill="#101217"/>`;
const lever = (lean) => `<clipPath id="slot"><path d="M1000 380H1220V534H1000Z"/></clipPath><g clip-path="url(#slot)"><g transform="rotate(${lean} ${PIVOT.join(" ")})"><path d="M${PIVOT[0] - 8} ${PIVOT[1] + 2}V${PIVOT[1] - LONG + 8}H${PIVOT[0] + 8}V${PIVOT[1] + 2}Q${PIVOT[0]} ${PIVOT[1] + 9} ${PIVOT[0] - 8} ${PIVOT[1] + 2}Z" fill="#855a2a" stroke="${INK}" stroke-width="2.5"/><path d="M${PIVOT[0] - 5} ${PIVOT[1]}V${PIVOT[1] - LONG + 12}" stroke="#dca557" stroke-width="5"/></g></g>`;
/** The light falls on the knob from the same side however far it leans. */
const knob = (lean) => { const a = lean * Math.PI / 180, x = PIVOT[0] + Math.sin(a) * LONG, y = PIVOT[1] - Math.cos(a) * LONG; return `<circle cx="${x}" cy="${y}" r="15.500" fill="#7d5729" stroke="${INK}" stroke-width="2.5"/><circle cx="${x - 3}" cy="${y - 3}" r="11.500" fill="#c08c46"/><circle cx="${x - 5}" cy="${y - 6.500}" r="4.500" fill="#ecc483"/>`; };

/** The painting and its cut-out, without the lever. */
export async function withoutLever(painting, holes) {
  const cut = await sharp(holes).ensureAlpha().composite([{ input: svg(REST), blend: "dest-out" }]).png().toBuffer();
  return { painting: await sharp(painting).composite([{ input: svg(BEHIND) }]).png().toBuffer(), holes: await sharp(cut).composite([{ input: svg(BEHIND) }]).png().toBuffer() };
}
/** With the lever leaning so many degrees. */
export async function withLever({ painting, holes }, lean) { const input = svg(lever(lean) + knob(lean)); return { painting: await sharp(painting).composite([{ input }]).png().toBuffer(), holes: await sharp(holes).composite([{ input }]).png().toBuffer() }; }

// ── The door of the fuse box ──
/** The leaf in the painting with the box closed, its hinges at the right, and how far the camera is, in widths of the leaf. */
const LEAF = { x0: 407, y0: 62, x1: 1104, y1: 738 }, NEAR = .17; export const SWINGS = [24, 48, 70, 87];
/** The box half open: `open` is the painting of the box open and `closed` that of the box closed. The leaf comes towards the viewer, taller at its free edge, and shows what is behind. */
export async function swung(open, closed, angle) {
  const read = async (image) => (await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true })), a = (await read(open)).data, { data: b, info: { width, height } } = await read(closed), out = Buffer.from(a), turn = angle * Math.PI / 180, c = Math.cos(turn), s = Math.sin(turn), wide = LEAF.x1 - LEAF.x0, middle = (LEAF.y0 + LEAF.y1) / 2, dark = .62 + .38 * c;
  // To the right of the box, the wall without the open door.
  for (let y = 0; y < height; y++) for (let x = 1146; x < width; x++) b.copy(out, (y * width + x) * 3, (y * width + x) * 3, (y * width + x) * 3 + 3);
  for (let y = 0; y < height; y++) for (let x = 0; x <= LEAF.x1; x++) {
    const away = (LEAF.x1 - x) / wide, u = away / (c + away * NEAR * s); if (u < 0 || u > 1) continue; const grown = 1 / (1 - NEAR * u * s), sy = Math.round(middle + (y - middle) / grown), sx = Math.round(LEAF.x1 - u * wide); if (sy < LEAF.y0 || sy > LEAF.y1) continue;
    const i = (y * width + x) * 3, j = (sy * width + sx) * 3, rim = u > 1 - .012 / Math.max(.12, c); for (let k = 0; k < 3; k++) out[i + k] = rim ? [16, 28, 33][k] : Math.round(b[j + k] * dark);
  }
  return sharp(out, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

// ── The clips ──
/** The middle of each clip, that of the fuse, and how much of it they take. */
const CLIPS = [656, 871], MIDDLE = 403, REACH = 47, HALF = 21;
/** The painted ones, two hooks seen from the front, would hold something that came towards whoever looks. These are two bands with a lip above and another one below. */
export async function withClips(painting) {
  const { data } = await sharp(painting).extract({ left: 755, top: 395, width: 12, height: 12 }).removeAlpha().raw().toBuffer({ resolveWithObject: true }), face = `rgb(${data[0]},${data[1]},${data[2]})`;
  const clip = (x, side) => `<path d="M${x - HALF + 4} ${MIDDLE - REACH + 6}H${x + HALF + 6}V${MIDDLE + REACH + 9}H${x - HALF + 4}Z" fill="#8b8471"/>
    <path d="M${x} ${MIDDLE - 14}H${x + side * 34}V${MIDDLE + 14}H${x}Z" fill="#8f6830" stroke="${INK}" stroke-width="4"/>
    <path d="M${x - HALF} ${MIDDLE - REACH}H${x + HALF}V${MIDDLE + REACH}H${x - HALF}Z" fill="#5c4021" stroke="${INK}" stroke-width="5"/><path d="M${x - HALF + 3} ${MIDDLE - 12}H${x + HALF - 3}V${MIDDLE + 16}H${x - HALF + 3}Z" fill="#7d5a2e"/>
    <path d="M${x - HALF} ${MIDDLE - REACH}H${x + HALF}V${MIDDLE - REACH + 20}H${x - HALF}Z" fill="#cf9f52" stroke="${INK}" stroke-width="5"/><path d="M${x - HALF + 4} ${MIDDLE - REACH + 6}H${x + HALF - 4}" stroke="#eccb8c" stroke-width="6"/>
    <path d="M${x - HALF} ${MIDDLE + REACH - 22}H${x + HALF}V${MIDDLE + REACH}H${x - HALF}Z" fill="#a97c40" stroke="${INK}" stroke-width="5"/><path d="M${x - HALF + 4} ${MIDDLE + REACH - 16}H${x + HALF - 4}" stroke="#d9b066" stroke-width="5"/>`;
  return sharp(painting).composite([{ input: svg(`<path d="M632 346H712V486H648Q636 470 632 440Z" fill="${face}"/><path d="M816 346H896V440Q892 470 880 486H816Z" fill="${face}"/>${clip(CLIPS[0], -1)}${clip(CLIPS[1], 1)}`) }]).png().toBuffer();
}
/** The lips, in pixels of the game: what goes over the fuse. */
export const LIPS = CLIPS.flatMap((x) => [[x - HALF - 3, MIDDLE - REACH - 3, HALF * 2 + 6, 26], [x - HALF - 3, MIDDLE + REACH - 25, HALF * 2 + 6, 28]]).map((r) => r.map((v) => v / 5)).map(([x, y, w, h]) => [Math.round(x), Math.round(y), Math.round(x + w), Math.round(y + h)]);
