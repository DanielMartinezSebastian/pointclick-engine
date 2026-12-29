/**
 * El ámbito de un juego: sus almacenes, sus registros y su runtime. Hay uno común, el de siempre, y cada juego creado con
 * `createGameRuntime({ isolated: true })` tiene el suyo: así caben varios en una página.
 *
 * Lo que lee estado «del juego» (`useSceneStore.getState()`, `getGameRuntime()`…) lee el del ámbito en curso. Quien entra desde fuera
 * (un temporizador, un fotograma, un evento, la continuación de un `await`) dice antes en cuál está, con `inGame` o `enterGame`. Sin juegos
 * aislados, todo ocurre en el común y nada de esto se nota.
 */
export interface GameScope {
  /** Lo que guarda cada pieza del motor en este ámbito, creado la primera vez que se pide. */
  readonly slots: Map<object, unknown>;
}

const SHARED: GameScope = { slots: new Map() };
let current = SHARED;
/** A cuál se vuelve al acabar: el común, salvo mientras se reparte un evento de un juego (`holdGame`). */
let base = SHARED;

export const createGameScope = (): GameScope => ({ slots: new Map() });
/** El ámbito en curso. */
export const currentGame = (): GameScope => current;
/** El común: el de una página con un solo juego. */
export const sharedGame = (): GameScope => SHARED;

/** Ejecuta `fn` en un ámbito y vuelve al de antes. */
export function inGame<T>(scope: GameScope, fn: () => T): T {
  const before = current;
  current = scope;
  try { return fn(); } finally { current = before; }
}

/** Entra en un ámbito hasta que acabe lo que se está haciendo ahora mismo (para la continuación de un `await`, que no se puede envolver). */
export function enterGame(scope: GameScope): void {
  if (current === scope) return;
  current = scope;
  if (scope !== base) queueMicrotask(() => { if (current === scope) current = base; });
}

/**
 * Entra en un ámbito hasta la próxima tarea del navegador. Para un evento: entre un oyente y el siguiente corren microtareas, y `enterGame` ya
 * habría salido.
 */
export function holdGame(scope: GameScope): void {
  current = base = scope;
  if (scope !== SHARED) setTimeout(() => { if (base !== scope) return; base = SHARED; if (current === scope) current = SHARED; }, 0);
}

/** `fn`, siempre en el ámbito en que se ha creado: para darla a un temporizador, un oyente o una promesa. */
export function bindGame<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const scope = current;
  return (...args) => inGame(scope, () => fn(...args));
}

/** Un valor por ámbito. `init` crea el de cada uno. */
export function scoped<T>(init: () => T): { get(): T; set(value: T): void; in(scope: GameScope): T } {
  const key = {};
  const read = (scope: GameScope): T => {
    if (!scope.slots.has(key)) scope.slots.set(key, init());
    return scope.slots.get(key) as T;
  };
  return { get: () => read(current), set: (value) => { current.slots.set(key, value); }, in: read };
}

/** Un `Map` por ámbito, que se usa como si fuera uno. */
export function scopedMap<K, V>(): Map<K, V> {
  const maps = scoped(() => new Map<K, V>());
  return new Proxy(new Map<K, V>(), {
    get(_, name) {
      const map = maps.get(), value = Reflect.get(map, name, map) as unknown;
      return typeof value === "function" ? value.bind(map) : value;
    },
  });
}
