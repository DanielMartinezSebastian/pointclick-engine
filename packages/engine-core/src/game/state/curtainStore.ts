import { create } from "./createStore";

/** Cómo se pasa de una escena a otra: `cut`, de golpe (el último fotograma aguanta hasta que la nueva está entera), o `fade`, por negro. */
export type SceneTransitionKind = "cut" | "fade";

/** Lo que tarda un fundido si no se dice (ms), en cada sentido. */
export const FADE_MS = 350;

/**
 * curtainStore — el telón entre escenas, cuando lo lleva un guion (acciones `cover` y `uncover`).
 *
 * El guion pide cerrar o abrir y espera; el renderer lo pinta y avisa con `settle` al terminar. Sin nadie que lo pinte
 * (`attached`), se cumple al instante: un recorrido sin pantalla no se queda esperando.
 */
export type CurtainStoreState = {
  phase: "open" | "closing" | "closed" | "opening";
  kind: SceneTransitionKind;
  ms: number;
  /** Hay un renderer que lo pinta. */
  attached: boolean;
  /** Dice si el guion que lo cerró se ha cancelado: entonces nadie más lo abriría. */
  abandoned: (() => boolean) | null;
  close: (kind: SceneTransitionKind, ms?: number, abandoned?: () => boolean) => void;
  open: () => void;
  /** El renderer ha terminado de cerrarlo o de abrirlo. */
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
    // Si se va quien lo pintaba, lo que estuviera a medias se da por hecho.
    if (!attached) get().settle();
  },
}));

/** Lee el telón sin React. */
export function getCurtainState() {
  return useCurtainStore.getState();
}
