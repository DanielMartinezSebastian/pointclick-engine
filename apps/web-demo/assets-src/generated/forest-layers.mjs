// Bosque nocturno con castillo (Fase 24, tarea 02): del arte aprobado (F-047..F-058) a lo que carga la escena.
//
// Cada capa de raw/ (sobre magenta, ~1672x941) sale recortada, sin flequillo violeta y a un lienzo de 2560x1440
// (margen de parallax: la composicion importante queda en el 75 % central). Ademas:
// - <id>-dark.png: la version "noche" (grade de forest-lib.mjs); lo que brilla por si mismo se conserva.
// - <id>-emissive.png: ventanas del castillo, luna y cristal de farolas/faroles (mismo lienzo).
// - <id>-depth.png: mapa de profundidad de los suelos lejano y medio (negro abajo, blanco arriba).
// - forest-void.png: el fondo liso de la escena (los planos de depth < 0 se pintan sobre el fondo).
// - props/<id>.png (+ -dark, -emissive): la hoja de objetos troceada, a la escala de 1080p.
// - forest-layers.json: cajas, rects y SHA-256 de cada salida; --check recalcula sin escribir y detecta deriva.
// Salida: public/assets/demos/night-forest/. Hoja de contacto en apps/web-demo/output/ (no en public/).
// Uso (desde apps/web-demo): node assets-src/generated/forest-layers.mjs [--check]
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { components, despill, glows, grade, groundDepth, keyAlpha, mainCutY, moonGlow, ramp } from "./forest-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(HERE, "raw");
const OUT = path.resolve(HERE, "../../public/assets/demos/night-forest");
const CONTACT = path.resolve(HERE, "../../output/forest-contact.png");
const JSON_PATH = path.join(HERE, "forest-layers.json");
const CHECK = process.argv.includes("--check");
const CW = 2560, CH = 1440;
const PROP_SCALE = 1080 / 941;

/** Capa -> variante aprobada y lo que lleva. `ground`: mapa de profundidad; `emissive`: de donde sale el brillo. */
const LAYERS = [
  { id: "sky", src: "forest-sky/v3.png", keyed: false, dark: false, emissive: "moon" },
  { id: "castle", src: "forest-castle/v2.png", emissive: "glow" },
  { id: "far-trees", src: "forest-far-trees/v5.png" },
  { id: "mid-a", src: "forest-mid-a/v2.png" },
  { id: "mid-b", src: "forest-mid-b/v1.png" },
  { id: "ground-far", src: "forest-ground-far/v2.png", ground: true },
  { id: "ground-mid", src: "forest-ground-mid/v1.png", ground: true },
  { id: "main", src: "forest-main/v4.png" },
  { id: "trunks-near", src: "forest-trunks-near/v1.png" },
  { id: "foreground", src: "forest-foreground/v1.png", dark: false },
  { id: "foreground-close", src: "forest-foreground-close/v4.png", dark: false },
];

const report = { layers: {}, props: {}, files: {} };
let drift = 0;
const hash = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const previous = fs.existsSync(JSON_PATH) ? JSON.parse(fs.readFileSync(JSON_PATH, "utf8")) : {};

async function emit(name, pipeline) {
  const buf = await pipeline.png({ compressionLevel: 9 }).toBuffer();
  const h = hash(buf);
  report.files[name] = h;
  if (CHECK) {
    if (previous.files?.[name] !== h) { drift++; console.log(`DERIVA ${name}`); }
    return;
  }
  const file = path.join(OUT, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
}

async function readRaw(rel) {
  const { data, info } = await sharp(path.join(RAW, rel)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

/** RGBA recortado (floats 0..1): alfa por magenta, flequillo fuera y las reglas de cada capa. */
function cutout(img, spec) {
  const { data, w, h } = img;
  const rgba = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    let r = data[i * 3] / 255, g = data[i * 3 + 1] / 255, b = data[i * 3 + 2] / 255;
    let a = spec.keyed === false ? 1 : keyAlpha(r, g, b);
    if (a > 0 && spec.keyed !== false) [r, g, b] = despill(r, g, b);
    if (spec.cutMain) {
      const x = (i % w) / w, y = Math.floor(i / w) / h;
      a *= ramp(y, mainCutY(x) - 0.002, mainCutY(x) + 0.002);
    }
    rgba.set([r, g, b, a], i * 4);
  }
  if (spec.edgeOnly) {
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) mask[i] = rgba[i * 4 + 3] > 0.5 ? 1 : 0;
    const { label, list } = components(mask, w, h);
    const keep = new Set(list.filter((c) => c.count > 3000 && (c.x0 === 0 || c.y0 === 0 || c.x1 === w || c.y1 === h)).map((c) => c.id));
    for (let i = 0; i < w * h; i++) if (!keep.has(label[i])) rgba[i * 4 + 3] = 0;
  }
  return rgba;
}

/** Version "noche" de un RGBA; `glow` (0..1 por pixel) conserva el color propio de lo que brilla. */
function darken(rgba, w, h, glow) {
  const out = new Float32Array(rgba);
  for (let i = 0; i < w * h; i++) {
    // Transparente = negro: el "lift" de la version oscura no debe dejar color donde no hay nada.
    if (rgba[i * 4 + 3] === 0) { out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = 0; continue; }
    const [r, g, b] = grade(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
    const m = glow ? glow[i] : 0;
    out[i * 4] = r + (rgba[i * 4] - r) * m;
    out[i * 4 + 1] = g + (rgba[i * 4 + 1] - g) * m;
    out[i * 4 + 2] = b + (rgba[i * 4 + 2] - b) * m;
  }
  return out;
}

function glowMask(rgba, w, h, kind) {
  const m = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (rgba[i * 4 + 3] < 0.5) continue;
    const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2];
    m[i] = kind === "moon" ? moonGlow(r, g, b) : glows(r, g, b);
  }
  return m;
}

const toBytes = (f) => Buffer.from(f.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255)));
const sharpRGBA = (f, w, h) => sharp(toBytes(f), { raw: { width: w, height: h, channels: 4 } });
const toCanvas = (s) => s.resize(CW, CH, { kernel: "lanczos3", fit: "fill" });

/** Emisiva: el color de la capa donde brilla, negro en el resto, con el alfa de la capa. */
function emissiveRGBA(rgba, mask, w, h) {
  const out = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) out.set([rgba[i * 4] * mask[i], rgba[i * 4 + 1] * mask[i], rgba[i * 4 + 2] * mask[i], rgba[i * 4 + 3]], i * 4);
  return out;
}

const contact = [];
for (const spec of LAYERS) {
  const img = await readRaw(spec.src);
  const { w, h } = img;
  const rgba = cutout(img, spec);
  const mask = spec.emissive ? glowMask(rgba, w, h, spec.emissive) : null;
  await emit(`${spec.id}.png`, toCanvas(sharpRGBA(rgba, w, h)));
  if (spec.dark !== false) await emit(`${spec.id}-dark.png`, toCanvas(sharpRGBA(darken(rgba, w, h, mask), w, h)));
  if (mask) await emit(`${spec.id}-emissive.png`, toCanvas(sharpRGBA(emissiveRGBA(rgba, mask, w, h), w, h)));

  // Caja opaca de la capa y filas del suelo (fracciones de la imagen).
  let top = h, bottom = 0, x0 = w, x1 = 0;
  const rowCover = new Float32Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (rgba[(y * w + x) * 4 + 3] > 0.5) { rowCover[y]++; if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; }
  }
  for (let y = 0; y < h; y++) if (rowCover[y] > w * 0.05) { if (top === h) top = y; bottom = y; }
  report.layers[spec.id] = {
    source: spec.src,
    canvas: [CW, CH],
    rect: [-1 / 6, -1 / 6, 4 / 3, 4 / 3].map((n) => Number(n.toFixed(5))),
    opaque: [x0 / w, top / h, x1 / w, (bottom + 1) / h].map((n) => Number(n.toFixed(4))),
  };
  if (spec.ground) {
    const dw = CW / 2, dh = CH / 2;
    const t = (top / h) * dh, b = ((bottom + 1) / h) * dh;
    const depth = Buffer.alloc(dw * dh);
    for (let y = 0; y < dh; y++) depth.fill(Math.round(255 * groundDepth(y, t, b)), y * dw, (y + 1) * dw);
    await emit(`${spec.id}-depth.png`, sharp(depth, { raw: { width: dw, height: dh, channels: 1 } }).blur(3));
    report.layers[spec.id].groundRows = [Number((top / h).toFixed(4)), Number(((bottom + 1) / h).toFixed(4))];
  }
  if (!CHECK) contact.push({ id: spec.id, buf: await toCanvas(sharpRGBA(rgba, w, h)).resize(480, 270).png().toBuffer() });
}

// Fondo liso de la escena.
await emit("forest-void.png", sharp({ create: { width: 1920, height: 1080, channels: 3, background: "#0a1114" } }));

// Hoja de objetos troceada a la escala de 1080p.
{
  const img = await readRaw("forest-props/v2.png");
  const { w, h } = img;
  const rgba = cutout(img, {});
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = rgba[i * 4 + 3] > 0.5 ? 1 : 0;
  const { label, list } = components(mask, w, h);
  const big = list.filter((c) => c.count > 2500);
  if (big.length !== 6) throw new Error(`se esperaban 6 objetos en la hoja y hay ${big.length}`);
  const byRow = [...big].sort((a, b) => a.y0 + a.y1 - (b.y0 + b.y1));
  const ordered = [...byRow.slice(0, 3).sort((a, b) => a.x0 - b.x0), ...byRow.slice(3).sort((a, b) => a.x0 - b.x0)];
  const NAMES = ["lamp-post", "stake-lantern", "grave", "sword-stones", "hand-lantern", "crate"];
  for (const [n, c] of ordered.entries()) {
    const m = 2;
    const bx0 = Math.max(0, c.x0 - m), by0 = Math.max(0, c.y0 - m), bx1 = Math.min(w, c.x1 + m), by1 = Math.min(h, c.y1 + m);
    const pw = bx1 - bx0, ph = by1 - by0;
    const piece = new Float32Array(pw * ph * 4);
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      const i = (by0 + y) * w + bx0 + x;
      if (label[i] === c.id) piece.set(rgba.subarray(i * 4, i * 4 + 4), (y * pw + x) * 4);
    }
    const pm = glowMask(piece, pw, ph, "glow");
    const size = [Math.round(pw * PROP_SCALE), Math.round(ph * PROP_SCALE)];
    const rs = (s) => s.resize(size[0], size[1], { kernel: "lanczos3" });
    const name = NAMES[n];
    await emit(`props/${name}.png`, rs(sharpRGBA(piece, pw, ph)));
    await emit(`props/${name}-dark.png`, rs(sharpRGBA(darken(piece, pw, ph, pm), pw, ph)));
    if (pm.some((v) => v > 0.5)) await emit(`props/${name}-emissive.png`, rs(sharpRGBA(emissiveRGBA(piece, pm, pw, ph), pw, ph)));
    report.props[name] = { size, foot: Number((c.y1 / h).toFixed(4)), box: [bx0, by0, bx1, by1] };
    if (name === "hand-lantern") {
      // Vista para la mano de David (HeldItemConfig): lienzo cuadrado con el agarre (el anillo) en el centro.
      const HELD = 768, gripY = Math.round(size[1] * 0.1);
      const body = await rs(sharpRGBA(piece, pw, ph)).png().toBuffer();
      await emit("held/hand-lantern.png", sharp({ create: { width: HELD, height: HELD, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
        .composite([{ input: body, left: HELD / 2 - Math.round(size[0] / 2), top: HELD / 2 - gripY }]));
      report.props[name].held = { canvas: HELD, tip: [0, Math.round(size[1] * 0.45)] };
    }
  }
}

if (CHECK) {
  if (drift) { console.log(`${drift} salida(s) con deriva`); process.exit(1); }
  console.log(`bosque: ${Object.keys(report.files).length} salidas sin deriva`);
} else {
  fs.writeFileSync(JSON_PATH, JSON.stringify(report, null, 2) + "\n");
  fs.mkdirSync(path.dirname(CONTACT), { recursive: true });
  const cols = 4, rows = Math.ceil(contact.length / cols);
  await sharp({ create: { width: cols * 484, height: rows * 274, channels: 3, background: "#5a6a7a" } })
    .composite(contact.map((c, i) => ({ input: c.buf, left: (i % cols) * 484 + 2, top: Math.floor(i / cols) * 274 + 2 })))
    .png().toFile(CONTACT);
  console.log(`forest-layers: ${Object.keys(report.files).length} archivos en ${path.relative(process.cwd(), OUT)}; contacto en ${path.relative(process.cwd(), CONTACT)}`);
}
