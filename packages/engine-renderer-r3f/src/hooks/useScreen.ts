"use client";

import { useCallback, useEffect, useSyncExternalStore, type RefObject } from "react";
import type { AudioSettings, CommonSettings, GameSettings, Preferences } from "@pointclick-engine/engine-core";

/** Las preferencias de `createPreferences`; en el servidor y al hidratar, los valores por defecto. */
export function usePreferences<T extends object>(preferences: Preferences<T>): Readonly<T> {
  return useSyncExternalStore(preferences.subscribe, preferences.get, () => preferences.defaults);
}

/** Los idiomas de quien juega, de más a menos: para `preferred` de `createGameSettings`. */
export const webLanguages = (): readonly string[] => (typeof navigator === "undefined" ? [] : navigator.languages);

/**
 * Los ajustes de `createGameSettings`, al día: los valores, el idioma y los volúmenes. Al montarse recupera lo guardado. En el servidor y al
 * hidratar, los valores por defecto y el primer idioma.
 */
export function useGameSettings<T extends object, L extends string>(settings: GameSettings<T, L>): Readonly<Omit<T & CommonSettings, "language">> & { language: L; volumes: AudioSettings } {
  const values = useSyncExternalStore(settings.subscribe, settings.get, () => settings.defaults);
  const language = useSyncExternalStore(settings.subscribe, settings.language, () => settings.languages[0]!.id);
  const volumes = useSyncExternalStore(settings.volumes.subscribe, settings.volumes.getState, settings.volumes.getState);
  useEffect(settings.start, [settings]);
  return { ...values, language, volumes };
}

/** Si se cumple una consulta de CSS, y sigue los cambios. En el servidor, no. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((changed: () => void) => {
    const media = matchMedia(query);
    media.addEventListener("change", changed);
    return () => media.removeEventListener("change", changed);
  }, [query]);
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
}

/** Un dispositivo que se maneja con el dedo. */
export const TOUCH_SCREEN = "(pointer: coarse)";
/** Un móvil tumbado: sobra ancho y falta alto, así que lo normal es llenar la pantalla en vez de ver la sala entera. */
export const LYING_PHONE = "(pointer: coarse) and (orientation: landscape) and (max-height: 500px)";

const onFullscreen = (changed: () => void) => { document.addEventListener("fullscreenchange", changed); return () => document.removeEventListener("fullscreenchange", changed); };
const never = () => () => {};
type KeyboardLock = { keyboard?: { lock?: (keys: string[]) => Promise<void>; unlock?: () => void } };

export interface Fullscreen {
  /** El navegador deja (en un iPhone, no: ahí no se ofrece). */
  can: boolean;
  on: boolean;
  /** Entra o sale. Si el navegador no quiere, se queda como estaba. */
  toggle: () => Promise<void>;
}

/**
 * Pantalla completa de un elemento, que ha de tener dentro también los menús y el puntero; sin `target`, el `<main>` de la página.
 * Donde se puede, Escape sigue siendo del juego (menú, saltar escena) y para salir se mantiene pulsada.
 */
export function useFullscreen(target?: RefObject<HTMLElement | null>): Fullscreen {
  const on = useSyncExternalStore(onFullscreen, () => document.fullscreenElement !== null, () => false), can = useSyncExternalStore(never, () => Boolean(document.fullscreenEnabled), () => false);
  const toggle = useCallback(async () => {
    const { keyboard } = navigator as Navigator & KeyboardLock;
    try {
      if (document.fullscreenElement) { keyboard?.unlock?.(); await document.exitFullscreen(); return; }
      await (target?.current ?? document.querySelector("main") ?? document.documentElement).requestFullscreen({ navigationUI: "hide" });
      await keyboard?.lock?.(["Escape"]);
    } catch { /* el navegador no quiere */ }
  }, [target]);
  return { can, on, toggle };
}
