import { create } from "./createStore";

/** How to go from one scene to another: `cut`, at once (the last frame holds until the new one is complete), or `fade`, through black. */
export type SceneTransitionKind = "cut" | "fade";

/** How long a fade takes if not said (ms), each way. */
export const FADE_MS = 350;

/**
 * curtainStore: the curtain between scenes, when a script handles it (actions `cover` and `uncover`).
 *
 * The script asks for it to close or open and waits; the renderer paints it and calls `settle` when it is done. With nobody to paint it (`attached`),
 * it is done at once: a run without a screen does not stay waiting.
 */
export type CurtainStoreState = {
  phase: "open" | "closing" | "closed" | "opening";
  kind: SceneTransitionKind;
  ms: number;
  /** There is a renderer that paints it. */
  attached: boolean;
  /** Tells whether the script that closed it has been cancelled: nobody else would open it then. */
  abandoned: (() => boolean) | null;
  close: (kind: SceneTransitionKind, ms?: number, abandoned?: () => boolean) => void;
  open: () => void;
  /** The renderer has finished closing or opening it. */
  settle: () => void;
  attach: (attached: boolean) => void;
};

export const useCurtainStore = create<CurtainStoreState>((set, get) => ({
  phase: "open",
  kind: "fade",
  ms: FADE_MS,
  attached: false,
  abandoned: null,
  close: (kind, ms = FADE_MS, abandoned = undefined) => {
    if (get().phase === "closed") return set({ kind, ms, abandoned: abandoned ?? null });
    set({ phase: get().attached ? "closing" : "closed", kind, ms, abandoned: abandoned ?? null });
  },
  open: () => {
    if (get().phase === "open") return;
    set({ phase: get().attached ? "opening" : "open", abandoned: null });
  },
  settle: () => {
    const { phase } = get();
    if (phase === "closing") set({ phase: "closed" });
    else if (phase === "opening") set({ phase: "open" });
  },
  attach: (attached) => {
    set({ attached });
    // If whoever was painting it leaves, anything halfway is taken as done.
    if (!attached) get().settle();
  },
}));

/** Reads the curtain without React. */
export function getCurtainState() {
  return useCurtainStore.getState();
}
