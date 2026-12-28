// Actualiza solo el enlace y los rótulos del estudio estático anterior.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const file = path.join(root, 'review.html');
const catalog = JSON.parse(await fs.readFile(path.join(root, 'layouts.json'), 'utf8'));
let html = await fs.readFile(file, 'utf8');
if (!html.includes('href="c014/review.html"')) html = html.replace('</header>', '<p><a href="c014/review.html">C-014 · Comparar aberturas y pantallas anchas</a></p></header>');
for (const group of ['bass', 'queen']) {
  const marker = group === 'bass' ? 'BASS' : 'Queen';
  const buttons = catalog.variants.filter(v => v.group === group && !v.kind).map(v => '<button type="button" data-theme="' + v.id + '" aria-pressed="false">' + v.name.replace(/^[^·]+ · /, '') + '</button>').join('');
  const replacement = '<h3>Temáticos de ' + marker + '</h3><div class="choices" role="group" aria-label="' + group + '">' + buttons + '</div>';
  html = html.replace(new RegExp('<h3>Tem(?:\\?|á)ticos de ' + marker + '</h3><div[\\s\\S]*?</div>'), replacement);
}
html = html.replace('Las cuatro opciones iniciales ya están en el catálogo del motor. Las seis temáticas están preparadas para que Claude las añada al lab.', 'Los diez marcos iniciales ya están integrados. C-014 añade variantes para revisar sus aberturas y ambientes anchos.');
await fs.writeFile(file, html);
for (const v of catalog.variants.filter(v => !v.kind)) v.integration = 'existing monitor catalog';
await fs.writeFile(path.join(root, 'layouts.json'), JSON.stringify(catalog, null, 2) + '\n');
console.log('Enlace C-014 y rótulos de la galería actualizados. IDs preservados.');
