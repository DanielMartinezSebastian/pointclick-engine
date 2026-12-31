// Where a studio fits in the game: the renderer knows its shape, and never brings it.
import { useState, type ComponentType } from "react";
import { useEffect } from "../game";

export interface StudioProps {
  /** The scene that is seen. */
  sceneId: string;
}
/** What a studio puts over a game. */
export interface StudioModule {
  /** Inside the canvas, with the scene: the pieces that are being placed. */
  Scene?: ComponentType<StudioProps>;
  /** Over it, in HTML: the windows. */
  Page?: ComponentType<StudioProps>;
}

const ASKED = ["studio", "assets", "editor"] as const;
/** Whether it asks for the whole editor, with its bar: `?editor`. Pure. */
export const editorAsked = (search: string): boolean => { const value = new URLSearchParams(search).get("editor"); return value !== null && value !== "0"; };
/** Whether the address asks for the studio: `?studio`, `?assets` or `?editor`. Pure. */
export const studioAsked = (search: string): boolean => { const query = new URLSearchParams(search); return ASKED.some((name) => query.has(name) && query.get(name) !== "0"); };

/**
 * The studio, if the address asks for it, to pass on to `<GameViewport studio={…}>`; until it arrives, and when nobody asks, `null`. `load` brings it, so that it goes in a piece of its
 * own that nobody who plays downloads: `() => import("@pointclick-engine/engine-studio")`. `allowed: false`, never (a published game).
 */
export function useStudioFromUrl(load: () => Promise<StudioModule>, allowed = true): StudioModule | null {
  const [studio, setStudio] = useState<StudioModule | null>(null);
  useEffect(() => {
    if (!allowed || !studioAsked(window.location.search)) return;
    let gone = false;
    load().then((module) => { if (!gone) setStudio(module); }, (error) => console.error("[studio] it could not be loaded", error));
    return () => { gone = true; };
    // The loader is always the same one, however many times it is written.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed]);
  return studio;
}
