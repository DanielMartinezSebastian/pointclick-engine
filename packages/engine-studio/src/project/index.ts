// Saving in the files of the project, while it is being developed. For the server: it needs Node, and neither React nor a browser. It takes the same ZIP that is downloaded.
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, rmdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "three/examples/jsm/libs/fflate.module.js";
import { readWork } from "@pointclick-engine/engine-core/advanced";
import { ART_ROOT } from "../stage/pack";
import { FILES_ROOT, isFileId } from "../stage/files";

export interface ProjectPlaces {
  /** What is needed to go on another day: `studio.json`, `history.json` and `sources/`. It is not for whoever plays. */
  work: string;
  /** What the game loads: `game.json`, `art/` and `files/`. In the public folder. */
  game: string;
  /** The address of that folder: `/assets/studio/my-game`. */
  url: string;
}
/** The state of what is saved, to know whether somebody else has changed it. */
export const HASH = "x-studio-hash", BASE = "x-studio-base";
const MOST = 300 * 1024 * 1024;

const readOr = async (file: string) => { try { return await readFile(file); } catch { return null; } };
/** Every file inside a folder, with `/`. */
async function filesIn(folder: string, inside = ""): Promise<string[]> {
  let entries; try { entries = await readdir(path.join(folder, inside), { withFileTypes: true }); } catch { return []; }
  return (await Promise.all(entries.map((entry) => { const name = inside ? `${inside}/${entry.name}` : entry.name; return entry.isDirectory() ? filesIn(folder, name) : entry.isFile() ? [name] : []; }))).flat();
}
/** A name of a file or of a folder, and nothing that leads somewhere else. */
const plain = (name: string) => name !== "" && !/^\.+$/.test(name) && !/[\\/:*?"<>|\u0000-\u001f]/.test(name) && !/[. ]$/.test(name) && name.length < 200;
const problem = (status: number, code: string, message: string, hash?: string) => Response.json({ code, message }, { status, headers: hash === undefined ? {} : { [HASH]: hash } });

/** `GET` gives what is saved, and `PUT` saves. Give them to the route of the server that is used while developing, and never to a published one: whoever reaches it writes in the disk. */
export function createProjectRoutes({ work, game, url }: ProjectPlaces): { GET(): Promise<Response>; PUT(request: Request): Promise<Response> } {
  const hashNow = async () => { const [session, written] = await Promise.all([readOr(path.join(work, "studio.json")), readOr(path.join(game, "game.json"))]); return createHash("sha256").update((session?.toString("utf8") ?? "").replace(/\r\n/g, "\n")).update("\0").update((written?.toString("utf8") ?? "").replace(/\r\n/g, "\n")).digest("hex"); };
  /** Whole or not at all, and only if it is different. */
  async function write(file: string, data: Uint8Array) { const old = await readOr(file); if (old && Buffer.compare(old, data) === 0) return; await mkdir(path.dirname(file), { recursive: true }); const draft = `${file}.${process.pid}.tmp`; await writeFile(draft, data); await rename(draft, file); }
  /** Leaves in a folder only those, and none that is empty. */
  async function only(folder: string, wanted: ReadonlySet<string>) { for (const file of await filesIn(folder)) if (!wanted.has(file)) { await rm(path.join(folder, file)); for (const empty of [path.dirname(path.join(folder, file)), folder]) await rmdir(empty).catch(() => undefined); } }
  let turn: Promise<unknown> = Promise.resolve();

  async function save(request: Request): Promise<Response> {
    // A page of another site cannot send it without asking first.
    const base = request.headers.get(BASE); if (base === null) return problem(400, "no-base", `It needs the header ${BASE}.`);
    const now = await hashNow(); if (base !== "*" && base !== now) return problem(409, "conflict", "What is saved is not what was opened: somebody else has changed it.", now);
    const body = new Uint8Array(await request.arrayBuffer()); if (body.length > MOST) return problem(413, "too-big", "It is too big.");
    let files: Record<string, Uint8Array>; try { files = unzipSync(body); } catch { return problem(400, "bad-zip", "It is not a ZIP of the studio."); }
    const text = (name: string) => { try { return JSON.parse(strFromU8(files[name]!)) as unknown; } catch { return null; } }, session = text("studio.json") as { version?: unknown; pieces?: unknown } | null, made = readWork(text("game.json"));
    if (session?.version !== 1 || !Array.isArray(session.pieces) || !made) return problem(400, "bad-zip", "It is not a ZIP of the studio.");
    const art = new Map<string, Uint8Array>(), sources = new Map<string, Uint8Array>(), own = new Map<string, Uint8Array>();
    for (const [name, data] of Object.entries(files)) {
      const [folder, ...rest] = name.split("/"); if (folder === "files" && !name.endsWith("/")) { if (rest.length !== 1 || !isFileId(rest[0]!)) return problem(400, "bad-path", `"${name}" is not a place where the studio saves.`); own.set(rest[0]!, data); continue; } if ((folder !== "art" && folder !== "sources") || !rest.length || name.endsWith("/")) continue;
      if (rest.length !== 2 || !rest.every(plain) || (folder === "art" && !/^\d{4}(_normal)?\.png$/.test(rest[1]!))) return problem(400, "bad-path", `"${name}" is not a place where the studio saves.`); (folder === "art" ? art : sources).set(rest.join("/"), data);
    }
    const written = `${JSON.stringify(JSON.parse(JSON.stringify(made).split(`"${ART_ROOT}/`).join(`"${url.replace(/\/$/, "")}/art/`).split(`"${FILES_ROOT}/`).join(`"${url.replace(/\/$/, "")}/files/`)), null, 2)}\n`;
    // First what is pointed at, and last what is not needed any more: whoever is playing always finds it.
    for (const [name, data] of own) await write(path.join(game, "files", name), data); for (const [name, data] of art) await write(path.join(game, "art", name), data); for (const [name, data] of sources) await write(path.join(work, "sources", name), data);
    await write(path.join(game, "game.json"), strToU8(written)); if (files["history.json"]) await write(path.join(work, "history.json"), files["history.json"]); else await rm(path.join(work, "history.json"), { force: true });
    await write(path.join(work, "studio.json"), strToU8(`${JSON.stringify(session, null, 2)}\n`));
    await only(path.join(game, "files"), new Set(own.keys())); await only(path.join(game, "art"), new Set(art.keys())); await only(path.join(work, "sources"), new Set(sources.keys()));
    return Response.json({ pieces: session.pieces.length, changes: Object.keys(made.changes).length, files: [path.join(game, "game.json"), path.join(work, "studio.json")].map((file) => path.relative(process.cwd(), file).split(path.sep).join("/")) }, { headers: { [HASH]: await hashNow() } });
  }
  return {
    async GET() {
      const headers = { [HASH]: await hashNow(), "cache-control": "no-store" }, session = await readOr(path.join(work, "studio.json")); if (!session) return new Response(null, { status: 204, headers });
      const files: Record<string, Uint8Array> = { "studio.json": session }, history = await readOr(path.join(work, "history.json")); if (history) files["history.json"] = history;
      for (const name of await filesIn(path.join(work, "sources"))) files[`sources/${name}`] = await readFile(path.join(work, "sources", name));
      for (const name of await filesIn(path.join(game, "files"))) files[`files/${name}`] = await readFile(path.join(game, "files", name));
      return new Response(zipSync(files, { level: 0 }) as BodyInit, { headers: { ...headers, "content-type": "application/zip" } });
    },
    /** One at a time. */
    PUT(request) { const mine = turn.then(() => save(request)); turn = mine.catch(() => undefined); return mine; },
  };
}
