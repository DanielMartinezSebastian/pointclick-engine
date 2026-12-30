# BASS bloque 3b: Skorl, planta motriz y vestíbulo

Registro principal: [bass-full-progress.md](../../handoff/bass-full-progress.md). Fecha: 2026-12-25.
Anterior: [bass-walkway-2026-12-24.md](bass-walkway-2026-12-24.md).

## Recorrido jugable

1. **Pantalla 5.** Skorl vigila la escalera de Seguridad. Tres conversaciones según lo ya hablado (`GUARD_SPEECH` 8458).
2. **Pantalla 18.** Gordon duerme en la silla y riñe a Foster si toca el panel (cuatro reacciones).
   - Aflojar con la llave las dos tuercas, pedir a Joey que pulse el botón derecho y pulsar el izquierdo mientras lo
     mantiene (40 ciclos, 3,2 s). El vapor revienta y Gordon sale a buscar a Hobbins.
   - Sin Gordon: sacar la bombilla del casquillo y usar el interruptor.
3. **Pantalla 9.** Gordon espera allí hasta que entra Foster, pregunta por Hobbins y vuelve a su silla.
   Norville y Sam conversan. La tarjeta de Reich en la ranura: Norville pide explicaciones (con la excusa de los
   cereales, dos veces) y, una vez aprobada, el siguiente uso mata a Foster.

**Adelantado, pero aún inalcanzable jugando** (la masilla sale de la fábrica; cubierto por tests): masilla en el casquillo,
explosión del armario, palancas, corriente del ascensor (`power.lift`) y la descarga mortal si no se cortó antes.

## Muertes y punto de vuelta

El contenido emite `bass.checkpoint` justo antes de una acción mortal; `BassOpening` guarda la partida en memoria
(`content.storage`, `game:save`) y «Reintentar» la carga (`BassGame resume`). Foster reaparece en la entrada de la sala.
La muerte de la escalera inicial no tiene punto de vuelta: sigue volviendo al título.

## Dónde está

- `bass-full/power.ts` (5 y 18, viaje de Gordon, `installBassPower`), `lobby.ts` (9), `powerVisuals.ts`, `power.json`.
- `GORDON_TRIP` guarda la etapa del viaje; se retoma al restaurar y tras hablar con Gordon por el camino.
- Herramientas nuevas fuera de git: `power-actors.mjs` (extractor) y `unroll.mjs` (desenrolla el bucle de un sonido).
  Las animaciones de hablar están en la tabla 188 (`fnSpeak`, tercer argumento).

## Diferencias conocidas

- El tercer chiste de Norville (`player_sound` = 3) depende de Lamb, en la fábrica: no está.
- Joey no entra en el vestíbulo, como en el original, pero espera en la pantalla 6 en vez de irse a la 7.
- La salida de detrás de Skorl (guion 45, vuelta a la planta 0) solo avisa de que no está montada.
- Los gestos al azar de Skorl usan la pausa media del original, no su tirada por ciclo.

## Pendiente (bloque 3c)

- Fábrica, 12-15: Anita, Lamb, capataz, soldador de Joey, masilla, llave y WD40.
- Terminal de LINC (101): arregla la tarjeta (`card_fix`, `card_status`). Cable y ascensor de la 7.

## Validación

Tests: core 947, renderer 341, demo 399. Typecheck, lint (cuatro avisos previos) y build correctos. Smoke `BASS_FULL=1`
dos veces seguidas en producción y smoke del comienzo. La explosión y las palancas se han visto en el navegador con una
página temporal, ya borrada. Sin comparación visual con el original.
