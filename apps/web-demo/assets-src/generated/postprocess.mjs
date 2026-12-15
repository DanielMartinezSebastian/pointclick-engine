// Postproceso de las imágenes de imagegen (Fase 18). Usa `sharp` de la raíz del monorepo.
//
//   node postprocess.mjs bg <in> <out.jpg|png> [--pixel N]
//       Recorta a 16:9 (centrado) y escala a 1920x1080. --pixel N reduce a 1/N y amplía sin
//       suavizado, para regularizar el tamaño de píxel.
//   node postprocess.mjs items <sheet.png> <outDir> --names a,b,... [--grid 5x2] [--size 64]
//       Corta la hoja por rejilla, recorta la transparencia de cada celda y la centra en un
//       cuadrado de --size px. El alfa se binariza para que los bordes queden nítidos.
//   node postprocess.mjs sprite <outDir> --height H --names a,b,... <frame1> <frame2> ...
//       Recorta cada frame, los escala con el MISMO factor (el primer frame mide H de alto) y los
//       coloca en un lienzo común alineados por los pies y centrados.
//   node postprocess.mjs overlay <editada> <out.png> --rect x,y,w,h [--feather 16]
//       Capa de estado: la zona rect (fracciones 0-1) de la edición, difuminada, sobre
//       transparente a 1920x1080.
//   node postprocess.mjs chroma <in> <out.png> [--color FF00FF] [--tolerance 90] [--rect x,y,w,h]
//       Pasa a transparente el color dado, solo dentro de rect (fracciones 0-1).
//   node postprocess.mjs apply-alpha <con-alfa.png> <in> <out.png>
//       Copia la transparencia de un recorte a otra versión del mismo encuadre.
//   node postprocess.mjs glow <in> <out.jpg> [--threshold 0.55]
//       Máscara emisiva a partir de lo que brilla.
//   node postprocess.mjs contact <out.png> [--bg f]... [--items dir] [--npc f]... [--label t]...
//       Hoja de contacto: cada fondo a 1280x720 con David superpuesto a escala de juego, y una
//       tira con los ítems a 64 px y los NPCs al lado de David.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DAVID = path.resolve(HERE, "../../public/assets/sprites/david/david_idle.png");

// Medido en /adventure a 1280x720 (habitación, punto de aparición): David ocupa ~29 % del alto
// con los pies al ~72 %. Se añaden una posición al fondo y otra en primer plano, aproximadas.
const DAVID_SPOTS = [
  { x: 0.3, feet: 0.6, height: 0.24 },
  { x: 0.5, feet: 0.72, height: 0.29 },
  { x: 0.72, feet: 0.9, height: 0.35 },
];
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

function parseArgs(argv) {
  const positional = [];
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const key = argv[i].slice(2);
      (options[key] ??= []).push(argv[++i]);
    } else positional.push(argv[i]);
  }
  const one = (key, fallback) => options[key]?.[0] ?? fallback;
  const many = (key) => options[key] ?? [];
  return { positional, one, many };
}

/** Recorta los bordes transparentes. */
const trimAlpha = (input) =>
  sharp(input).ensureAlpha().trim({ background: TRANSPARENT, threshold: 1 }).png().toBuffer();

/** Alfa a 0 o 255: tras reducir, evita el halo semitransparente alrededor del pixel art. */
async function binarizeAlpha(buffer) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] >= 128 ? 255 : 0;
  return sharp(data, { raw: info }).png().toBuffer();
}

async function bg(input, output, pixel) {
  let image = await sharp(input).resize(1920, 1080, { fit: "cover" }).toBuffer();
  if (pixel > 1) {
    const small = await sharp(image)
      .resize(Math.round(1920 / pixel), Math.round(1080 / pixel), { kernel: "cubic" })
      .toBuffer();
    image = await sharp(small).resize(1920, 1080, { kernel: "nearest" }).toBuffer();
  }
  const pipeline = sharp(image);
  await (output.endsWith(".png") ? pipeline.png() : pipeline.jpeg({ quality: 88 })).toFile(output);
}

async function items(sheet, outDir, names, grid, size) {
  const [cols, rows] = grid.split("x").map(Number);
  const { width, height } = await sharp(sheet).metadata();
  const cellW = Math.floor(width / cols);
  const cellH = Math.floor(height / rows);
  if (names.length !== cols * rows) throw new Error(`--names tiene ${names.length}, la rejilla ${cols * rows}`);
  fs.mkdirSync(outDir, { recursive: true });
  for (let i = 0; i < names.length; i++) {
    const cell = await sharp(sheet)
      .extract({ left: (i % cols) * cellW, top: Math.floor(i / cols) * cellH, width: cellW, height: cellH })
      .png()
      .toBuffer();
    const inner = size - 4; // 2 px de margen
    const fitted = await sharp(await trimAlpha(cell))
      .resize(inner, inner, { fit: "contain", background: TRANSPARENT, kernel: "lanczos3" })
      .extend({ top: 2, bottom: 2, left: 2, right: 2, background: TRANSPARENT })
      .png()
      .toBuffer();
    await fs.promises.writeFile(path.join(outDir, `${names[i]}.png`), await binarizeAlpha(fitted));
  }
}

async function sprite(outDir, names, targetHeight, frames) {
  if (names.length !== frames.length) throw new Error("--names y los frames no coinciden");
  const trimmed = await Promise.all(frames.map(trimAlpha));
  const metas = await Promise.all(trimmed.map((b) => sharp(b).metadata()));
  const scale = targetHeight / metas[0].height;
  const scaled = await Promise.all(
    trimmed.map((b, i) =>
      sharp(b).resize(Math.max(1, Math.round(metas[i].width * scale)), null, { kernel: "lanczos3" }).png().toBuffer(),
    ),
  );
  const sized = await Promise.all(scaled.map((b) => sharp(b).metadata()));
  const canvasW = Math.max(...sized.map((m) => m.width)) + 2;
  const canvasH = Math.max(...sized.map((m) => m.height));
  fs.mkdirSync(outDir, { recursive: true });
  for (let i = 0; i < scaled.length; i++) {
    const frame = await sharp({ create: { width: canvasW, height: canvasH, channels: 4, background: TRANSPARENT } })
      .composite([
        {
          input: scaled[i],
          left: Math.floor((canvasW - sized[i].width) / 2),
          top: canvasH - sized[i].height, // pies abajo
        },
      ])
      .png()
      .toBuffer();
    await fs.promises.writeFile(path.join(outDir, `${names[i]}.png`), await binarizeAlpha(frame));
  }
  console.log(`lienzo ${canvasW}x${canvasH}, escala ${scale.toFixed(3)}`);
}

/**
 * Capa de estado (`overlays`, ADR-0011): la zona `rect` (fracciones 0-1 de x, y, ancho, alto)
 * de la imagen editada, con el borde difuminado `feather` px, sobre transparente a 1920x1080.
 * Las ediciones de imagegen no son identicas pixel a pixel fuera de la zona editada, asi que
 * se recorta por rectangulo en vez de por diferencia.
 */
async function overlay(edited, output, rect, feather) {
  const W = 1920;
  const H = 1080;
  const [fx, fy, fw, fh] = rect;
  const image = await sharp(edited).resize(W, H, { fit: "cover" }).ensureAlpha().png().toBuffer();
  const mask = Buffer.from(
    `<svg width="${W}" height="${H}"><defs><filter id="f"><feGaussianBlur stdDeviation="${feather / 2}"/></filter></defs>` +
      `<rect x="${fx * W}" y="${fy * H}" width="${fw * W}" height="${fh * H}" fill="#fff" filter="url(#f)"/></svg>`,
  );
  await sharp(image).composite([{ input: mask, blend: "dest-in" }]).png().toFile(output);
}

/**
 * Recorte por color: los píxeles cercanos a `hex` dentro de `rect` (fracciones 0-1) pasan a
 * transparentes, con un borde suave de un píxel. Fuera de `rect` no se toca nada (así se
 * conserva, p. ej., la roca a cuadros magenta del heap).
 */
async function chroma(input, output, hex, tolerance, rect) {
  const { data, info } = await sharp(input).resize(1920, 1080, { fit: "cover" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [r0, g0, b0] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [fx, fy, fw, fh] = rect;
  const x0 = Math.round(fx * info.width), y0 = Math.round(fy * info.height);
  const x1 = Math.round((fx + fw) * info.width), y1 = Math.round((fy + fh) * info.height);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * info.width + x) * 4;
    const d = Math.hypot(data[i] - r0, data[i + 1] - g0, data[i + 2] - b0);
    if (d < tolerance) data[i + 3] = 0;
    else if (d < tolerance * 1.4) data[i + 3] = Math.round((255 * (d - tolerance)) / (tolerance * 0.4));
  }
  await sharp(data, { raw: info }).png().toFile(output);
}

/** Copia el canal alfa de `alphaSource` (1920x1080) a `input` reescalado al mismo tamaño. */
async function applyAlpha(alphaSource, input, output) {
  const alpha = await sharp(alphaSource).extractChannel("alpha").toBuffer();
  // En dos pasos: en una sola cadena, sharp aplica `removeAlpha` al final y se come el canal unido.
  const base = await sharp(input).resize(1920, 1080, { fit: "cover" }).removeAlpha().png().toBuffer();
  await sharp(base).joinChannel(alpha).png().toFile(output);
}

/** Máscara emisiva a partir del brillo: conserva lo que supera `threshold` (0-1) y oscurece el resto. */
async function glow(input, output, threshold) {
  const { data, info } = await sharp(input).resize(1920, 1080, { fit: "cover" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 3) {
    const l = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    const k = Math.max(0, Math.min(1, (l - threshold) / (1 - threshold) * 2.2));
    data[i] = Math.round(data[i] * k); data[i + 1] = Math.round(data[i + 1] * k); data[i + 2] = Math.round(data[i + 2] * k);
  }
  await sharp(data, { raw: info }).jpeg({ quality: 88 }).toFile(output);
}

async function davidAt(heightPx) {
  return sharp(DAVID).resize(null, Math.round(heightPx), { kernel: "nearest" }).png().toBuffer();
}

async function contact(output, backgrounds, itemsDir, npcs, labels) {
  const W = 1280;
  const H = 720;
  const tiles = [];
  for (const [index, file] of backgrounds.entries()) {
    const base = await sharp(file).resize(W, H, { fit: "cover" }).toBuffer();
    const overlays = [];
    for (const spot of DAVID_SPOTS) {
      const david = await davidAt(spot.height * H);
      const { width, height } = await sharp(david).metadata();
      overlays.push({ input: david, left: Math.round(spot.x * W - width / 2), top: Math.round(spot.feet * H - height) });
    }
    const label = labels[index] ?? path.basename(path.dirname(file)) + "/" + path.basename(file);
    overlays.push({ input: textLabel(label, W), left: 0, top: 0 });
    tiles.push(await sharp(base).composite(overlays).png().toBuffer());
  }

  // Tira inferior: ítems a 64 px y NPCs junto a David, a la altura de David en el spawn.
  const stripH = Math.round(DAVID_SPOTS[1].height * H) + 40;
  const strip = [];
  let x = 20;
  if (itemsDir) {
    for (const file of fs.readdirSync(itemsDir).filter((f) => f.endsWith(".png")).sort()) {
      strip.push({ input: path.join(itemsDir, file), left: x, top: stripH - 84 });
      x += 76;
    }
    x += 40;
  }
  if (npcs.length) {
    const target = DAVID_SPOTS[1].height * H;
    for (const file of [DAVID, ...npcs]) {
      const img = await sharp(file).resize(null, Math.round(target), { kernel: "nearest" }).png().toBuffer();
      const { width, height } = await sharp(img).metadata();
      strip.push({ input: img, left: x, top: stripH - 20 - height });
      x += width + 30;
    }
  }
  if (strip.length) {
    tiles.push(
      await sharp({ create: { width: W, height: stripH, channels: 4, background: { r: 60, g: 64, b: 72, alpha: 1 } } })
        .composite(strip)
        .png()
        .toBuffer(),
    );
  }
  if (!tiles.length) throw new Error("nada que montar: pasa --bg, --items o --npc");

  // Rejilla de 2 columnas.
  const metas = await Promise.all(tiles.map((t) => sharp(t).metadata()));
  const cols = Math.min(2, tiles.length);
  const rowsH = [];
  for (let i = 0; i < tiles.length; i += cols) rowsH.push(Math.max(...metas.slice(i, i + cols).map((m) => m.height)));
  const gap = 8;
  const composite = tiles.map((input, i) => ({
    input,
    left: (i % cols) * (W + gap),
    top: rowsH.slice(0, Math.floor(i / cols)).reduce((a, b) => a + b + gap, 0),
  }));
  await sharp({
    create: {
      width: cols * W + (cols - 1) * gap,
      height: rowsH.reduce((a, b) => a + b, 0) + (rowsH.length - 1) * gap,
      channels: 4,
      background: { r: 20, g: 20, b: 24, alpha: 1 },
    },
  })
    .composite(composite)
    .png()
    .toFile(output);
}

function textLabel(text, width) {
  const safe = text.replace(/[<&>]/g, "");
  return Buffer.from(
    `<svg width="${width}" height="32"><rect width="100%" height="32" fill="rgba(0,0,0,0.6)"/>` +
      `<text x="10" y="22" font-family="monospace" font-size="18" fill="#fff">${safe}</text></svg>`,
  );
}

const [command, ...rest] = process.argv.slice(2);
const { positional, one, many } = parseArgs(rest);
const list = (key) => many(key).flatMap((v) => v.split(","));

switch (command) {
  case "bg":
    await bg(positional[0], positional[1], Number(one("pixel", 1)));
    break;
  case "items":
    await items(positional[0], positional[1], list("names"), one("grid", "5x2"), Number(one("size", 64)));
    break;
  case "sprite":
    await sprite(positional[0], list("names"), Number(one("height", 255)), positional.slice(1));
    break;
  case "overlay":
    await overlay(positional[0], positional[1], one("rect").split(",").map(Number), Number(one("feather", 16)));
    break;
  case "chroma":
    await chroma(positional[0], positional[1], one("color", "FF00FF"), Number(one("tolerance", 90)), one("rect", "0,0,1,1").split(",").map(Number));
    break;
  case "apply-alpha":
    await applyAlpha(positional[0], positional[1], positional[2]);
    break;
  case "glow":
    await glow(positional[0], positional[1], Number(one("threshold", 0.55)));
    break;
  case "contact":
    await contact(positional[0], many("bg"), one("items"), many("npc"), many("label"));
    break;
  default:
    console.error("uso: node postprocess.mjs <bg|items|sprite|contact> ... (ver cabecera)");
    process.exit(1);
}
