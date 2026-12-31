# Plan: un motor que los agentes de IA puedan usar solos

**Estado, 31-12-2026: aprobado por el owner. Hechas las piezas 1 a 7; la 8 (MCP), tras la 1.0.** Sale de [ai-autonomy.md](ai-autonomy.md) (la investigación), contrastado con el código.

## Avance

- **1 y 2**: `createAgent` (`observe`, `legalActions`, `act`), `seed` y `seededRandom`.
- **3 y 4**: `replay` y `explore`. El explorador encuentra solo la solución de *Mist Post* (128 estados, medio segundo) y de *La última luz* (77 estados, 73 ms), y ninguna tiene callejones sin salida. Las dos lo comprueban en sus pruebas, y con ellas la CI; `last-light/walkthrough.json` es su partida.
- **Límite del explorador**: no cuenta como estado distinto qué respuestas `once` se han gastado ya; si un juego dependiera de eso, podría no ver un callejón.
- **6**: `window.__pointclick` con `?agent` (`viewport/agentBridge.ts`), sobre el mismo `agentOver` que la partida sin pantalla; `?seed=`; y salidas e inventario en la capa accesible, que La última luz ya usa. `npm run smoke:agent` la juega entera en el navegador desde su `walkthrough.json`.
- **5**: `packages/engine-cli`, privado: `pointclick validate · play · walk · explore`. Lee el contenido en TypeScript tal cual, con `jiti`; se ha probado con *Mist Post* y con La última luz.
- **7**: en `window.__studio` (`?studio`), `snapshot()` da la imagen y dónde está todo en ella (piezas, lo que se toca, contorno del suelo y pies del jugador), y `compare()` cuánto ha cambiado y dónde. Con `view({ time: false })`, dos capturas iguales son idénticas.
- **8, adelantada**: `pointclick mcp <dirección>` abre el juego con su editor y da sus órdenes por MCP (`engine-cli/mcp.mjs`). Queda el JSON Schema de `GameContent`.

## La idea en una frase

Hoy un agente puede **escribir** una aventura y comprobarla con un test. Este plan le deja también **jugarla sin saber cómo se resuelve**, y decir si se puede terminar, sin navegador y en milisegundos.

## Qué cambia respecto a la investigación

Mirado en el código. Lo que ya existe abarata los puntos 1, 2 y 5.

| Decía | En realidad |
|---|---|
| La página no enseña nada a un agente | A medias. `accessible` en `GameViewport` ya pone un botón con nombre sobre cada cosa que se toca y lee en `aria-live` lo que se dice (`HotspotButtons.tsx`). Falta el estado, el inventario y las salidas, y que las demos lo usen: La última luz no lo hace |
| No hay acciones legales | Falta la lista entera, pero la pieza difícil está: `getAvailableVerbs` (`narrative/hotspots.ts`) ya resuelve verbos y condiciones, y `evaluateTransitionGate` las salidas |
| El azar no se puede fijar | En los guiones sí (`random` de `createGameRuntime`). Se escapan tres sitios: la frase al azar (`runtime/executors.ts:110`), `getRandomPhrase` y los NPC del renderer (`useNpcFollow.ts:93`). `createPlaythrough` no deja pasarlo |
| Los comandos fallan en silencio | Los desconocidos, sí. Los fallos de juego ya son eventos (`hotspot:noAction`, `item:combineFailed`, `inventory:pickupFailed`): un resultado se puede montar con ellos, sin tocar los 40 ejecutores |

Un límite que no salía: `createPlaythrough` usa los registros globales, así que hay **una partida viva por proceso**. El explorador tiene que volver atrás con `save`/`snapshot`, no abrir partidas en paralelo.

## Las piezas

Un solo formato de respuesta para todas (núcleo, línea de comandos, página, MCP y el `window.__studio` del estudio):

```ts
type Result<T> = { ok: true; value: T; events: AgentEvent[] } | { ok: false; error: { code: string; message: string; hint?: string } };
```

`code` es estable y se puede comparar; `message` y `hint` son para leer («no existe "barril"; aquí hay: barrel, door»).

| # | Pieza | Dónde | Tamaño | Rompe algo |
|---|---|---|---|---|
| **1** | **Observar y actuar.** `observe()`: sala, qué hay, salidas, inventario con nombres, conversación. `legalActions()`: lo que se puede hacer ahora, listo para pasarlo a `act()`, que devuelve `Result` con lo que se ha dicho y ha cambiado | `/testing`, sobre `createPlaythrough` | Mediano | No |
| **2** | **Todo repetible.** `seed` en `createPlaythrough` y en el runtime; los tres azares sueltos pasan por ahí. En la página, `?seed=` | core y renderer | Pequeño | No |
| **3** | **Partidas como dato.** `walkthrough.json`: acciones y lo que se espera. Una por demo, y las reproduce la CI | `/testing` y cada demo | Pequeño | No |
| **4** | **¿Se puede terminar?** `explore()`: prueba `legalActions()` desde cada estado y dice si se llega al final, qué objetos sobran y dónde se queda uno atascado, con la partida que lo demuestra | `/testing` | Grande | No |
| **5** | **Línea de comandos.** `pointclick validate · play · walk · explore`, una línea de JSON por respuesta | Paquete nuevo, `engine-cli` | Mediano | No |
| **6** | **La página.** `window.__pointclick` con las mismas funciones, solo con `?agent`; e inventario, salidas y conversación en la capa accesible | renderer, `/advanced` | Mediano | No |
| **7** | **Ver sin ojos.** Captura con datos: qué ocupa cada cosa, por dónde se pisa, dónde está el jugador; y diferencia con la anterior | renderer y `engine-studio` | Mediano | No |
| **8** | **MCP y JSON Schema.** Las funciones de 1–4 como herramientas; el esquema de `GameContent` sacado de los tipos | Paquete nuevo, `engine-mcp` | Mediano | No |

**La API pública no cambia**: todo entra por `/testing` o `/advanced`, así que el test que la bloquea sigue igual. `executeCommand` sigue sin devolver nada; quien quiere respuesta usa `act()`.

## Orden, y cuándo parar

1. **Piezas 1 y 2.** Es lo que da casi todo el valor. Se da por hecho cuando un agente que solo ve `observe()` y `legalActions()` termina *Mist Post* sin leer su código.
2. **Piezas 3 y 4.** Hecho cuando la CI juega cada demo desde su `walkthrough.json`, y `explore()` encuentra solo el final de *Mist Post* y de La última luz.
3. **Pieza 6**, a la vez que el paso 5 del [estudio](in-game-asset-studio.md): comparten formato, puerta y reglas.
4. **Piezas 5 y 7.**
5. **Pieza 8**, después de la 1.0, como ya decía el ROADMAP: con lo demás hecho, es una capa fina.

Se puede parar tras cualquier punto y lo hecho sirve por sí mismo.

## Con el estudio (`window.__studio`)

- El mismo `Result` y los mismos códigos de error.
- Dos objetos, no uno: `__pointclick` **juega** y `__studio` **edita**. Un agente que prueba no debe poder mover piezas.
- La captura de la pieza 7 es la misma que `snapshot()` del estudio: se escribe una vez, en `engine-studio`.

## Riesgos

| Riesgo | Qué se hace |
|---|---|
| **Destripar el juego**: la lista de acciones enseña soluciones | Dos miradas. La del jugador (por defecto) solo dice lo que se ve en pantalla; la completa, con banderas y condiciones, hay que pedirla |
| **El puente en un juego publicado** | Solo existe con `?agent`, el juego puede prohibirlo (`agent: false`) y no escribe nada en disco. Quien quiera hacer trampas ya puede con la consola del navegador |
| **El explorador no acaba nunca** | Los estados se comparan por sala, inventario y banderas; tiene tope de estados y de tiempo, y dice «no lo sé» en vez de «no se puede» |
| **Más superficie que cuidar** | Todo sobre `createPlaythrough`, que ya se prueba. Los paquetes nuevos no se publican hasta que se usen de verdad |
| **WebMCP cambia de nombre y de forma** | Fuera del plan. Con la pieza 6 hecha, son pocas líneas el día que se estabilice |

## Lo que decide el owner

1. **¿Se empieza por las piezas 1 y 2?** Propuesta: sí, antes de la 1.0; no tocan lo publicado.
2. **¿Los ports entran?** Propuesta: no. *BASS* y *Queen* siguen sin tocarse, y sus partidas ya están en sus tests.
3. **¿MCP después de la 1.0?** Propuesta: sí.
