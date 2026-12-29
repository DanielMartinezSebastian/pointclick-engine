// Two pieces of the paintings of "The Last Light" drawn again, in pixels of the painting at 1600 x 900: the telegraph of the lamp, whose handle
// has to move, the door of the fuse box, that has to open, and its clips, that have to hold a fuse lying across them.
import sharp from "sharp";

const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900">${body}</svg>`);
const INK = "#15100e";

// ── The telegraph of the lamp ──
/** The middle of its dial, how large the picture of its handle is, and how far that leans in each of its positions, in degrees. */
const HUB = [1117, 513], HANDLE = 190; export const LEANS = [-58, -29, 0, 29, 58];
/** The box, in the room, where the handle is seen at any moment. */
export const LEVER_BOX = { x0: 1022, y0: 418, x1: 1214, y1: 560 };
/** With its handle, that is painted upright and with its hub in the very middle of its picture, leaning so many degrees. */
export async function withLever({ painting, holes }, handle, lean) {
  const small = await sharp(handle).resize(HANDLE, HANDLE).png().toBuffer(), turned = await sharp(small).rotate(lean, { background: "#0000" }).png().toBuffer(), { width } = await sharp(turned).metadata(), at = { input: turned, left: Math.round(HUB[0] - width / 2), top: Math.round(HUB[1] - width / 2) };
  return { painting: await sharp(painting).composite([at]).png().toBuffer(), holes: await sharp(holes).composite([at]).png().toBuffer() };
}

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
