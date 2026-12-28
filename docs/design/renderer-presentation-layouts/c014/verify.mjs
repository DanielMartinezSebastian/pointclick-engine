// Verificación de entrega: datos, PNG/WebP, píxeles conservados y modelo de encaje.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { geometry, occupancy } from './review-math.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(here);
const catalog = JSON.parse(await fs.readFile(path.join(root, 'layouts.json'), 'utf8'));
const results = JSON.parse(await fs.readFile(path.join(here, 'measurements.json'), 'utf8'));
const variants = results.variants;
assert.equal(variants.length, 15);
assert.equal(variants.filter(v => v.kind === 'aperture').length, 6);
const checks = { variants: 0, layouts: 0, unchangedSidePixels: 0, paths: 0 };

for (const v of variants) {
  assert.ok(v.baseId && v.referenceSize && v.screenRect && v.aperture);
  assert.ok(v.bytes < 150000, v.id + ': presupuesto');
  assert.equal((await fs.stat(path.join(root, v.image))).size, v.bytes);
  const image = await sharp(path.join(root, v.image)).metadata();
  assert.deepEqual([image.width, image.height], v.referenceSize);
  const r = v.screenRect;
  assert.ok(Math.abs((r.width / r.height) - v.aperture) < 1e-10);
  assert.ok(r.x >= 60 && r.y >= 55 && image.width - r.x - r.width >= 60 && image.height - r.y - r.height >= 55);
  assert.ok(Math.abs(r.x + r.width / 2 - image.width / 2) <= 20);
  if (v.kind === 'aperture') {
    assert.ok(occupancy(v.aperture, 320 / (202 * 1.2)) >= .97);
    assert.ok(occupancy(v.aperture, 320 / (192 * 1.2)) >= .97);
    // Los laterales de la versión PNG deben ser exactamente los del original.
    const p = v.provenance, source = path.join(root, p.sourceImage), output = path.join(root, v.png);
    const [sw, sh] = (await sharp(source).metadata() && catalog.variants.find(x => x.id === v.baseId).referenceSize);
    const areas = [
      [{ left: 0, top: 0, width: p.sourceRect.x, height: sh }, { left: 0, top: 0, width: p.sourceRect.x, height: sh }],
      [{ left: p.sourceRect.x + p.sourceRect.width, top: 0, width: sw - p.sourceRect.x - p.sourceRect.width, height: sh },
       { left: p.sourceRect.x + p.targetWidth, top: 0, width: sw - p.sourceRect.x - p.sourceRect.width, height: sh }],
    ];
    for (const [a, b] of areas) {
      const sourcePixels = await sharp(source).extract(a).removeAlpha().raw().toBuffer();
      const finalPixels = await sharp(output).extract(b).removeAlpha().raw().toBuffer();
      assert.ok(sourcePixels.equals(finalPixels), v.id + ': lateral alterado');
      checks.unchangedSidePixels += a.width * a.height;
    }
  }
  for (const ratio of [4 / 3, 16 / 10, 16 / 9, 21 / 9, 3440 / 1440, 32 / 9]) {
    for (const chrome of [0, 100, 160]) for (const room of [0, .5, 1]) {
      const w = 900 * ratio, h = 900 - chrome, g = geometry(v, w, h, room);
      assert.ok(g.screenX >= -1e-7 && g.screenY >= -1e-7);
      assert.ok(g.screenX + g.screenW <= w + 1e-7 && g.screenY + g.screenH <= h + 1e-7);
      assert.ok(g.sideGap >= -1e-7 && g.sideGap <= 1 + 1e-7);
      checks.layouts++;
    }
  }
  checks.variants++;
}
const modular = variants.find(v => v.kind === 'modular');
assert.ok(modular.resourcesBytes < 150000);
assert.equal(Object.keys(modular.parts).length, 8);
for (const item of [...Object.values(modular.parts), modular.background]) {
  assert.equal((await fs.stat(path.join(root, item.image))).size, item.bytes);
}
const html = await fs.readFile(path.join(here, 'review.html'), 'utf8');
for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (/^(https?:|#)/.test(match[1])) continue;
  await fs.access(path.resolve(here, match[1])); checks.paths++;
}
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
const parsed = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: script, encoding: 'utf8' });
assert.equal(parsed.status, 0, parsed.stderr);
const rows = [];
for (const id of ['bass-foundry-real', 'queen-temple-pixel']) {
  const base = catalog.variants.find(v => v.id === id), wide = variants.find(v => v.baseId === id && v.kind === 'wide');
  for (const ratio of [21 / 9, 3440 / 1440, 32 / 9]) for (const chrome of [0, 100]) {
    rows.push({ baseId: id, viewport: ratio, chrome, baseGap: geometry(base, 900 * ratio, 900 - chrome).sideGap,
      wideGap: geometry(wide, 900 * ratio, 900 - chrome).sideGap });
  }
}
await fs.writeFile(path.join(here, 'validation.json'), JSON.stringify({ status: 'passed', ...checks, modularResources: modular.resourcesBytes, coverage: rows }, null, 2) + '\n');
console.log('PASS ' + JSON.stringify(checks) + '; modular=' + modular.resourcesBytes + ' bytes. No live browser QA.');
