import { createHash } from "node:crypto";
import { readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { validateContent, type ContentIssue, type PlayerLight } from "@pointclick-engine/engine-core";

import { ADVENTURE_CONTENT } from "../../../adventure-content";
import { applyAdventureLighting } from "../../../adventure-content/lighting";
import { LAYOUT_SCENE_IDS, loadLayout } from "../../../adventure-content/scene-layouts";
import { ADVENTURE_LAYOUT_LOGIC } from "../../../adventure-content/scenes";
import { formatLayout } from "../../../editor-model/formatLayout";
import { sceneFromLayout, validateLayout, type SceneDoc } from "../../../editor-model/sceneDoc";

/**
 * Leer y escribir el JSON de colocación de una escena (21.04, ADR-0018). Solo en desarrollo: la ruta
 * `/api/editor/layout/<id>` devuelve 404 en cualquier otro entorno. Puro salvo el disco de `dir`.
 */
export interface LayoutStoreOptions {
  /** Carpeta de los JSON. Por defecto `adventure-content/layout` del proyecto (el `cwd` de `next dev`). */
  dir?: string;
  env?: string | undefined;
}

export type StoreResult =
  | { status: 200; body: { id: string; hash: string; doc: SceneDoc } }
  | { status: 400 | 404 | 409 | 422; body: { error: string; issues?: unknown[]; hash?: string } };

const defaultDir = () => path.join(process.cwd(), "adventure-content", "layout");
export const hashOf = (text: string) => createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex");

/** El archivo de una escena conocida, siempre dentro de `dir` (sin `..` ni rutas absolutas). */
function fileOf(dir: string, id: string): string | undefined {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || !LAYOUT_SCENE_IDS.includes(id)) return undefined;
  const root = path.resolve(dir);
  const file = path.resolve(root, `${id}.json`);
  return path.dirname(file) === root ? file : undefined;
}

const notAvailable = (env: string | undefined): StoreResult | undefined =>
  env === "development" ? undefined : { status: 404, body: { error: "Solo en desarrollo" } };

export async function readLayout(id: string, opts: LayoutStoreOptions = {}): Promise<StoreResult> {
  const blocked = notAvailable(opts.env ?? process.env.NODE_ENV);
  if (blocked) return blocked;
  const file = fileOf(opts.dir ?? defaultDir(), id);
  if (!file) return { status: 404, body: { error: `No hay escena ${id}` } };
  const text = await readFile(file, "utf8");
  return { status: 200, body: { id, hash: hashOf(text), doc: JSON.parse(text) as SceneDoc } };
}

/** Lo que impide guardar: errores de `validateContent` con esta escena puesta y lógica que se quedaría sin entidad. */
export function layoutIssues(id: string, doc: SceneDoc): { content: ContentIssue[]; layout: ReturnType<typeof validateLayout> } {
  const logic = ADVENTURE_LAYOUT_LOGIC.find((l) => l.id === id)!;
  const scenes = ADVENTURE_LAYOUT_LOGIC.map((l) => sceneFromLayout(l, l.id === id ? doc : loadLayout(l.id))).map(applyAdventureLighting);
  return {
    content: validateContent({ ...ADVENTURE_CONTENT, scenes }).filter((issue) => issue.severity === "error"),
    layout: validateLayout(logic, doc),
  };
}

/**
 * Guarda `doc` con el formato del editor. Con `baseHash` (el de la lectura), un cambio en disco desde entonces
 * es un conflicto (409) y no se escribe. Escribe a un temporal y lo renombra: el archivo nunca queda a medias.
 */
export async function writeLayout(id: string, payload: unknown, opts: LayoutStoreOptions = {}): Promise<StoreResult> {
  const blocked = notAvailable(opts.env ?? process.env.NODE_ENV);
  if (blocked) return blocked;
  const file = fileOf(opts.dir ?? defaultDir(), id);
  if (!file) return { status: 404, body: { error: `No hay escena ${id}` } };
  const { doc, baseHash } = (payload ?? {}) as { doc?: SceneDoc; baseHash?: string };
  if (!doc || typeof doc !== "object" || doc.id !== id) return { status: 400, body: { error: "Falta el documento de la escena o su id no coincide" } };

  const current = hashOf(await readFile(file, "utf8"));
  if (baseHash !== undefined && baseHash !== current) return { status: 409, body: { error: "El archivo cambió fuera del editor", hash: current } };

  let issues: ReturnType<typeof layoutIssues>;
  try {
    issues = layoutIssues(id, doc);
  } catch (error) {
    return { status: 422, body: { error: `Documento inválido: ${(error as Error).message}` } };
  }
  if (issues.content.length || issues.layout.length) {
    return { status: 422, body: { error: "La escena no pasa la validación", issues: [...issues.content, ...issues.layout] } };
  }
  const text = formatLayout(doc);
  const temp = `${file}.tmp`;
  await writeFile(temp, text, "utf8");
  await rename(temp, file);
  return { status: 200, body: { id, hash: hashOf(text), doc } };
}

/** Ajustes de toda la aventura que edita el editor (21.07): la linterna y la superficie de David. */
export interface GameSettings {
  id: "game";
  playerLight: Omit<PlayerLight, "when">;
  characterSurface: { normals: boolean; normalStrength: number; rimLight: { strength: number; width: number } };
}

export async function readGame(opts: LayoutStoreOptions = {}): Promise<{ status: number; body: unknown }> {
  const blocked = notAvailable(opts.env ?? process.env.NODE_ENV);
  if (blocked) return blocked;
  const text = await readFile(path.join(opts.dir ?? defaultDir(), "game.json"), "utf8");
  return { status: 200, body: { id: "game", hash: hashOf(text), doc: JSON.parse(text) as GameSettings } };
}

/** Lo que impide guardar los ajustes: la linterna como la valida el motor y la superficie en sus rangos. */
export function gameIssues(doc: GameSettings): string[] {
  const issues = validateContent({ ...ADVENTURE_CONTENT, playerLight: { ...doc.playerLight, when: ADVENTURE_CONTENT.playerLight?.when } as PlayerLight })
    .filter((i) => i.severity === "error" && i.where.startsWith("playerLight")).map((i) => `${i.where}: ${i.message}`);
  const s = doc.characterSurface;
  const inRange = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
  if (!s || typeof s.normals !== "boolean" || !inRange(s.normalStrength, 0, 2) || !inRange(s.rimLight?.strength, 0, 2) || !inRange(s.rimLight?.width, 0.01, 8)) {
    issues.push("characterSurface: normals booleano, normalStrength 0..2, rimLight.strength 0..2 y rimLight.width (0, 8]");
  }
  return issues;
}

export async function writeGame(payload: unknown, opts: LayoutStoreOptions = {}): Promise<{ status: number; body: unknown }> {
  const blocked = notAvailable(opts.env ?? process.env.NODE_ENV);
  if (blocked) return blocked;
  const file = path.join(opts.dir ?? defaultDir(), "game.json");
  const { doc, baseHash } = (payload ?? {}) as { doc?: GameSettings; baseHash?: string };
  if (!doc || doc.id !== "game") return { status: 400, body: { error: "Faltan los ajustes de la aventura" } };
  const current = hashOf(await readFile(file, "utf8"));
  if (baseHash !== undefined && baseHash !== current) return { status: 409, body: { error: "El archivo cambió fuera del editor", hash: current } };
  const issues = gameIssues(doc);
  if (issues.length) return { status: 422, body: { error: "Los ajustes no pasan la validación", issues: issues.map((message) => ({ message })) } };
  const text = formatLayout(doc);
  await writeFile(`${file}.tmp`, text, "utf8");
  await rename(`${file}.tmp`, file);
  return { status: 200, body: { id: "game", hash: hashOf(text), doc } };
}

const IMAGE = /\.(png|jpe?g|webp|gif)$/i;

/** Las imágenes de `public/assets` como URLs (21.15), para elegirlas en el inspector. Solo en desarrollo. */
export async function listAssets(opts: { publicDir?: string; env?: string } = {}): Promise<{ status: number; body: unknown }> {
  const blocked = notAvailable(opts.env ?? process.env.NODE_ENV);
  if (blocked) return blocked;
  const publicDir = opts.publicDir ?? path.join(process.cwd(), "public");
  const out: string[] = [];
  const walk = async (dir: string) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (IMAGE.test(entry.name)) out.push("/" + path.relative(publicDir, full).split(path.sep).join("/"));
    }
  };
  await walk(path.join(publicDir, "assets"));
  return { status: 200, body: { assets: out.sort() } };
}
