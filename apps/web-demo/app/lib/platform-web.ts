/**
 * platform-web: how the demo talks to the web.
 *
 * It defines ports (interfaces) for what the web platform can do: storage, routing, clipboard, network, timers and the browser's environment.
 *
 * The runtime uses these ports instead of calling web APIs directly (localStorage, navigator.clipboard, fetch, etc.), which allows:
 * - a safe fallback in SSR/environments without window;
 * - replacing adapters in tests without mocking globals;
 * - reaching other platforms without changing the engine.
 *
 * Use:
 * ```ts
 * import { localStorageAdapter, browserClipboardAdapter } from "@/lib/platform-web";
 * ```
 */

// ---------------------------------------------------------------------------
// StoragePort: key/value storage
// ---------------------------------------------------------------------------

/** Persistent storage port (key/value). */
export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Adapter that delegates to localStorage with a safe fallback for SSR. It does not throw in environments without window (Node.js, Edge runtime). */
export class LocalStorageAdapter implements StoragePort {
  private get store(): Storage | null {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }

  getItem(key: string): string | null {
    return this.store?.getItem(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store?.setItem(key, value);
  }

  removeItem(key: string): void {
    this.store?.removeItem(key);
  }
}

/** localStorage adapter, ready to use. */
export const localStorageAdapter: StoragePort = new LocalStorageAdapter();

/** Noop adapter, for tests or environments without storage. */
export class NoopStorageAdapter implements StoragePort {
  private readonly _data = new Map<string, string>();
  getItem(key: string): string | null {
    return this._data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this._data.set(key, value);
  }
  removeItem(key: string): void {
    this._data.delete(key);
  }
}

// ---------------------------------------------------------------------------
// ClipboardPort – portapapeles
// ---------------------------------------------------------------------------

/** Port for writing to the clipboard. */
export interface ClipboardPort {
  writeText(text: string): Promise<void>;
}

/** Adapter that delegates to navigator.clipboard. It fails silently if the API is not available (SSR, iframes without permission). */
export class BrowserClipboardAdapter implements ClipboardPort {
  async writeText(text: string): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    await navigator.clipboard.writeText(text);
  }
}

/** The browser's clipboard adapter, ready to use. */
export const browserClipboardAdapter: ClipboardPort =
  new BrowserClipboardAdapter();

// ---------------------------------------------------------------------------
// RoutingPort: navigation
// ---------------------------------------------------------------------------

/** Port for going from one route to another. */
export interface RoutingPort {
  navigate(path: string): void;
  getCurrentPath(): string;
}

/** Adapter that delegates to window.location (only on the client). */
export class BrowserRoutingAdapter implements RoutingPort {
  navigate(path: string): void {
    if (typeof window === "undefined") return;
    window.location.href = path;
  }

  getCurrentPath(): string {
    if (typeof window === "undefined") return "/";
    return window.location.pathname;
  }
}

/** The browser's routing adapter, ready to use. */
export const browserRoutingAdapter: RoutingPort = new BrowserRoutingAdapter();

// ---------------------------------------------------------------------------
// NetworkPort: network requests
// ---------------------------------------------------------------------------

/** Options of a network request. */
export type NetworkRequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  headers?: Record<string, string>;
  body?: string;
};

/** Normalised response of a network request. */
export type NetworkResponse<T = unknown> = {
  ok: boolean;
  status: number;
  data: T | null;
};

/** Network port for HTTP requests. */
export interface NetworkPort {
  request<T = unknown>(
    url: string,
    options?: NetworkRequestOptions,
  ): Promise<NetworkResponse<T>>;
}

/** Adapter that delegates to fetch. */
export class FetchNetworkAdapter implements NetworkPort {
  async request<T = unknown>(
    url: string,
    options: NetworkRequestOptions = {},
  ): Promise<NetworkResponse<T>> {
    try {
      const response = await fetch(url, {
        method: options.method ?? "GET",
        headers: options.headers,
        body: options.body,
      });

      let data: T | null = null;
      try {
        data = (await response.json()) as T;
      } catch {
        data = null;
      }

      return { ok: response.ok, status: response.status, data };
    } catch {
      return { ok: false, status: 0, data: null };
    }
  }
}

/** Network adapter, ready to use. */
export const fetchNetworkAdapter: NetworkPort = new FetchNetworkAdapter();

// ---------------------------------------------------------------------------
// TimerPort – temporizadores
// ---------------------------------------------------------------------------

export type TimerHandle = ReturnType<typeof globalThis.setTimeout>;

/** Port for timers (timeout/interval), without depending on window. */
export interface TimerPort {
  setTimeout(callback: () => void, delayMs?: number): TimerHandle;
  clearTimeout(handle: TimerHandle | null | undefined): void;
  setInterval(callback: () => void, delayMs?: number): TimerHandle;
  clearInterval(handle: TimerHandle | null | undefined): void;
}

/** Timer adapter over globalThis, for SSR/client. */
export class BrowserTimerAdapter implements TimerPort {
  setTimeout(callback: () => void, delayMs?: number): TimerHandle {
    return globalThis.setTimeout(callback, delayMs);
  }

  clearTimeout(handle: TimerHandle | null | undefined): void {
    if (handle == null) return;
    globalThis.clearTimeout(handle);
  }

  setInterval(callback: () => void, delayMs?: number): TimerHandle {
    return globalThis.setInterval(callback, delayMs);
  }

  clearInterval(handle: TimerHandle | null | undefined): void {
    if (handle == null) return;
    globalThis.clearInterval(handle);
  }
}

/** Timer adapter, ready to use. */
export const browserTimerAdapter: TimerPort = new BrowserTimerAdapter();

// ---------------------------------------------------------------------------
// EnvironmentPort: environment APIs (DOM, media, RAF, events)
// ---------------------------------------------------------------------------

export type AnimationFrameHandle = number;

export type EnvironmentMediaQuery = {
  matches: boolean;
  subscribe: (listener: (matches: boolean) => void) => () => void;
};

/** Port for what the browser's environment can do. */
export interface EnvironmentPort {
  matchMedia(query: string): EnvironmentMediaQuery;
  getInnerHeight(fallback?: number): number;
  requestAnimationFrame(callback: () => void): AnimationFrameHandle;
  cancelAnimationFrame(handle: AnimationFrameHandle | null | undefined): void;
  addWindowEventListener(
    eventName: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): () => void;
  addDocumentEventListener(
    eventName: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): () => void;
  mountStyleTag(
    attributeName: string,
    attributeValue: string,
    cssText: string,
  ): () => void;
}

/** Environment adapter with a safe fallback for SSR. */
export class BrowserEnvironmentAdapter implements EnvironmentPort {
  matchMedia(query: string): EnvironmentMediaQuery {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return {
        matches: false,
        subscribe: () => () => {},
      };
    }

    const mediaQuery = window.matchMedia(query);
    return {
      matches: mediaQuery.matches,
      subscribe: (listener) => {
        const onChange = (event: MediaQueryListEvent) => {
          listener(event.matches);
        };
        mediaQuery.addEventListener("change", onChange);
        return () => {
          mediaQuery.removeEventListener("change", onChange);
        };
      },
    };
  }

  getInnerHeight(fallback = 800): number {
    if (typeof window === "undefined") return fallback;
    return window.innerHeight;
  }

  requestAnimationFrame(callback: () => void): AnimationFrameHandle {
    if (typeof window === "undefined") {
      return Number(globalThis.setTimeout(callback, 16));
    }
    return window.requestAnimationFrame(callback);
  }

  cancelAnimationFrame(handle: AnimationFrameHandle | null | undefined): void {
    if (handle == null) return;
    if (typeof window === "undefined") {
      globalThis.clearTimeout(handle);
      return;
    }
    window.cancelAnimationFrame(handle);
  }

  addWindowEventListener(
    eventName: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): () => void {
    if (typeof window === "undefined") return () => {};
    window.addEventListener(eventName, listener, options);
    return () => {
      window.removeEventListener(eventName, listener, options);
    };
  }

  addDocumentEventListener(
    eventName: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): () => void {
    if (typeof document === "undefined") return () => {};
    document.addEventListener(eventName, listener, options);
    return () => {
      document.removeEventListener(eventName, listener, options);
    };
  }

  mountStyleTag(
    attributeName: string,
    attributeValue: string,
    cssText: string,
  ): () => void {
    if (typeof document === "undefined") return () => {};
    const styleEl = document.createElement("style");
    styleEl.setAttribute(attributeName, attributeValue);
    styleEl.innerHTML = cssText;
    document.head.appendChild(styleEl);
    return () => {
      styleEl.remove();
    };
  }
}

/** The browser's environment adapter, ready to use. */
export const browserEnvironmentAdapter: EnvironmentPort =
  new BrowserEnvironmentAdapter();

// ---------------------------------------------------------------------------
// Barrel: the whole platform, ready to use
// ---------------------------------------------------------------------------

/** The default set of web adapters. Use it on the client. */
export const webPlatform = {
  storage: localStorageAdapter,
  clipboard: browserClipboardAdapter,
  routing: browserRoutingAdapter,
  network: fetchNetworkAdapter,
  timer: browserTimerAdapter,
  env: browserEnvironmentAdapter,
} as const;

export type WebPlatform = typeof webPlatform;

// ---------------------------------------------------------------------------
// Audio adapters (re-exported from platform-web-audio)
// ---------------------------------------------------------------------------

export {
  webAudioAdapter,
  WebAudioAdapter,
  bindAudioPersistence,
} from "./platform-web-audio";

// ---------------------------------------------------------------------------
// i18n adapter (re-exported from platform-web-i18n)
// ---------------------------------------------------------------------------

export {
  WebI18nAdapter,
  createWebI18nAdapter,
  bindI18nPersistence,
  DEFAULT_I18N_STORAGE_KEY,
  type WebI18nAdapterOptions,
} from "./platform-web-i18n";
