/** Sounds already downloaded: their address in memory. */
const ready = new Map<string, string>();
const pending = new Map<string, Promise<void>>();

/** Where to play `url` from: the copy already downloaded or, without one, the path itself. */
export const audioSource = (url: string): string => ready.get(url) ?? url;

function download(url: string): Promise<void> {
  let promise = pending.get(url);
  if (!promise) {
    promise = fetch(url)
      .then((response) => (response.ok ? response.blob() : null))
      .then((blob) => { if (blob) ready.set(url, URL.createObjectURL(blob)); else pending.delete(url); })
      .catch(() => { pending.delete(url); });
    pending.set(url, promise);
  }
  return promise;
}

/**
 * Downloads music and sounds ahead, two at a time and in the given order, so as not to take the network from what is seen. Whoever asks `audioSource`
 * for their address hears them without a wait. Once `signal` is aborted no more are started. Never rejects.
 */
export async function preloadAudio(urls: readonly string[], signal?: AbortSignal): Promise<void> {
  if (typeof window === "undefined") return;
  const queue = [...new Set(urls)].filter((url) => !ready.has(url));
  const worker = async () => { while (queue.length && !signal?.aborted) await download(queue.shift()!); };
  await Promise.all([worker(), worker()]);
}
