import { audioSource } from "./preloadAudio";

/** Index of a bank: for each block, its file and the phrases it holds, in order, with how much each one takes (bytes). */
export type VoiceBankIndex = Record<string, readonly [file: string, lines: readonly (readonly [id: number, bytes: number])[]]>;

export interface VoiceBank {
  /** There is a voice for that phrase (false until the index arrives). */
  has(id: number): boolean;
  /** Files where those phrases are, without repeating and in their order: to load them ahead with `preloadAudio` or `sceneAhead`. */
  urls(ids: readonly number[]): string[];
  /** The recording of a phrase; null if there is none or it could not be downloaded. */
  line(id: number): Promise<Blob | null>;
  /** The index has arrived (or failed: then there are no voices). */
  ready: Promise<void>;
}

/**
 * The voices of a game in a few files: each one holds consecutive phrases, which tend to belong to the same conversation. An adventure has thousands,
 * and asking for them one by one would delay every answer.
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
      // A network failure does not leave the whole conversation mute: the next phrase tries again.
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
