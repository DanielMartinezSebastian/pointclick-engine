// The pictures and sounds that are brought for the game itself: the background of a room, the icon of an object, a noise. In what is written they are an address of the studio, and each one
// who shows it or saves it writes the real one. Pure.
import type { Edits } from "../editor/content";

/** Where they go, unless it is said. */
export const FILES_ROOT = "/studio/files";
const OURS = "studio:file/";
const KINDS: Readonly<Record<string, string>> = { png: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", avif: "image/avif", svg: "image/svg+xml", mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", m4a: "audio/mp4", glb: "model/gltf-binary" };

export const fileUrl = (id: string) => OURS + id;
/** A name that can be that of a file anywhere, and leads nowhere else. */
export const isFileId = (name: string) => /^[a-z0-9][a-z0-9-]{0,79}\.[a-z0-9]{3,4}$/.test(name) && name.split(".")[1]! in KINDS;
/** Its name here, that nobody has yet; `null`, it is not something that a game shows or plays. */
export function fileId({ name, type }: { name: string; type: string }, taken: ReadonlySet<string>): string | null {
  const own = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase(), kind = own && own in KINDS ? own : Object.keys(KINDS).find((one) => KINDS[one] === type); if (!kind) return null;
  const base = name.replace(/\.[^.]*$/, "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "file";
  for (let n = 1; ; n++) { const id = `${base}${n > 1 ? `-${n}` : ""}.${kind}`; if (!taken.has(id)) return id; }
}
/** The same, with each of our addresses changed for another. What has none is the same object. */
function changed(value: unknown, urlOf: (id: string) => string): unknown {
  if (typeof value === "string") return value.startsWith(OURS) ? urlOf(value.slice(OURS.length)) : value;
  if (Array.isArray(value)) { const next = value.map((one) => changed(one, urlOf)); return next.every((one, i) => one === value[i]) ? value : next; }
  if (typeof value !== "object" || value === null) return value; const next = Object.entries(value).map(([key, one]) => [key, changed(one, urlOf)] as const); return next.every(([key, one]) => one === (value as Record<string, unknown>)[key]) ? value : Object.fromEntries(next);
}
export const withFiles = (edits: Edits, urlOf: (id: string) => string): Edits => changed(edits, urlOf) as Edits;
/** Those that are used, of the ones that there are. */
export function usedFiles(edits: Edits, there: ReadonlyMap<string, unknown>): string[] { const used = new Set<string>(); changed(edits, (id) => { used.add(id); return ""; }); return [...used].filter((id) => there.has(id)).sort(); }
