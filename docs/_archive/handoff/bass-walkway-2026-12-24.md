# BASS: música y rutas originales, y bloque 3a (pasarela)

Registro principal: [bass-full-progress.md](../../handoff/bass-full-progress.md). Fecha: 2026-12-24.
Anterior: [bass-machine-furnace-2026-12-24.md](bass-machine-furnace-2026-12-24.md).

## Ajustes sobre los bloques 1 y 2

**Música.** El registro anterior decía que la pista de Reich sonaba una vez: era falso, no llegaba a sonar.
`attachAudioSystem` no escuchaba `audio:musicRequested`. Corregido. Ahora cada sala declara su música con variantes
por estado (`music.variants`), en `bass-opening/music.ts`:

| Dónde | Pista (banco-canción) | Guion |
|---|---|---|
| Pasarela y nave | 1-2 | arranque, 4225 |
| Taller, y fuera mientras Hobbins arregla la alarma | 1-3 | 4165, 4257 |
| Reich (desde «Supongo que tú eres...») y escalera vigilada | 1-4, sin bucle | 4213, 4105 |
| Pantallas 6, 7 y 8 | 2-3 | 40 |
| Horno, al volver desde la pasarela | silencio | 41 (`fnEnterSection(0)` la detiene) |

El silencio tras la pista 4 **es del original**: `musicbase.cpp` la tiene entre las que no se repiten.
El adaptador web ignoraba `loop: false` y podía dejar sonando la pista intermedia de dos cambios seguidos: corregido.

**Transportador.** Sigue los tramos de `AutoRoute` sobre las rejillas 60000 + pantalla, calculados con `routes.mjs`:
sube antes de ir a la izquierda y baja un escalón a mitad de la planta 0. Si suena la alarma al entrar en la nave,
espera en (88, 112), como `LIFT_WAIT` 4167. No se reproducen los fotogramas de giro (uno por esquina) ni las
esperas por choque con otros personajes.

## Bloque 3a: recorrido jugable

1. La puerta del horno lleva a la pantalla 6. Foster sube la escalera y Joey llega volando (guion 40, 8195).
2. Se puede volver al horno (guion 41); Joey se queda arriba.
3. Pantalla 7: letrero, ascensor, ranura (con la tarjeta de Reich: no funciona), terminal de LINC y cable suelto.
4. Pantalla 8: restos del helicóptero y conversación completa con el vigilante (8460).
5. Conversación de Joey en este nivel (8464): barandilla, ascensor y análisis. El resto de preguntas depende de
   zonas sin montar.

**Límites:** las salidas a las pantallas 5, 9 y 12 y el uso de la tarjeta en el terminal emiten `BASS_PENDING`, que la
interfaz muestra como aviso breve sin cortar la partida. Ya no hay panel final en `/demos/bass`.

El aviso «Empezar en la sección 2...» del guion 41 (28701-28703) es de depuración: solo sale si nunca se ha mirado la
ranura, y sin eso no se sale del horno. No se incluye.

## Dónde está

- `bass-full/walkway.ts` (escenas, escaleras, conversaciones), `walkwayVisuals.ts`, `industry.json`.
- Herramientas nuevas fuera de git: `industry-actors.mjs`, `routes.mjs` (autoroute), `music-calls.mjs` (llamadas a
  música de todos los guiones). Las pantallas 5-8 están en el banco 2 (`"section": 2`); los números de lista por
  encima de 32767 llevan un bit de marca (`& 0x7FFF`).

## Pendiente

- Pantallas 5 y 18 (Skorl, sala de vapor), 12-15 (fábrica, Anita y Lamb), 9 (vestíbulo) y terminal de LINC (101).
- Cable y ascensor: necesitan a Joey soldador y `lift_power`.

## Fallos del motor corregidos al revisar capturas

- `PixelArtCharacters` medía una sola vez los NPC de escala fija: si se montaban antes de encuadrar la cámara (sala
  inicial o partida cargada) quedaban gigantes. Ahora repite la medida si cambian la cámara o el tamaño.
- Los píxeles vacíos del lienzo de un personaje escribían profundidad y borraban al de detrás (Foster sin cuerpo con
  Joey delante). `CharacterSprite` los descarta con `alphaTest`.
- Las salidas originales de 300 px de alto se recortan a la pantalla en `importedRoom`; si no, el clic no llegaba.

## Validación

Tests: core 947, renderer 341, demo 387. Typecheck, lint (cuatro avisos previos) y build correctos. Smoke
`BASS_FULL=1` dos veces seguidas en producción, con las pistas que reproduce el navegador comprobadas, y smoke del
comienzo. Sprites revisados en capturas; sin comparación visual con el original.
