// Keeps what is being done: by itself in the browser, and in the files of the project when it is asked, if there is somebody there to write them (`project/`).
import { done, failed, type Result } from "../result";
import { openZip } from "../stage/pack";
import type { Stage, StageState, StudioFile } from "../stage/stage";
import type { Drafts } from "./drafts";

export interface Kept {
  /** What was left is still being opened. */
  opening: boolean;
  /** Whether it can be saved in the files of the project. */
  project: boolean;
  /** Whether there is something that is not in them. */
  dirty: boolean;
  /** What was found on opening: something that had not been saved. */
  recovered: boolean;
}
export interface Saved { pieces: number; changes: number; files: string[] }
export interface Keeper {
  getState(): Kept;
  subscribe(tell: () => void): () => void;
  /** Goes on where it was left. `url`: where the project answers. Only the first time counts. */
  open(url?: string): Promise<Result<unknown>>;
  /** When it has been opened. */
  ready: Promise<void>;
  save(force?: boolean): Promise<Result<Saved>>;
  /** Back to what is saved. It can be undone. */
  discard(): Promise<Result<unknown>>;
  /** Keeps what is waiting, at once. */
  flush(): Promise<void>;
  dispose(): void;
}
const WAIT_MS = 700, HASH = "x-studio-hash", BASE = "x-studio-base";
type Mark = Pick<StageState, "pieces" | "edits" | "histories">;
const markOf = ({ pieces, edits, histories }: StageState): Mark => ({ pieces, edits, histories }), equal = (a: Mark, b: Mark) => a.pieces === b.pieces && a.edits === b.edits && a.histories === b.histories;

export function createKeeper({ stage, key, drafts, ask = (url, init) => fetch(url, init) }: { stage: Stage; key: string; drafts: Drafts; ask?: (url: string, init?: RequestInit) => Promise<Response> }): Keeper {
  let state: Kept = { opening: true, project: false, dirty: false, recovered: false }, url: string | undefined, base = "", /** The files of some pieces are not in the project. */ lost: string[] = [], opened: Promise<Result<unknown>> | null = null, mark = markOf(stage.getState()), timer: ReturnType<typeof setTimeout> | null = null, gone = false, writing: Promise<void> = Promise.resolve(), arrived = () => {};
  const listeners = new Set<() => void>(), ready = new Promise<void>((go) => { arrived = go; }), set = (patch: Partial<Kept>) => { state = { ...state, ...patch }; listeners.forEach((tell) => tell()); };

  /** What is saved, with its files. */
  async function project(): Promise<{ session: StudioFile; files: Record<string, File[]> } | null> {
    if (!url) return null; const answer = await ask(url); if (!answer.ok) throw new Error(`${url}: ${answer.status}`); base = answer.headers.get(HASH) ?? ""; set({ project: true }); if (answer.status === 204) return null;
    const zip = openZip(new Uint8Array(await answer.arrayBuffer())); return zip && { session: zip.session, files: Object.fromEntries(Object.entries(zip.sources).map(([id, all]) => [id, all.map(({ name, data }) => new File([data as BlobPart], name))])) };
  }
  /** Puts it in the stage. */
  async function take(found: { session: StudioFile; files: Record<string, readonly File[]> } | null): Promise<Result<unknown>> {
    const { session, files } = found ?? { session: { version: 1, pieces: [] } as StudioFile, files: {} }, made = await stage.restore(session, files); lost = [...session.pieces.filter(({ id }) => !files[id]?.length).map(({ name }) => name), ...(session.files ?? []).filter((id) => !files[id]?.length)]; return made;
  }
  /** The files of the game itself. The same list for the same one: it is not written again. */
  const lists = new WeakMap<File, readonly File[]>(), brought = ({ files = [] }: StudioFile) => files.flatMap((id) => { const file = stage.attached(id); if (!file) return []; if (!lists.has(file)) lists.set(file, [file]); return [[id, lists.get(file)!] as const]; });
  function keep(): Promise<void> {
    if (timer) clearTimeout(timer); timer = null; if (!state.dirty) return writing;
    // Without room, or in a private window: it is still in the page.
    writing = writing.then(() => { const now = stage.getState(), session = stage.save(); return drafts.write(key, { session, files: Object.fromEntries([...now.pieces.map(({ id }) => [id, stage.filesOf(id)] as const), ...brought(session)]), base }); }).catch((error) => console.warn("[studio] what is being done could not be kept in the browser", error)); return writing;
  }
  const off = stage.subscribe(() => { if (state.opening || gone) return; const now = markOf(stage.getState()); if (equal(now, mark)) return; mark = now; if (!state.dirty) set({ dirty: true }); if (timer) clearTimeout(timer); timer = setTimeout(() => void keep(), WAIT_MS); });
  /** Until nothing is being drawn. */
  const still = () => new Promise<void>((go) => { if (!stage.getState().busy.length) { go(); return; } const stop = stage.subscribe(() => { if (stage.getState().busy.length) return; stop(); go(); }); });

  return {
    getState: () => state, ready,
    subscribe(tell) { listeners.add(tell); return () => { listeners.delete(tell); }; },
    open(at) {
      return (opened ??= (async () => {
        url = at; let made: Result<unknown> = done(undefined);
        try {
          const [draft, saved] = await Promise.all([drafts.read(key).catch(() => null), project().then((found) => ({ found, wrong: null }), (error: unknown) => ({ found: null, wrong: error }))]); if (gone) return made;
          // Something was already done while it was arriving: it is not taken away.
          if (stage.getState().pieces.length || Object.keys(stage.getState().edits).length) return made;
          if (draft) { made = await take(draft); base = draft.base || base; } else if (saved.found) made = await take(saved.found); if (draft || saved.found) stage.settle();
          mark = markOf(stage.getState()); set({ dirty: draft !== null, recovered: draft !== null }); if (saved.wrong) made = failed("no-project", `What is saved in the project could not be read: ${saved.wrong instanceof Error ? saved.wrong.message : String(saved.wrong)}`); return made;
        } finally { set({ opening: false }); arrived(); }
      })());
    },
    async save(force = false) {
      await ready; if (!url || !state.project) return failed("no-project", "There is nobody here to write the files of the project: that is only while developing.", "`file.download` gives everything in a ZIP. What is being done is kept in this browser.");
      if (lost.length && !force) return failed("some-missing", `The files of these pieces are not here, and saving would lose them: ${lost.join(", ")}.`, "Bring the folder `sources` from where they were made, or save with { force: true }.");
      await still(); const now = markOf(stage.getState()), zip = await stage.zip(true); if (!zip.ok) return zip;
      try {
        const answer = await ask(url, { method: "PUT", headers: { [BASE]: force ? "*" : base, "content-type": "application/zip" }, body: zip.value as BodyInit }), said = (await answer.json()) as Saved & { code?: string; message?: string };
        if (answer.status === 409) return failed("conflict", "The files of the project have changed since they were opened.", "`file.discard` takes what they say now; `file.save { force: true }` writes over it.");
        if (!answer.ok) return failed(said.code ?? "cannot-save", said.message ?? `${url}: ${answer.status}`);
        base = answer.headers.get(HASH) ?? ""; lost = []; const same = equal(now, markOf(stage.getState())); if (timer && same) { clearTimeout(timer); timer = null; } set({ dirty: !same, recovered: false });
        if (same) { await writing; await drafts.drop(key).catch(() => undefined); } return done({ pieces: said.pieces, changes: said.changes, files: said.files });
      } catch (error) { return failed("cannot-save", error instanceof Error ? error.message : String(error), "Is the server of the project still running?"); }
    },
    async discard() {
      await ready; try { const made = await take(await project()); if (timer) clearTimeout(timer); timer = null; await writing; await drafts.drop(key).catch(() => undefined); mark = markOf(stage.getState()); set({ dirty: false, recovered: false }); return made; }
      catch (error) { return failed("cannot-open", error instanceof Error ? error.message : String(error)); }
    },
    flush: () => keep(),
    dispose() { if (timer) void keep(); gone = true; off(); listeners.clear(); },
  };
}
