// The editor of the engine over your game: `npm run dev`, and add `?editor` to the address. Ctrl+S saves in `public/studio` (what the game loads) and in `studio` (to go on another day).
// Your code is never touched: what is done there goes over `content.ts`. None of this is in what you build.
import { editorAsked, useEditedGame, useGameWork, useStudioFromUrl } from "@pointclick-engine/engine-renderer-r3f/advanced";
import type { GameRuntime } from "@pointclick-engine/engine-core";

const DEVELOPING = import.meta.env.DEV;
/** Whether somebody is editing the game now. */
export const editing = DEVELOPING && editorAsked(window.location.search);

const bring = DEVELOPING ? () => import("@pointclick-engine/engine-studio") : () => Promise.reject(new Error("The editor is only there while developing."));
/** For `studio` of `<GameViewport>`. */
export function useEditor(runtime: GameRuntime | null, people: readonly { id: string; label: string }[] = []) {
  useEditedGame(runtime, { name: document.title, project: "/__studio", people }, editing);
  return useStudioFromUrl(bring, DEVELOPING);
}
/** What was saved in it, for `withWork`; `undefined` while it arrives. When editing, the editor puts it itself. */
export const useWork = () => useGameWork(editing ? null : `${import.meta.env.BASE_URL}studio/game.json`);
