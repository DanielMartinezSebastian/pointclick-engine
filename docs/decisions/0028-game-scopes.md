# 0028-game-scopes

**Status**: accepted
**Date**: 2026-12-29

## Context

El estado del motor eran almacenes y registros de módulo: un juego por página (D9 del [ROADMAP](../ROADMAP-1.0.md)). Lo natural habría sido pasar el
juego por parámetro a todo, pero cientos de lecturas (`getWorldState()`, `useSceneStore`…), en el motor y en los juegos, no lo llevan.

## Decision

Cada juego tiene un **ámbito** con sus almacenes, registros y runtime (`gameScope.ts`). Hay uno común, el de siempre, y
`createGameRuntime({ isolated: true })` crea uno propio. Lo que lee estado lee el del **ámbito en curso**, y quien entra desde fuera lo fija antes:

| Entrada | Quién la sitúa |
|---|---|
| Órdenes, eventos del bus y reloj | El runtime (`inGame`) |
| La continuación de un `await` de un guion | `env.enter` |
| Componentes, efectos y `useFrame` | Los hooks de `game.tsx`, por contexto de React |
| Eventos del navegador | Un oyente en captura, según el visor donde ocurren (`holdGame`) |
| Temporizadores y promesas del renderer | `bindGame` |

El teclado y el mando son del último juego que se ha tocado.

## Consequences

- ✅ **No rompe nada**: sin `isolated`, todo usa el ámbito común. Ninguna prueba anterior ha cambiado de resultado.
- ✅ Varios juegos con las mismas marcas, objetos y textos conviven (`/lab/several-games`, `npm run smoke:several-games`).
- ❌ En código propio, tras un `await` se vuelve al común: con juegos aislados hay que usar `runtime.inside(() => …)`.
- ❌ Un componente nuevo del renderer debe importar `useEffect`, `useLayoutEffect` y `useFrame` de `game.tsx`.
- El idioma elegido es de la página, no de cada juego; los diccionarios, de cada uno, con los comunes de respaldo.

## Alternatives considered

- **Pasar el juego por parámetro**: explícito, pero reescribe el motor y todos los juegos.
- **Un `iframe` por juego**: aísla sin tocar nada, y pierde lo que da ser una librería: hablar con la página y compartir descargas.
- **`AsyncLocalStorage`**: lo resolvería solo, y no existe en los navegadores.
