// Junta en paquetes las imágenes pequeñas de Beneath a Steel Sky: cada sala pedía entre mil y tres mil archivos de un KB.
// Los archivos van tal cual, uno detrás de otro. Uso: npm run pack:bass (lo hace el build).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ImagePackManifest } from "@pointclick-engine/engine-renderer-r3f";
import { bassImageUsers, groupByUsers } from "../demo-content/bass-full/packs";

const PUBLIC = path.join(process.cwd(), "public"), OUT = "/assets/packs/bass";
/** Las mayores (fondos, películas) siguen sueltas: ahí el viaje de la petición ya no pesa. */
const MAX_IMAGE = 48 * 1024;
/** Un paquete no pasa de aquí: es lo que hay que descargar entero para ver su primera imagen. */
const MAX_PACK = 512 * 1024;

const packs: { url: string; base: string; files: string[]; sizes: number[] }[] = [];
let bytes = 0;
rmSync(PUBLIC + OUT, { recursive: true, force: true });
mkdirSync(PUBLIC + OUT, { recursive: true });

const fits = (url: string) => existsSync(PUBLIC + url) && statSync(PUBLIC + url).size <= MAX_IMAGE;
const write = (files: string[]) => {
  if (files.length < 2) return;
  const data = files.map((file) => readFileSync(PUBLIC + file)), all = Buffer.concat(data);
  const url = `${OUT}/${createHash("sha256").update(all).digest("hex").slice(0, 16)}.bin`;
  let base = files[0]!;
  while (!files.every((file) => file.startsWith(base))) base = base.slice(0, -1);
  writeFileSync(PUBLIC + url, all);
  packs.push({ url, base, files: files.map((file) => file.slice(base.length)), sizes: data.map((d) => d.length) });
  bytes += all.length;
};

for (const group of groupByUsers(bassImageUsers())) {
  let files: string[] = [], size = 0;
  for (const file of group.filter(fits)) {
    const next = statSync(PUBLIC + file).size;
    if (size + next > MAX_PACK) { write(files); files = []; size = 0; }
    files.push(file);
    size += next;
  }
  write(files);
}
writeFileSync(`${PUBLIC}${OUT}/index.json`, JSON.stringify({ packs } satisfies ImagePackManifest));
console.log(`${packs.reduce((n, p) => n + p.files.length, 0)} imágenes en ${packs.length} paquetes, ${Math.round(bytes / 1024)} KB`);
