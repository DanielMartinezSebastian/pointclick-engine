import { create } from "./createStore";

/**
 * dialogStore — estado del diálogo/speech bubble activo.
 *
 * Destino por defecto de `dialog:trigger`/`dialog:dismiss` cuando el runtime
 * no recibe `dialogAdapter`. Misma forma que el store de la demo.
 */
export type DialogStoreState = {
  text: string;
  key: string | undefined;
  /** Quien habla (opcional; solo lo fija el secuenciador de guiones). */
  speaker?: string;
  /** Nombre de su grabación (el renderer la busca en sus voces). */
  voice?: string;
  /** Lo que dura si no se oye (ms); sin él, según su texto. */
  ms?: number;
  visible: boolean;
  /** Incrementado en cada `show()` para forzar re-animación del speech bubble. */
  triggerCount: number;
  show: (text: string, key?: string, speaker?: string, line?: { voice?: string; ms?: number }) => void;
  dismiss: () => void;
};

export const useDialogStore = create<DialogStoreState>((set) => ({
  text: "",
  key: undefined,
  visible: false,
  triggerCount: 0,
  show: (text, key, speaker, line) =>
    set((s) => ({
      text,
      key,
      speaker,
      voice: line?.voice,
      ms: line?.ms,
      visible: true,
      triggerCount: s.triggerCount + 1,
    })),
  dismiss: () => set({ visible: false }),
}));

/** Lee el estado del diálogo sin React. */
export function getDialogState() {
  return useDialogStore.getState();
}
