/**
 * The scope of a game: its stores, its registries and its runtime. There is a common one, the usual, and each game created with `createGameRuntime({
 * isolated: true })` has its own: that is how several fit on a page.
 *
 * Whatever reads state "of the game" (`useSceneStore.getState()`, `getGameRuntime()`…) reads the one of the current scope. Whoever comes in from
 * outside (a timer, a frame, an event, what follows an `await`) says first which one it is in, with `inGame` or `enterGame`. Without isolated games,
 * everything happens in the common one and none of this shows.
 */
export interface GameScope {
  /** What each part of the engine keeps in this scope, created the first time it is asked for. */
  readonly slots: Map<object, unknown>;
}

const SHARED: GameScope = { slots: new Map() };
let current = SHARED;
/** Which one to go back to at the end: the common one, except while an event of a game is being handed out (`holdGame`). */
let base = SHARED;

export const createGameScope = (): GameScope => ({ slots: new Map() });
/** The current scope. */
export const currentGame = (): GameScope => current;
/** The common one: that of a page with a single game. */
export const sharedGame = (): GameScope => SHARED;

/** Runs `fn` in a scope and goes back to the one before. */
export function inGame<T>(scope: GameScope, fn: () => T): T {
  const before = current;
  current = scope;
  try { return fn(); } finally { current = before; }
}

/** Enters a scope until whatever is running right now is over (for what follows an `await`, which cannot be wrapped). */
export function enterGame(scope: GameScope): void {
  if (current === scope) return;
  current = scope;
  if (scope !== base) queueMicrotask(() => { if (current === scope) current = base; });
}

/**
 * Enters a scope until the browser's next task. For an event: microtasks run between one listener and the next, and `enterGame` would already have
 * left.
 */
export function holdGame(scope: GameScope): void {
  current = base = scope;
  if (scope !== SHARED) setTimeout(() => { if (base !== scope) return; base = SHARED; if (current === scope) current = SHARED; }, 0);
}

/** `fn`, always in the scope where it was created: to hand it to a timer, a listener or a promise. */
export function bindGame<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const scope = current;
  return (...args) => inGame(scope, () => fn(...args));
}

/** One value per scope. `init` creates each of them. */
export function scoped<T>(init: () => T): { get(): T; set(value: T): void; in(scope: GameScope): T } {
  const key = {};
  const read = (scope: GameScope): T => {
    if (!scope.slots.has(key)) scope.slots.set(key, init());
    return scope.slots.get(key) as T;
  };
  return { get: () => read(current), set: (value) => { current.slots.set(key, value); }, in: read };
}

/** One `Map` per scope, used as if it were a single one. */
export function scopedMap<K, V>(): Map<K, V> {
  const maps = scoped(() => new Map<K, V>());
  return new Proxy(new Map<K, V>(), {
    get(_, name) {
      const map = maps.get(), value = Reflect.get(map, name, map) as unknown;
      return typeof value === "function" ? value.bind(map) : value;
    },
  });
}
