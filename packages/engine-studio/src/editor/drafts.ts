// What has not been saved, kept in this browser (IndexedDB) so that nothing is lost on closing the page.
import type { StudioFile } from "../stage/stage";

export interface Draft<S = StudioFile> { session: S; files: Record<string, readonly File[]>; /** The state of the project it was made from. */ base: string }
export interface Drafts<S = StudioFile> { read(key: string): Promise<Draft<S> | null>; write(key: string, draft: Draft<S>): Promise<void>; drop(key: string): Promise<void> }
/** The files are kept apart, and once: they are big, and do not change. */
interface Row<S> { session: S; base: string; files: Record<string, string> }

const NAME = "pce-studio", WORK = "work", FILES = "files";
const asked = <T>(request: IDBRequest<T>) => new Promise<T>((ready, failed) => { request.onsuccess = () => ready(request.result); request.onerror = () => failed(request.error); });
const over = (work: IDBTransaction) => new Promise<void>((ready, failed) => { work.oncomplete = () => ready(); work.onerror = work.onabort = () => failed(work.error); });

export function createDrafts<S = StudioFile>(): Drafts<S> {
  let base: Promise<IDBDatabase> | null = null; const known = new WeakMap<readonly File[], string>();
  const opened = () => (base ??= (() => { const request = indexedDB.open(NAME, 1); request.onupgradeneeded = () => { request.result.createObjectStore(WORK); request.result.createObjectStore(FILES); }; return asked(request); })());
  /** Those of that key that nobody uses. */
  async function clean(store: IDBObjectStore, key: string, used: ReadonlySet<string>) { for (const one of await asked(store.getAllKeys(IDBKeyRange.bound(`${key}|`, `${key}|￿`)))) if (!used.has(String(one))) store.delete(one); }
  return {
    async read(key) {
      const work = (await opened()).transaction([WORK, FILES]), row = (await asked(work.objectStore(WORK).get(key))) as Row<S> | undefined; if (!row) return null;
      const lists = new Map<string, readonly File[]>(), files: Record<string, readonly File[]> = {}, store = work.objectStore(FILES);
      for (const name of new Set(Object.values(row.files))) { const list = (await asked(store.get(name))) as File[] | undefined; if (list) { lists.set(name, list); known.set(list, name); } }
      for (const [id, name] of Object.entries(row.files)) if (lists.has(name)) files[id] = lists.get(name)!; return { session: row.session, base: row.base, files };
    },
    async write(key, { session, files, base: from }) {
      const work = (await opened()).transaction([WORK, FILES], "readwrite"), end = over(work), store = work.objectStore(FILES), names: Record<string, string> = {}, there = new Set((await asked(store.getAllKeys())).map(String));
      for (const [id, list] of Object.entries(files)) { let name = known.get(list); if (!name?.startsWith(`${key}|`)) { name = `${key}|${crypto.randomUUID()}`; known.set(list, name); } if (!there.has(name)) { store.put([...list], name); there.add(name); } names[id] = name; }
      work.objectStore(WORK).put({ session, base: from, files: names } satisfies Row<S>, key); await clean(store, key, new Set(Object.values(names))); await end;
    },
    async drop(key) { const work = (await opened()).transaction([WORK, FILES], "readwrite"), end = over(work); work.objectStore(WORK).delete(key); await clean(work.objectStore(FILES), key, new Set()); await end; },
  };
}
