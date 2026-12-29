"use client";

import { useCallback, useEffect, useSyncExternalStore, type RefObject } from "react";
import type { AudioSettings, CommonSettings, GameSettings, Preferences } from "@pointclick-engine/engine-core";

/** The preferences of `createPreferences`; on the server and while hydrating, the defaults. */
export function usePreferences<T extends object>(preferences: Preferences<T>): Readonly<T> {
  return useSyncExternalStore(preferences.subscribe, preferences.get, () => preferences.defaults);
}

/** The player's languages, from most to least preferred: for `preferred` of `createGameSettings`. */
export const webLanguages = (): readonly string[] => (typeof navigator === "undefined" ? [] : navigator.languages);

/**
 * The settings of `createGameSettings`, up to date: the values, the language and the volumes. On mounting it brings back what was stored. On the
 * server and while hydrating, the defaults and the first language.
 */
export function useGameSettings<T extends object, L extends string>(settings: GameSettings<T, L>): Readonly<Omit<T & CommonSettings, "language">> & { language: L; volumes: AudioSettings } {
  const values = useSyncExternalStore(settings.subscribe, settings.get, () => settings.defaults);
  const language = useSyncExternalStore(settings.subscribe, settings.language, () => settings.languages[0]!.id);
  const volumes = useSyncExternalStore(settings.volumes.subscribe, settings.volumes.getState, settings.volumes.getState);
  useEffect(settings.start, [settings]);
  return { ...values, language, volumes };
}

/** Whether a CSS query matches, following its changes. Not on the server. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((changed: () => void) => {
    const media = matchMedia(query);
    media.addEventListener("change", changed);
    return () => media.removeEventListener("change", changed);
  }, [query]);
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
}

/** A device handled with a finger. */
export const TOUCH_SCREEN = "(pointer: coarse)";
/** A phone lying down: there is width to spare and height is missing, so the usual thing is to fill the screen instead of seeing the whole room. */
export const LYING_PHONE = "(pointer: coarse) and (orientation: landscape) and (max-height: 500px)";

const onFullscreen = (changed: () => void) => { document.addEventListener("fullscreenchange", changed); return () => document.removeEventListener("fullscreenchange", changed); };
const never = () => () => {};
type KeyboardLock = { keyboard?: { lock?: (keys: string[]) => Promise<void>; unlock?: () => void } };

export interface Fullscreen {
  /** The browser allows it (not on an iPhone: it is not offered there). */
  can: boolean;
  on: boolean;
  /** Enters or leaves. If the browser does not want to, it stays as it was. */
  toggle: () => Promise<void>;
}

/**
 * Full screen of an element, which has to hold the menus and the pointer too; without `target`, the `<main>` of the page. Where possible, Escape
 * still belongs to the game (menu, skipping a scene), and holding it down leaves.
 */
export function useFullscreen(target?: RefObject<HTMLElement | null>): Fullscreen {
  const on = useSyncExternalStore(onFullscreen, () => document.fullscreenElement !== null, () => false), can = useSyncExternalStore(never, () => Boolean(document.fullscreenEnabled), () => false);
  const toggle = useCallback(async () => {
    const { keyboard } = navigator as Navigator & KeyboardLock;
    try {
      if (document.fullscreenElement) { keyboard?.unlock?.(); await document.exitFullscreen(); return; }
      await (target?.current ?? document.querySelector("main") ?? document.documentElement).requestFullscreen({ navigationUI: "hide" });
      await keyboard?.lock?.(["Escape"]);
    } catch { /* the browser does not want to */ }
  }, [target]);
  return { can, on, toggle };
}
