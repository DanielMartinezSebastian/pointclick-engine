// What was saved in the editor for this game, before it begins: a small file beside its pictures.
import { useState } from "react";
import { readWork, type GameWork } from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../game";

/** `null`: there is nothing, or it could not be read, and the game goes on as it was written. */
export async function loadGameWork(url: string): Promise<GameWork | null> {
  try {
    // It keeps its name when it changes.
    const answer = await fetch(url, { cache: "no-cache" }); if (!answer.ok) return null;
    const work = readWork(await answer.json()); if (!work) console.warn(`[work] ${url} is not what an editor saves: the game goes on without it.`); return work;
  } catch (error) { console.warn(`[work] ${url} could not be read: the game goes on without it.`, error); return null; }
}
/** To begin the game with it: `undefined` while it arrives. `url: null`, there is nothing to wait for. */
export function useGameWork(url: string | null): GameWork | null | undefined {
  const [work, setWork] = useState<GameWork | null | undefined>(undefined);
  useEffect(() => { let gone = false; void (url === null ? Promise.resolve(null) : loadGameWork(url)).then((made) => { if (!gone) setWork(made); }); return () => { gone = true; }; }, [url]);
  return work;
}
