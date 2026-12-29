"use client";

// Which game each component belongs to. With a single game on the page everything is in the common scope and this does nothing; with several
// (`createGameRuntime({ isolated: true })`), each effect, frame and event steps into its own before reading state.
//
// The components of the renderer use these `useEffect`, `useLayoutEffect` and `useFrame` instead of the originals. Whatever is handed to a timer, a
// promise or a listener of your own goes through `bindGame`.
import { createContext, useContext, useEffect as reactEffect, useLayoutEffect as reactLayoutEffect, type DependencyList, type EffectCallback, type ReactNode } from "react";
import { useFrame as fiberFrame, type RenderCallback } from "@react-three/fiber";
import type { GameRuntime, GameScope } from "@pointclick-engine/engine-core";
import { holdGame, inGame, sharedGame } from "@pointclick-engine/engine-core/advanced";

export const GameContext = createContext<GameScope | null>(null);

/** The game of this component. */
export const useGameScope = (): GameScope => useContext(GameContext) ?? sharedGame();

/**
 * The components inside belong to this game: their stores (`useWorldStateStore`…) are its own. The viewport already does it for what it holds; it is
 * needed for what is outside (an inventory next to it, a menu) and for whoever uses `useGameViewportController`.
 */
export function GameProvider({ runtime, children }: { runtime: Pick<GameRuntime, "scope">; children: ReactNode }) {
  return <GameContext.Provider value={runtime.scope}>{children}</GameContext.Provider>;
}

const within = (scope: GameScope, effect: EffectCallback): EffectCallback => () => {
  const off = inGame(scope, effect);
  return off ? () => inGame(scope, off) : undefined;
};

export function useEffect(effect: EffectCallback, deps?: DependencyList): void {
  const scope = useGameScope();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the dependencies are the caller's; the scope of a component does not change
  reactEffect(within(scope, effect), deps);
}

export function useLayoutEffect(effect: EffectCallback, deps?: DependencyList): void {
  const scope = useGameScope();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- as in `useEffect`
  reactLayoutEffect(within(scope, effect), deps);
}

export function useFrame(callback: RenderCallback, priority?: number): void {
  const scope = useGameScope();
  fiberFrame((state, delta, frame) => inGame(scope, () => callback(state, delta, frame)), priority);
}

/** The same function, always in its game. The wrapper of each one is always the same: it does not break React's memoisation. */
const wrapped = new WeakMap<GameScope, WeakMap<object, unknown>>();
export function boundTo<T extends object>(scope: GameScope, api: T): T {
  if (scope === sharedGame()) return api;
  let mine = wrapped.get(scope);
  if (!mine) wrapped.set(scope, (mine = new WeakMap()));
  const known = mine;
  return Object.fromEntries(Object.entries(api).map(([name, value]) => {
    if (typeof value !== "function") return [name, value];
    if (!known.has(value)) known.set(value, (...args: unknown[]) => inGame(scope, () => (value as (...a: unknown[]) => unknown)(...args)));
    return [name, known.get(value)];
  })) as T;
}

// ── Eventos ──
/** The mounted viewports: which game each piece of the page belongs to. */
const mounted = new Map<HTMLElement, GameScope>();
/** The last game that was touched: the keyboard is its own. */
let focused: GameScope | null = null;
const TYPES = ["pointerdown", "pointermove", "pointerup", "pointercancel", "pointerover", "pointerout", "click", "contextmenu", "dblclick", "wheel", "keydown", "keyup", "focusin", "focusout", "input", "change"] as const;

const ownerOf = (target: EventTarget | null): GameScope | null => {
  for (let node = target instanceof Node ? target : null; node; node = node.parentNode) { const scope = mounted.get(node as HTMLElement); if (scope) return scope; }
  return null;
};
/** Before anyone else: while an event is handed out, the current scope is that of the game where it happened. */
const route = (event: Event) => {
  const owner = ownerOf(event.target);
  if (event.type === "pointerdown" && owner) focused = owner;
  const scope = owner ?? (event.type.startsWith("key") ? keyboardGame() : null);
  if (scope) holdGame(scope);
};
/** The game that gets the keyboard: the last one touched or, if none has been, the first. */
const keyboardGame = (): GameScope | null => (focused && [...mounted.values()].includes(focused) ? focused : [...mounted.values()][0] ?? null);

/** The viewport of that game. */
export const keyboardRoot = (): { element: HTMLElement; scope: GameScope } | null => { const scope = keyboardGame(); for (const [element, owner] of mounted) if (owner === scope) return { element, scope: owner }; return null; };

/** Whether the keys (or the gamepad) are for this game. With only one, always. */
export const hasKeyboard = (scope: GameScope): boolean => new Set(mounted.values()).size < 2 || keyboardGame() === scope;

/** Says that `element` belongs to a game, while it is mounted. */
export function claimEvents(element: HTMLElement, scope: GameScope): () => void {
  if (mounted.size === 0) for (const type of TYPES) window.addEventListener(type, route, true);
  mounted.set(element, scope);
  return () => {
    mounted.delete(element);
    if (mounted.size === 0) for (const type of TYPES) window.removeEventListener(type, route, true);
  };
}
