"use client";

// De qué juego es cada componente. Con un solo juego en la página todo es del ámbito común y esto no hace nada; con varios
// (`createGameRuntime({ isolated: true })`), cada efecto, fotograma y evento se sitúa en el suyo antes de leer estado.
//
// Los componentes del renderer usan estos `useEffect`, `useLayoutEffect` y `useFrame` en vez de los originales. Lo que se da a un temporizador,
// una promesa o un oyente propio va con `bindGame`.
import { createContext, useContext, useEffect as reactEffect, useLayoutEffect as reactLayoutEffect, type DependencyList, type EffectCallback, type ReactNode } from "react";
import { useFrame as fiberFrame, type RenderCallback } from "@react-three/fiber";
import type { GameRuntime, GameScope } from "@pointclick-engine/engine-core";
import { holdGame, inGame, sharedGame } from "@pointclick-engine/engine-core/advanced";

export const GameContext = createContext<GameScope | null>(null);

/** El juego de este componente. */
export const useGameScope = (): GameScope => useContext(GameContext) ?? sharedGame();

/**
 * Los componentes de dentro son de este juego: sus almacenes (`useWorldStateStore`…) son los suyos. El visor ya lo hace para lo que lleva dentro;
 * hace falta para lo de fuera (un inventario al lado, un menú) y para quien usa `useGameViewportController`.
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
  // eslint-disable-next-line react-hooks/exhaustive-deps -- las dependencias son de quien llama; el ámbito de un componente no cambia
  reactEffect(within(scope, effect), deps);
}

export function useLayoutEffect(effect: EffectCallback, deps?: DependencyList): void {
  const scope = useGameScope();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- igual que `useEffect`
  reactLayoutEffect(within(scope, effect), deps);
}

export function useFrame(callback: RenderCallback, priority?: number): void {
  const scope = useGameScope();
  fiberFrame((state, delta, frame) => inGame(scope, () => callback(state, delta, frame)), priority);
}

/** La misma función, siempre en su juego. La envoltura de cada una es siempre la misma: no rompe la memoria de React. */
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
/** Los visores montados: a qué juego pertenece cada trozo de la página. */
const mounted = new Map<HTMLElement, GameScope>();
/** El último juego que se ha tocado: suyo es el teclado. */
let focused: GameScope | null = null;
const TYPES = ["pointerdown", "pointermove", "pointerup", "pointercancel", "pointerover", "pointerout", "click", "contextmenu", "dblclick", "wheel", "keydown", "keyup", "focusin", "focusout", "input", "change"] as const;

const ownerOf = (target: EventTarget | null): GameScope | null => {
  for (let node = target instanceof Node ? target : null; node; node = node.parentNode) { const scope = mounted.get(node as HTMLElement); if (scope) return scope; }
  return null;
};
/** Antes que nadie: mientras se reparte un evento, el ámbito en curso es el del juego donde ha ocurrido. */
const route = (event: Event) => {
  const owner = ownerOf(event.target);
  if (event.type === "pointerdown" && owner) focused = owner;
  const scope = owner ?? (event.type.startsWith("key") ? keyboardGame() : null);
  if (scope) holdGame(scope);
};
/** El juego que recibe el teclado: el último tocado o, si no se ha tocado ninguno, el primero. */
const keyboardGame = (): GameScope | null => (focused && [...mounted.values()].includes(focused) ? focused : [...mounted.values()][0] ?? null);

/** El visor de ese juego. */
export const keyboardRoot = (): { element: HTMLElement; scope: GameScope } | null => { const scope = keyboardGame(); for (const [element, owner] of mounted) if (owner === scope) return { element, scope: owner }; return null; };

/** Si las teclas (o el mando) son para este juego. Con uno solo, siempre. */
export const hasKeyboard = (scope: GameScope): boolean => new Set(mounted.values()).size < 2 || keyboardGame() === scope;

/** Declara que `element` es de un juego, mientras esté montado. */
export function claimEvents(element: HTMLElement, scope: GameScope): () => void {
  if (mounted.size === 0) for (const type of TYPES) window.addEventListener(type, route, true);
  mounted.set(element, scope);
  return () => {
    mounted.delete(element);
    if (mounted.size === 0) for (const type of TYPES) window.removeEventListener(type, route, true);
  };
}
