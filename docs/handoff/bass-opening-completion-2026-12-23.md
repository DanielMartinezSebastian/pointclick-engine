# Cierre del comienzo de BASS para Claude

> **Cierre rectificado tras la revisión del usuario:** el recorrido estaba validado, pero faltaban
> objetos gráficos y la escala inferior era incorrecta. Consultar
> [bass-opening-scene-corrections-2026-12-23.md](bass-opening-scene-corrections-2026-12-23.md).
> Este documento no demuestra que las escenas reproduzcan todo el comienzo original.
> La continuación de los guiones está en [guardias y desenlaces](bass-opening-guards-2026-12-23.md).

Fecha: 2026-12-23. Continuación de `eeb840c`, `7a6a954`, `5eea47e`, `4f350f9`,
`4faf420` y `d511d10`. El último estaba marcado WIP y sin probar en navegador.

## Alcance terminado

`/demos/bass-opening`: título → introducción CD → pantallas 0–2 → reactivar a Joey →
final de la demo → reiniciar. No es el juego completo. También aparece en `/demos`.

Correcciones posteriores a esos commits:

- Encuadre del contenido: el importador da `frame: [320,192]` nativo, pero el fondo y
  las coordenadas del autor están ampliados 5×6. Ahora `sceneAuthoring` recibe 1600×1152.
- Suelo de la escalera inferior: incluye el punto getTo `(64,184)`. El corredor se conserva
  en el `rooms-opening.json` local del importador y en `rooms.json` regenerado.
- Cada montaje de `BassGame` fija explícitamente la sala inicial y limpia el objeto sostenido,
  el inventario desplegado y el bocadillo anterior. El reinicio vuelve a ejecutar el arranque.
- `CutscenePlayer`: una voz bloqueada por autoplay o fallida libera `waitVoice`; los listeners
  se instalan antes de `play`. Saltar/desmontar resuelve las esperas, limpia timers y pausa audio.
  El final natural se marca terminado para impedir una segunda notificación al pulsar después.
- Tests del puzzle, recursos presentes, puntos de aparición y voces; smoke funcional sin capturas.
- Guía nueva `docs/authoring/11-cutscenes.md`, contrato público e instrucciones de regeneración
  en `apps/web-demo/demo-content/bass-opening/README.md`.

## Validación realizada

- `npm.cmd run build:packages`, `npm.cmd run typecheck`, `npm.cmd run lint`.
- `npm.cmd test`: core, renderer, demo y tests Node en verde.
- `npm.cmd run build`: producción en verde, incluida la ruta nueva.
- `node e2e/smoke-bass-opening.mjs`: intro completa con audio real acelerado (88 finales de
  voz), recoger barra, abrir puerta, visitar cornisa y volver, bajar escalera, ir a la nave,
  usar placa en el armazón, alcanzar final y reiniciar. Sin errores JS ni HTTP de recursos.
- Regresión general `npm.cmd run smoke`: demo principal 69/69 y ejemplo mínimo 8/8.
  `smoke-adventure.mjs` pasa 36 comprobaciones y termina por timeout de movimiento de David
  en `adv-town` al entregar el break al glitch: `David no se ha detenido en 20000 ms`,
  posición aproximada `[-5.65,-1.35,5.13]`, sin bocadillo abierto. No está toda la regresión
  general en verde. Esta continuación no cambia el movimiento ni el contenido de `/adventure`;
  no se ha comprobado el mismo timeout en el commit base y no se afirma que sea preexistente.
  Queda registrado para investigar en el mantenimiento de esa aventura.

Hay cuatro avisos de lint previos en generadores y dos avisos de trazado amplio del build
en el editor/exterior. El contenido tiene un aviso informativo: `joey.back` se escribe en
el final y no se consulta porque la demo termina inmediatamente.

## Herramientas y datos: conservar

Fuera de git, en `C:/COMPARTIDO/bass-ref-local/`:

- `tools/intro.mjs`, `room.mjs`, `icons.mjs`, `opening-texts.mjs`, `rooms-opening.json` y
  los lectores originales. El corredor añadido es `[[40,160,80,192]]` en `s0-low.corridors`.
- `bass-dl/bass-cd-1.2/`: datos originales para regenerar.
- `sky-src/hufftext.cpp`: árbol usado para textos.

Los assets de BASS ya están versionados por decisión del propietario anterior a esta
continuación; consultar el README actual de `bass-ref`, que sustituye la instrucción
histórica de ignorar el arte. No se han añadido herramientas ni datos originales al repo.

## Pendiente, por instrucción expresa

**No hacer todavía comparación visual con el original.** No se ha abierto ScummVM ni
se han tomado capturas de comparación en esta continuación. El siguiente paso de esta
demo sería esa revisión cuando el usuario la autorice.

El inventario de capacidades en `engine-evaluation-classic-adventures-2026-12-23.md`
es trabajo futuro del motor, no tareas pendientes de este comienzo jugable. La continuación
del juego después de reactivar a Joey también queda fuera del alcance de estos commits.
