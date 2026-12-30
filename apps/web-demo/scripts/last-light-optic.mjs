// The lamp of the lighthouse, that nobody had modelled as it is needed: an optic that turns, with a great bull's-eye of prisms before the burner and its back in a brass housing, and the
// brass cage that stands still around it. As OBJ, for the lab. The bars of the cage are where the light of the game believes they are (`BARS`).

/** How many bars the cage has, and the angle of the first one: 0 to the right, a quarter of a turn towards whoever looks. */
export const BARS = 14, FIRST_BAR = Math.PI / 14;
/** In the units of the model: the optic is some 2 across, and the cage 2.9. */
const CAGE = { radius: 1.45, low: -1.75, high: 1.5, bar: .06, rings: [-1.75, 1.5] };

const MATERIALS = { brass: [.72, .48, .19], dark: [.36, .24, .12], glass: [.5, .78, .78], pale: [.74, .93, .9], burner: [1, .93, .72], iron: [.2, .15, .17] };

/** Collects the pieces; each one is a grid of points that joins itself or not. */
function model() {
  const points = [], faces = [];
  const grid = (material, rows, closed) => {
    const at = points.length, w = rows[0].length; for (const row of rows) points.push(...row); faces.push(`usemtl ${material}`);
    for (let r = 0; r + 1 < rows.length; r++) for (let c = 0; c + (closed ? 0 : 1) < w; c++) { const d = (c + 1) % w; faces.push(`f ${at + r * w + c + 1} ${at + r * w + d + 1} ${at + (r + 1) * w + d + 1} ${at + (r + 1) * w + c + 1}`); }
  };
  /** Turned on a lathe around the upright axis: `profile` is a list of [radius, height]. */
  const lathe = (material, profile, n = 40) => grid(material, profile.map(([r, y]) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, y, Math.sin((i / n) * Math.PI * 2) * r])), true);
  /** The same around the axis that looks at the viewer (z), at a height of 0. */
  const facing = (material, profile, n = 40) => grid(material, profile.map(([r, z]) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r, z])), true);
  const post = (material, x, z, r, low, high) => grid(material, [low, high].map((y) => Array.from({ length: 8 }, (_, i) => [x + Math.cos((i / 8) * Math.PI * 2) * r, y, z + Math.sin((i / 8) * Math.PI * 2) * r])), true);
  // The lab fits each model to its canvas: with the same box around all of them, they stay the same size. Two corners that are not seen.
  for (const corner of [[-1.62, -1.86, -1.62], [1.62, 2.58, 1.62]]) { points.push(corner, corner, corner); faces.push(`f ${points.length - 2} ${points.length - 1} ${points.length}`); }
  const files = (name) => [
    { name: `${name}.obj`, mimeType: "text/plain", buffer: Buffer.from(`mtllib ${name}.mtl\n${points.map((p) => `v ${p.map((v) => v.toFixed(4)).join(" ")}`).join("\n")}\n${faces.join("\n")}\n`) },
    { name: `${name}.mtl`, mimeType: "text/plain", buffer: Buffer.from(Object.entries(MATERIALS).map(([id, c]) => `newmtl ${id}\nKd ${c.join(" ")}\n`).join("")) },
  ];
  return { grid, lathe, facing, post, files };
}

/** What turns. It looks at the viewer. */
export function optic() {
  const { lathe, facing, post, files } = model();
  // The bull's-eye: a bulging glass in the middle and rings of prisms around it, each one with its own step.
  facing("burner", [[0, .74], [.2, .71], [.3, .62]]);
  for (let k = 0; k < 5; k++) { const r = .3 + k * .14; facing(k % 2 ? "glass" : "pale", [[r, .62 - k * .035], [r + .1, .68 - k * .045], [r + .14, .56 - k * .035]]); }
  facing("brass", [[1, .3], [1.1, .42], [1.16, .34], [1.16, .16]]);
  // Its back: a brass bowl, and the band that holds it.
  facing("dark", [[1.16, .16], [1.08, -.25], [.8, -.62], [.42, -.82], [0, -.88]]); facing("brass", [[.32, -.84], [.34, -.95], [.18, -.98], [0, -.98]]);
  // The fork it hangs from, and the plate it turns on.
  for (const x of [-1.2, 1.2]) post("brass", x, 0, .09, -1.5, .12);
  lathe("brass", [[0, -1.42], [1.25, -1.42], [1.32, -1.5], [1.32, -1.62], [1.1, -1.68]]); lathe("dark", [[.5, -1.42], [.42, -1.2], [.3, -1.1], [0, -1.1]]);
  return files("optic");
}

/** What stands still: `side` 1 is the half that is before the optic, and -1 the one behind it. */
export function cage(side) {
  const { grid, lathe, post, files } = model(), { radius, low, high, bar, rings } = CAGE;
  for (let i = 0; i < BARS; i++) { const a = FIRST_BAR + (i / BARS) * Math.PI * 2, z = Math.sin(a); if (Math.sign(z) === side) post("brass", Math.cos(a) * radius, z * radius, bar, low, high); }
  // Half a ring, flat like a strap.
  for (const y of rings) { const n = 24, ring = (r, h) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * side; return [Math.cos(a) * r, y + h, Math.sin(a) * r]; }), t = .09; grid("brass", [ring(radius - .04, -t), ring(radius + .07, -t), ring(radius + .07, t), ring(radius - .04, t), ring(radius - .04, -t)], false); }
  // The roof goes with the half in front: it covers the other one.
  if (side > 0) lathe("brass", [[radius + .1, high], [radius + .16, high + .1], [1, high + .42], [.45, high + .66], [.2, high + .74], [.2, high + .98], [.08, high + 1.06], [0, high + 1.06]]);
  return files(side > 0 ? "cage-front" : "cage-back");
}
