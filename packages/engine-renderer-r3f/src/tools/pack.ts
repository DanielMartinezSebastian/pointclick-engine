// Herramientas de Node para preparar los archivos de un juego. Se importan de `@pointclick-engine/engine-renderer-r3f/tools`.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { VoiceBankIndex } from "../audio/voiceBank";
import type { ImagePackManifest } from "../scene/imagePacks";

const named = (data: Uint8Array) => `${createHash("sha256").update(data).digest("hex").slice(0, 16)}.bin`;
const clean = (dir: string) => { rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); };

/** Reparte rutas en grupos con exactamente los mismos usuarios (salas, personajes): quien descarga un grupo lo necesita entero. */
export function groupByUsers(users: readonly ReadonlySet<string>[]): string[][] {
  const who = new Map<string, number[]>();
  users.forEach((urls, user) => {
    for (const url of urls) {
      const list = who.get(url);
      if (list) list.push(user); else who.set(url, [user]);
    }
  });
  const groups = new Map<string, string[]>();
  for (const [url, list] of who) {
    const group = groups.get(list.join());
    if (group) group.push(url); else groups.set(list.join(), [url]);
  }
  return [...groups.values()];
}

export interface PackImagesOptions {
  /** Carpeta que se publica: de ella salen las imágenes y en ella se dejan los paquetes. */
  publicDir: string;
  /** Dónde se publican los paquetes, desde la raíz del sitio (`/assets/packs`). La carpeta se vacía antes. */
  out: string;
  /** Las imágenes de cada sala y de cada personaje (`collectImageUrls`). */
  users: readonly ReadonlySet<string>[];
  /** Las mayores siguen sueltas: en ellas el viaje de la petición ya no pesa. Por defecto, 48 KB. */
  maxImage?: number;
  /** Lo más que ocupa un paquete: hay que descargarlo entero para ver su primera imagen. Por defecto, 512 KB. */
  maxPack?: number;
}

/**
 * Junta las imágenes pequeñas de un juego en paquetes para `loadImagePacks`, con su `index.json`. Van tal cual, sin volver
 * a comprimirlas. El nombre de cada paquete depende de su contenido: se puede guardar en caché para siempre.
 */
export function packImages({ publicDir, out, users, maxImage = 48 * 1024, maxPack = 512 * 1024 }: PackImagesOptions): { images: number; packs: number; bytes: number } {
  const packs: { url: string; base: string; files: string[]; sizes: number[] }[] = [];
  const dir = path.join(publicDir, out), size = (url: string) => statSync(path.join(publicDir, url)).size;
  let bytes = 0;
  clean(dir);
  const write = (files: string[]) => {
    if (files.length < 2) return;
    const data = files.map((file) => readFileSync(path.join(publicDir, file))), all = Buffer.concat(data), name = named(all);
    let base = files[0]!;
    while (!files.every((file) => file.startsWith(base))) base = base.slice(0, -1);
    writeFileSync(path.join(dir, name), all);
    packs.push({ url: `${out}/${name}`, base, files: files.map((file) => file.slice(base.length)), sizes: data.map((d) => d.length) });
    bytes += all.length;
  };
  for (const group of groupByUsers(users)) {
    let files: string[] = [], total = 0;
    for (const file of group.filter((url) => existsSync(path.join(publicDir, url)) && size(url) <= maxImage)) {
      if (total + size(file) > maxPack) { write(files); files = []; total = 0; }
      files.push(file);
      total += size(file);
    }
    write(files);
  }
  writeFileSync(path.join(dir, "index.json"), JSON.stringify({ packs } satisfies ImagePackManifest));
  return { images: packs.reduce((n, pack) => n + pack.files.length, 0), packs: packs.length, bytes };
}

/**
 * Junta grabaciones (ya comprimidas) en bloques de `block` frases seguidas para `createVoiceBank`, con su `index.json`.
 * La carpeta `dir` se vacía antes.
 */
export function packVoices(dir: string, lines: ReadonlyMap<number, Uint8Array>, block = 32): { files: number; bytes: number } {
  const groups = new Map<number, number[]>(), index: Record<string, [string, [number, number][]]> = {};
  for (const id of [...lines.keys()].sort((a, b) => a - b)) {
    const key = Math.floor(id / block), group = groups.get(key);
    if (group) group.push(id); else groups.set(key, [id]);
  }
  let bytes = 0;
  clean(dir);
  for (const [key, ids] of groups) {
    const all = Buffer.concat(ids.map((id) => lines.get(id)!)), name = named(all);
    writeFileSync(path.join(dir, name), all);
    index[key] = [name, ids.map((id) => [id, lines.get(id)!.length])];
    bytes += all.length;
  }
  writeFileSync(path.join(dir, "index.json"), JSON.stringify(index satisfies VoiceBankIndex));
  return { files: groups.size, bytes };
}
