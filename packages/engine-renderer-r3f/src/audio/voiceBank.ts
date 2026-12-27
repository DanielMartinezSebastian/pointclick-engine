import { audioSource } from "./preloadAudio";

/** Índice de un banco: por bloque, su archivo y las frases que lleva, en orden, con lo que ocupa cada una (bytes). */
export type VoiceBankIndex = Record<string, readonly [file: string, lines: readonly (readonly [id: number, bytes: number])[]]>;

export interface VoiceBank {
  /** Hay voz para esa frase (falso hasta que llega el índice). */
  has(id: number): boolean;
  /** Archivos donde están esas frases, sin repetir y en su orden: para adelantarlos con `preloadAudio` o `sceneAhead`. */
  urls(ids: readonly number[]): string[];
  /** La grabación de una frase; null si no la hay o no se ha podido descargar. */
  line(id: number): Promise<Blob | null>;
  /** El índice ha llegado (o ha fallado: entonces no hay voces). */
  ready: Promise<void>;
}

/**
 * Voces de un juego en unos pocos archivos: cada uno junta las frases seguidas, que suelen ser de la misma
 * conversación. Una aventura tiene miles, y pedirlas de una en una retrasaría cada respuesta.
 */
export function createVoiceBank(indexUrl: string, type = "audio/mpeg"): VoiceBank {
  const folder = indexUrl.slice(0, indexUrl.lastIndexOf("/") + 1);
  const lines = new Map<number, { url: string; start: number; end: number }>();
  const blocks = new Map<string, Promise<ArrayBuffer | null>>();
  const ready = fetch(indexUrl)
    .then((response) => (response.ok ? response.json() : {}))
    .then((index: VoiceBankIndex) => {
      for (const [file, list] of Object.values(index)) {
        let at = 0;
        for (const [id, bytes] of list) lines.set(id, { url: folder + file, start: at, end: (at += bytes) });
      }
    })
    .catch(() => undefined);
  const block = (url: string) => {
    let data = blocks.get(url);
    if (!data) {
      data = fetch(audioSource(url)).then((response) => (response.ok ? response.arrayBuffer() : null)).catch(() => null);
      blocks.set(url, data);
      // Un fallo de red no deja muda la conversación entera: la próxima frase lo vuelve a intentar.
      void data.then((bytes) => { if (!bytes) blocks.delete(url); });
    }
    return data;
  };
  return {
    has: (id) => lines.has(id),
    urls: (ids) => [...new Set(ids.flatMap((id) => lines.get(id)?.url ?? []))],
    async line(id) {
      const entry = lines.get(id), bytes = entry && await block(entry.url);
      return bytes && bytes.byteLength >= entry.end ? new Blob([bytes.slice(entry.start, entry.end)], { type }) : null;
    },
    ready,
  };
}
