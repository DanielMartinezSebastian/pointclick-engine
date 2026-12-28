// C-014: medir PNG de imagegen, entregar WebP y probar el marco en piezas pedido en la ficha.
// No altera los originales ni escribe fuera de esta entrega y layouts.json.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const bases = ['bass-foundry-real', 'bass-workshop-pixel', 'bass-skyline-pixel', 'queen-expedition-real', 'queen-temple-pixel', 'queen-cockpit-real'];
const games = { queen: 320 / (202 * 1.2), bass: 320 / (192 * 1.2) };
const fill = (ratio, own) => Math.min(ratio / own, own / ratio);
const json = (file, value) => fs.writeFile(file, JSON.stringify(value, null, 2) + '\n');

async function encode(input, output, budget = 150000) {
  for (const quality of [90, 84, 78, 72, 66, 60, 54, 48, 42, 36, 30, 24, 18, 12]) {
    const data = await sharp(input).webp({ quality, effort: 6, smartSubsample: true }).toBuffer();
    if (data.length < budget) {
      await fs.writeFile(output, data);
      return { bytes: data.length, quality, effort: 6, resized: false };
    }
  }
  throw new Error('No cumple el presupuesto: ' + output);
}

async function measure(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const dark = (x, y) => {
    const i = (y * info.width + x) * 3;
    return Math.max(data[i], data[i + 1], data[i + 2]) < 20;
  };
  const cx = info.width >> 1, cy = info.height >> 1;
  if (!dark(cx, cy)) throw new Error('El centro no es negro: ' + file);
  let l = cx, r = cx, t = cy, b = cy;
  while (l > 0 && dark(l - 1, cy)) l--;
  while (r < info.width - 1 && dark(r + 1, cy)) r++;
  while (t > 0 && dark(cx, t - 1)) t--;
  while (b < info.height - 1 && dark(cx, b + 1)) b++;
  // Dos píxeles de seguridad, sin inventar una abertura a partir del prompt.
  const rect = { x: l + 2, y: t + 2, width: r - l - 3, height: b - t - 3 };
  const aperture = rect.width / rect.height;
  let checked = 0, darkCount = 0;
  for (let y = rect.y + 4; y < rect.y + rect.height - 4; y += 4) {
    for (let x = rect.x + 4; x < rect.x + rect.width - 4; x += 4) {
      checked++; if (dark(x, y)) darkCount++;
    }
  }
  const occupancy = Object.fromEntries(Object.entries(games).map(([k, own]) => [k, fill(aperture, own)]));
  const centerOffset = Math.abs(rect.x + rect.width / 2 - info.width / 2);
  const margins = { left: rect.x, right: info.width - rect.x - rect.width, top: rect.y, bottom: info.height - rect.y - rect.height };
  return { referenceSize: [info.width, info.height], screenRect: rect, aperture, occupancy, centerOffset, margins,
    blackSampleFraction: darkCount / checked,
    commonFit: Math.min(...Object.values(occupancy)) >= .97,
    geometryValid: centerOffset <= 20 && margins.left >= 60 && margins.right >= 60 && margins.top >= 55 && margins.bottom >= 55 && darkCount / checked >= .995 };
}

await fs.mkdir(path.join(here, 'delivery'), { recursive: true });
await fs.mkdir(path.join(here, 'modular'), { recursive: true });
const catalog = JSON.parse(await fs.readFile(path.join(root, 'layouts.json'), 'utf8'));
const original = catalog.variants.filter(v => !v.id.includes('-c014-'));
const variants = [], attempts = [];

for (const baseId of bases) {
  const base = original.find(v => v.id === baseId);
  const candidates = [];
  for (const name of (await fs.readdir(path.join(here, 'raw'))).filter(n => n.startsWith(baseId + '-a136-') && n.endsWith('.png'))) {
    const measured = await measure(path.join(here, 'raw', name));
    const entry = { baseId, file: 'raw/' + name, ...measured };
    candidates.push(entry); attempts.push(entry);
  }
  candidates.sort((a, b) => Math.abs(a.aperture - 1.36) - Math.abs(b.aperture - 1.36));
  if (!candidates.length) throw new Error('Falta variante de ' + baseId);
  const best = candidates[0], id = baseId + '-c014-a136';
  const encoded = await encode(path.join(here, best.file), path.join(here, 'delivery', id + '.webp'));
  variants.push({ ...base, id, baseId, name: base.name + ' · abertura ajustada', image: 'c014/delivery/' + id + '.webp', png: 'c014/' + best.file,
    kind: 'ai-study', requestedAperture: 1.36, ...best, file: undefined, ...encoded,
    integration: best.commonFit && best.geometryValid ? 'candidate for Claude review' : 'study only; does not satisfy all C-014 geometry targets' });

  // La vía de piezas solicitada permite un control exacto. Los laterales completos
  // se conservan; solo se escala horizontalmente el tramo central superior/inferior.
  // No se retoca ni se deforma la imagen del juego: el centro de la pieza es negro.
  const sourceFile = path.join(root, base.image);
  const sourceMeasure = await measure(sourceFile), sourceRect = sourceMeasure.screenRect;
  const [sw, sh] = sourceMeasure.referenceSize, targetWidth = Math.round(sourceRect.height * 1.36);
  const outputWidth = sw - sourceRect.width + targetWidth;
  const tiles = [];
  const add = async (left, top, width, height, outLeft, outTop, resizeWidth = width) => {
    const input = await sharp(sourceFile).extract({ left, top, width, height })
      .resize(resizeWidth, height, { fit: 'fill', kernel: base.sampling === 'nearest' ? 'nearest' : 'lanczos3' }).toBuffer();
    tiles.push({ input, left: outLeft, top: outTop });
  };
  await add(0, 0, sourceRect.x, sh, 0, 0);
  await add(sourceRect.x + sourceRect.width, 0, sw - sourceRect.x - sourceRect.width, sh, sourceRect.x + targetWidth, 0);
  await add(sourceRect.x, 0, sourceRect.width, sourceRect.y, sourceRect.x, 0, targetWidth);
  await add(sourceRect.x, sourceRect.y + sourceRect.height, sourceRect.width, sh - sourceRect.y - sourceRect.height, sourceRect.x, sourceRect.y + sourceRect.height, targetWidth);
  const precise = await sharp({ create: { width: outputWidth, height: sh, channels: 3, background: '#000000' } }).composite(tiles).png().toBuffer();
  const precisePng = 'raw/' + baseId + '-fit136-pieces.png', preciseId = baseId + '-c014-fit136';
  await fs.writeFile(path.join(here, precisePng), precise);
  const preciseMeasure = await measure(precise);
  const preciseEncoded = await encode(precise, path.join(here, 'delivery', preciseId + '.webp'));
  if (!preciseMeasure.commonFit || !preciseMeasure.geometryValid) throw new Error('Falla el ajuste en piezas: ' + baseId);
  variants.push({ ...base, id: preciseId, baseId, name: base.name + ' · ajuste 1,36', kind: 'aperture', image: 'c014/delivery/' + preciseId + '.webp',
    png: 'c014/' + precisePng, ...preciseMeasure, ...preciseEncoded, requestedAperture: 1.36,
    provenance: { method: 'explicit frame-in-pieces alternative', sourceImage: base.image, sourceRect, targetWidth,
      unchanged: 'full left and right strips', resampled: 'top and bottom center strips only', kernel: base.sampling === 'nearest' ? 'nearest' : 'lanczos3' },
    integration: 'geometry verified; Claude must review center-detail compression and seams' });
}

for (const baseId of ['bass-foundry-real', 'queen-temple-pixel']) {
  const base = original.find(v => v.id === baseId), id = baseId + '-c014-wide';
  const png = 'raw/' + baseId + '-wide-v1.png';
  const measured = await measure(path.join(here, png));
  const encoded = await encode(path.join(here, png), path.join(here, 'delivery', id + '.webp'));
  const oldAperture = base.screenRect.width / base.screenRect.height;
  variants.push({ ...base, id, baseId, name: base.name + ' · ambiente 21:9', image: 'c014/delivery/' + id + '.webp', png: 'c014/' + png,
    kind: 'wide', ...measured, ...encoded, apertureDrift: measured.aperture / oldAperture - 1,
    sceneRatio: measured.referenceSize[0] / measured.referenceSize[1], integration: 'wide environment study; verify ambient framing' });
}

// Alternativa explícita de la ficha: dividir el marco original en ocho piezas sin redibujarlo.
// Solo se recortan estos recursos derivados. Sus originales siguen intactos.
const source = path.join(root, 'queen-temple-pixel.png');
const hole = { x: 369, y: 132, width: 932, height: 662 }, side = 160, cap = 110;
const coords = {
  tl: [hole.x - side, hole.y - cap, side, cap], t: [hole.x, hole.y - cap, hole.width, cap], tr: [hole.x + hole.width, hole.y - cap, side, cap],
  l: [hole.x - side, hole.y, side, hole.height], r: [hole.x + hole.width, hole.y, side, hole.height],
  bl: [hole.x - side, hole.y + hole.height, side, cap], b: [hole.x, hole.y + hole.height, hole.width, cap], br: [hole.x + hole.width, hole.y + hole.height, side, cap],
};
const pieces = {};
for (const [key, [left, top, width, height]] of Object.entries(coords)) {
  const input = await sharp(source).extract({ left, top, width, height }).png().toBuffer();
  const encoded = await encode(input, path.join(here, 'modular', key + '.webp'), 10000);
  pieces[key] = { image: 'c014/modular/' + key + '.webp', sourceRect: [left, top, width, height], ...encoded };
}
const background = await encode(path.join(here, 'raw', 'modular-background.png'), path.join(here, 'modular', 'background.webp'), 60000);
const rect = { x: 386, y: 132, width: 900, height: 662 }, layer = [];
for (const [key, piece] of Object.entries(pieces)) {
  const col = key.includes('l') || key === 'l' ? 'l' : key.includes('r') || key === 'r' ? 'r' : 'm';
  const row = key.startsWith('t') ? 't' : key.startsWith('b') ? 'b' : 'm';
  const width = col === 'm' ? rect.width : side, height = row === 'm' ? rect.height : cap;
  const left = col === 'l' ? rect.x - side : col === 'r' ? rect.x + rect.width : rect.x;
  const top = row === 't' ? rect.y - cap : row === 'b' ? rect.y + rect.height : rect.y;
  const input = await sharp(path.join(root, piece.image)).resize(width, height, { fit: 'fill', kernel: 'nearest' }).toBuffer();
  layer.push({ input, left, top });
}
const black = await sharp({ create: { width: rect.width, height: rect.height, channels: 3, background: '#000000' } }).png().toBuffer();
layer.push({ input: black, left: rect.x, top: rect.y });
const flat = await sharp(path.join(here, 'raw', 'modular-background.png')).composite(layer).png().toBuffer();
await fs.writeFile(path.join(here, 'raw', 'queen-temple-modular-default.png'), flat);
const flatEncoded = await encode(flat, path.join(here, 'delivery', 'queen-temple-pixel-c014-modular.webp'));
const modular = { ...original.find(v => v.id === 'queen-temple-pixel'), id: 'queen-temple-pixel-c014-modular', baseId: 'queen-temple-pixel',
  name: 'Queen · Templo modular', kind: 'modular', image: 'c014/delivery/queen-temple-pixel-c014-modular.webp', png: 'c014/raw/queen-temple-modular-default.png',
  composition: 'eight pieces plus independent background', referenceSize: [1672, 941], screenRect: rect, aperture: rect.width / rect.height,
  ...flatEncoded, parts: pieces, background: { image: 'c014/modular/background.webp', ...background },
  resourcesBytes: Object.values(pieces).reduce((sum, p) => sum + p.bytes, background.bytes),
  integration: 'modular prototype; inspect seams and repeated decoration before integration' };
variants.push(modular);

for (const v of original) {
  v.referenceSize ??= catalog.referenceSize;
  v.aperture ??= v.screenRect.width / v.screenRect.height;
  v.integration = 'existing monitor catalog';
}
catalog.status = 'ten existing layouts plus C-014 measured design studies; no runtime changes';
catalog.variants = [...original, ...variants];
await json(path.join(root, 'layouts.json'), catalog);
await json(path.join(here, 'measurements.json'), { target: 1.36, source: 'measured generated PNG; threshold max RGB <20; 2 px inset', attempts, variants });
console.log(JSON.stringify({ variants: variants.length, commonFit: variants.filter(v => v.kind === 'aperture' && v.commonFit && v.geometryValid).length,
  delivery: variants.map(v => ({ id: v.id, aperture: v.aperture, quality: v.quality, bytes: v.bytes })), modularResources: modular.resourcesBytes }, null, 2));
