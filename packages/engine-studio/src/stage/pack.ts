// What is downloaded: the drawings, the code that puts them in the game, and what is needed to go on another day. The part that writes is pure.
import { strFromU8, strToU8, unzipSync, zipSync } from "three/examples/jsm/libs/fflate.module.js";
import type { SceneSprite } from "@pointclick-engine/engine-core";
import type { GameWork } from "@pointclick-engine/engine-core/advanced";
import type { Rect } from "../pixel/sheet";
import { FILES_ROOT, withFiles } from "./files";
import type { History } from "./history";
import type { Piece, StudioFile } from "./stage";

/** The light behind it, one pixel wide. */
export const rimOf = ({ settings }: Pick<Piece, "settings">, height: number) => ({ strength: Math.round(settings.rimLight * 1.2) / 100, width: Math.round((256 / height) * 100) / 100 });

/** A piece as it goes to the game: its pictures, and where each one is in the room, in its pixels. */
export interface Packed { piece: Piece; grid: readonly [number, number]; baseZ: number; frames: { png: Uint8Array; /** Its normals, if the lights of the room light it. */ normal?: Uint8Array; /** For how many frames it is seen, if it is not one. */ hold?: number; at: Rect }[]; sources: { name: string; data: Uint8Array }[] }

const slug = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "piece";
const four = (n: number) => String(n).padStart(4, "0");
/** One folder for each, that says what it is and cannot be that of another. */
export const folderOf = ({ name, id }: Pick<Piece, "name" | "id">) => (slug(name) === slug(id) ? slug(id) : `${slug(name)}-${slug(id)}`);

/** Where the drawings go, unless it is said. */
export const ART_ROOT = "/studio/art";
/** The sprites of each room, as the game takes them. Hidden pieces are not in it. */
export function spritesOf(packed: readonly Packed[]): Record<string, SceneSprite[]> {
  const out: Record<string, SceneSprite[]> = {};
  for (const { piece, grid: [columns, rows], baseZ, frames } of packed) if (!piece.hidden && frames.length) (out[piece.scene] ??= []).push({
    id: folderOf(piece), animation: "main", baseZ, ...(piece.lit ? { receivesLight: true } : {}), ...(frames[0]!.normal ? { castShadow: true, rimLight: rimOf(piece, frames[0]!.at.height) } : {}),
    animations: { main: { fps: piece.settings.fps, loop: true, frames: frames.flatMap(({ normal, hold = 1, at }, i) => { const file = `${ART_ROOT}/${folderOf(piece)}/${four(i + 1)}`; const one = { image: `${file}.png`, ...(normal ? { normal: `${file}_normal.png` } : {}), rect: [at.x / columns, at.y / rows, at.width / columns, at.height / rows] as [number, number, number, number] }; return Array.from({ length: hold }, () => one); }) } },
  });
  return out;
}
/** The sprites of each room, written so that they can be read and changed by hand. */
export function spritesCode(packed: readonly Packed[]): string {
  const rooms = [...new Set(packed.map(({ piece }) => piece.scene))], text = JSON.stringify;
  return `import type { SceneSprite } from "@pointclick-engine/engine-core";

// Copy the folder "art" to public/studio, or change this path. Every place is in pixels of the room.
const ROOT = "${ART_ROOT}";
const drawn = (columns: number, rows: number) => (folder: string, places: [x: number, y: number, width: number, height: number, times?: number][], lit = false) =>
  places.flatMap(([x, y, width, height, times = 1], i) => Array.from({ length: times }, () => ({ image: \`\${ROOT}/\${folder}/\${String(i + 1).padStart(4, "0")}.png\`, ...(lit ? { normal: \`\${ROOT}/\${folder}/\${String(i + 1).padStart(4, "0")}_normal.png\` } : {}), rect: [x / columns, y / rows, width / columns, height / rows] as [number, number, number, number] })));

/** By room: \`sprites: [...SPRITES["the-room"]!, …]\` in its \`GameSceneConfig\`. */
export const SPRITES: Record<string, SceneSprite[]> = {${rooms.map((room) => {
    const here = packed.filter(({ piece }) => piece.scene === room);
    return `\n  ${text(room)}: [${here.map(({ piece, grid, baseZ, frames }) => `
    // Its foot is on (${piece.x}, ${piece.y}). \`baseZ\` puts it in front of or behind who walks by.
    { id: ${text(folderOf(piece))}, animation: "main", baseZ: ${baseZ},${piece.lit && !frames[0]?.normal ? " receivesLight: true," : ""}${frames[0]?.normal ? ` receivesLight: true, castShadow: true, rimLight: ${text(rimOf(piece, frames[0].at.height))},` : ""} animations: { main: { fps: ${piece.settings.fps}, loop: true, frames: drawn(${grid.join(", ")})(${text(folderOf(piece))}, [${frames.map(({ at, hold = 1 }) => `[${at.x}, ${at.y}, ${at.width}, ${at.height}${hold > 1 ? `, ${hold}` : ""}]`).join(", ")}]${frames[0]?.normal ? ", true" : ""}) } } },`).join("")}
  ],`;
  }).join("")}
};
`;
}

const README = `# Pieces from the studio

- \`art/\`: the drawings, one folder for each piece. Copy it to \`public/studio\`.
- \`sprites.ts\`: where each one goes, ready for the \`sprites\` of its room.
- \`game.json\`: the same places and changes as a file that the game reads: \`withWork(CONTENT, work)\`, of \`engine-core/advanced\`.
- \`changes.json\`, if something of the game itself was changed: the path of each value in its content, and what it is worth now.
- \`files/\`, if there is one: backgrounds, icons and sounds that were brought to the editor. Copy it to \`public/studio\` too.
- \`studio.json\`, \`history.json\` and \`sources/\`: to go on another day. Open this same ZIP in the studio.

The models and pictures in \`sources/\` keep the licence of whoever made them.
`;

/** Everything in a ZIP. */
export function packZip({ histories, ...session }: StudioFile, packed: readonly Packed[], attached: Readonly<Record<string, Uint8Array>> = {}): Uint8Array {
  const changes = withFiles(session.edits ?? {}, (id) => `${FILES_ROOT}/${id}`), work: GameWork = { version: 1, changes, sprites: spritesOf(packed) };
  const files: Record<string, Uint8Array> = { "studio.json": strToU8(JSON.stringify(session, null, 2)), ...(histories ? { "history.json": strToU8(JSON.stringify(histories)) } : {}), "game.json": strToU8(JSON.stringify(work, null, 2)), "sprites.ts": strToU8(spritesCode(packed)), "README.md": strToU8(README) };
  if (session.edits) files["changes.json"] = strToU8(JSON.stringify(changes, null, 2)); for (const [id, data] of Object.entries(attached)) files[`files/${id}`] = data;
  for (const { piece, frames, sources } of packed) {
    frames.forEach(({ png, normal }, i) => { const file = `art/${folderOf(piece)}/${four(i + 1)}`; files[`${file}.png`] = png; if (normal) files[`${file}_normal.png`] = normal; });
    for (const { name, data } of sources) files[`sources/${piece.id}/${name.split(/[\\/]/).pop()!}`] = data;
  }
  return zipSync(files, { level: 0 });
}

/** The session of a ZIP that came out of here, with the files of each piece; `null` if it is some other ZIP. */
export function openZip(data: Uint8Array): { session: StudioFile; sources: Record<string, { name: string; data: Uint8Array }[]> } | null {
  const files = unzipSync(data), text = files["studio.json"]; if (!text) return null;
  const session = JSON.parse(strFromU8(text)) as StudioFile, sources: Record<string, { name: string; data: Uint8Array }[]> = {};
  if (session?.version !== 1 || !Array.isArray(session.pieces)) return null;
  for (const [path, bytes] of Object.entries(files)) { const [, id, name] = /^sources\/([^/]+)\/(.+)$/.exec(path) ?? []; if (id && name && bytes.length) (sources[id] ??= []).push({ name, data: bytes }); const file = /^files\/([^/]+)$/.exec(path)?.[1]; if (file && bytes.length) sources[file] = [{ name: file, data: bytes }]; }
  if (files["history.json"]) try { session.histories = JSON.parse(strFromU8(files["history.json"])) as Record<string, History>; } catch { /* The pieces are what matters. */ }
  return { session, sources };
}
