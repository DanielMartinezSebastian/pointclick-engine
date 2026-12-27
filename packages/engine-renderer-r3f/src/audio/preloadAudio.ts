/** Sonidos ya descargados: su dirección en memoria. */
const ready = new Map<string, string>();
const pending = new Map<string, Promise<void>>();

/** De dónde tocar `url`: la copia ya descargada o, si no la hay, la propia ruta. */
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
 * Descarga música y sonidos por adelantado, de dos en dos y en el orden dado, para no quitarle la red a lo que se ve.
 * Se oyen sin espera quien pida su dirección a `audioSource`. Al cortar `signal` no empieza ninguno más. Nunca rechaza.
 */
export async function preloadAudio(urls: readonly string[], signal?: AbortSignal): Promise<void> {
  if (typeof window === "undefined") return;
  const queue = [...new Set(urls)].filter((url) => !ready.has(url));
  const worker = async () => { while (queue.length && !signal?.aborted) await download(queue.shift()!); };
  await Promise.all([worker(), worker()]);
}
