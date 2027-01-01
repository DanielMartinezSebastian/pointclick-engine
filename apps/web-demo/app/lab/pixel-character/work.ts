// What is being done in the lab, to go on with it: kept by itself in this browser, and in a file that can be taken anywhere.
import type { Layers, Timeline } from "@pointclick-engine/engine-studio/panels";
import { createDrafts } from "@pointclick-engine/engine-studio/panels";
import type { Settings } from "@pointclick-engine/engine-studio/pixel";

export interface Work { version: 1; name: string; credit?: string; note?: string; flat: boolean; settings: Settings; layers: Layers; timeline?: Timeline }
const KEY = "lab:pixel-character", ENTRY = "taller.json", OPENED = "opened";
const drafts = createDrafts<Work>();
const isWork = (value: unknown): value is Work => { const one = value as Partial<Work> | null; return one?.version === 1 && typeof one.settings === "object" && one.settings !== null && Array.isArray(one.layers); };

export async function readWork(): Promise<{ work: Work; files: readonly File[] } | null> { const kept = await drafts.read(KEY).catch(() => null); return kept && isWork(kept.session) ? { work: kept.session, files: kept.files[OPENED] ?? [] } : null; }
export const keepWork = (work: Work, files: readonly File[]): Promise<void> => drafts.write(KEY, { session: work, files: files.length ? { [OPENED]: files } : {}, base: "" }).catch((error) => console.warn("[lab] the work could not be kept in the browser", error));
export const forgetWork = (): Promise<void> => drafts.drop(KEY).catch(() => undefined);

const zips = () => import("three/examples/jsm/libs/fflate.module.js");
/** In a ZIP: what was opened, and what has been done to it. */
export async function packWork(work: Work, files: readonly File[]): Promise<Uint8Array> {
  const { zipSync, strToU8 } = await zips(); return zipSync({ [ENTRY]: strToU8(JSON.stringify(work)), ...Object.fromEntries(await Promise.all(files.map(async (file) => [`abierto/${file.name}`, new Uint8Array(await file.arrayBuffer())] as const))) }, { level: 0 });
}
/** Back from that ZIP; `null`, it is something else. */
export async function openWork(files: readonly File[]): Promise<{ work: Work; files: File[] } | null> {
  const [file] = files; if (files.length !== 1 || !file || !/\.zip$/i.test(file.name)) return null; const { unzipSync, strFromU8 } = await zips();
  try { const all = unzipSync(new Uint8Array(await file.arrayBuffer())), text = all[ENTRY]; if (!text) return null; const work = JSON.parse(strFromU8(text)) as unknown; return isWork(work) ? { work, files: Object.entries(all).filter(([name]) => name.startsWith("abierto/") && !name.endsWith("/")).map(([name, data]) => new File([data as BlobPart], name.slice(8))) } : null; } catch { return null; }
}
