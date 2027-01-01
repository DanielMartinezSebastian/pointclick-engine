// Who sends the game to be played by itself, and keeps what was found. There is one for the page: it goes on though its window is closed.
import { useSyncExternalStore } from "react";
import { done, failed, type Result } from "../result";
import type { Edits } from "../editor/content";
import type { Asked, End, Found } from "./look";
import type { Told } from "./worker";

export interface Search {
  status: "idle" | "searching" | "done" | "failed";
  /** How many different moments of the game it has seen. */
  states: number;
  found: Found | null;
  /** Why it could not. */
  wrong: string | null;
  /** The changes that the game had then: with others, what was found may no longer be so. */
  edits: Edits | null;
  /** What was chosen as the end, `null` if it has none; `undefined`, nothing has been chosen yet. */
  end: End | null | undefined;
  /** The room where it begins, if it is not the first one. */
  from: string | null;
}
type Spoken = Pick<Worker, "postMessage" | "terminate" | "onmessage" | "onerror">;
/** What was chosen, for another day. */
export interface Memory { read(): Pick<Search, "end" | "from"> | null; write(chosen: Pick<Search, "end" | "from">): void }

export function createExplorer(spawn: () => Spoken, memory?: Memory) {
  let state: Search = { status: "idle", states: 0, found: null, wrong: null, edits: null, end: undefined, from: null, ...memory?.read() }, stop: (() => void) | null = null;
  const listeners = new Set<() => void>(), set = (patch: Partial<Search>) => { state = { ...state, ...patch }; listeners.forEach((tell) => tell()); };
  return {
    getState: () => state,
    subscribe: (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; },
    choose(chosen: Partial<Pick<Search, "end" | "from">>) { set(chosen); memory?.write({ end: state.end, from: state.from }); },
    /** Plays it. Only one at a time: the one before is left. */
    search(asked: Asked, edits: Edits): Promise<Result<Found>> {
      stop?.(); set({ status: "searching", states: 0, found: null, wrong: null, edits });
      return new Promise((answer) => {
        let worker: Spoken | null = null; const over = (patch: Partial<Search>, result: Result<Found>) => { stop = null; worker?.terminate(); set(patch); answer(result); }, wrong = (message: string) => over({ status: "failed", wrong: message }, failed("cannot-look", message, "`game.check` tells what is wrong in the game."));
        try {
          worker = spawn(); stop = () => over({ status: "idle" }, failed("stopped", "It was stopped before it ended."));
          worker.onmessage = ({ data }: MessageEvent<Told>) => { if ("states" in data) set({ states: data.states }); else if ("wrong" in data) wrong(data.wrong); else over({ status: "done", found: data.found, states: data.found.states }, done(data.found)); };
          worker.onerror = (event) => wrong((event as ErrorEvent).message || "The page cannot open the one who plays.");
          // What is not plain data is code of the game, that is not played here.
          try { worker.postMessage(asked); } catch { worker.postMessage(JSON.parse(JSON.stringify(asked))); }
        } catch (error) { wrong(error instanceof Error ? error.message : String(error)); }
      });
    },
    stop: () => stop?.(),
  };
}
export type Explorer = ReturnType<typeof createExplorer>;

const keyOf = () => `pce-studio-end ${window.location.pathname}`;
const inBrowser: Memory = {
  read() { try { const text = window.localStorage.getItem(keyOf()); return text ? (JSON.parse(text) as ReturnType<Memory["read"]>) : null; } catch { return null; } },
  write(chosen) { try { window.localStorage.setItem(keyOf(), JSON.stringify(chosen)); } catch { /* It is asked again. */ } },
};
let only: Explorer | null = null;
export const getExplorer = (): Explorer => (only ??= createExplorer(() => new Worker(new URL("./worker.js", import.meta.url), { type: "module" }), inBrowser));
export const useSearch = (): Search => useSyncExternalStore(getExplorer().subscribe, getExplorer().getState, getExplorer().getState);
