# Relevo para Claude: pendientes después de BASS

Fecha: 2026-12-23. Proyecto: `C:\COMPARTIDO\pointclick-engine`.

## Instrucción vigente del usuario

**No hacer comparación visual de momento.** No iniciar capturas, grabaciones ni recorridos
del original en ScummVM para compararlos con la demo. Esa tarea queda aparcada hasta que el
usuario la retome. Sí se pueden abordar los fallos de tests indicados abajo.

## BASS: implementación terminada, no repetir

El relevo inicial `bass-ref-next-steps.md` ha quedado desactualizado como lista de tareas:
ya están implementados sus pasos de código, incluidos los tests del renderer, seguimiento
con pathfinding, reposo aleatorio de Trevor y Billy, conversaciones de Joey, efectos,
música y documentación del API.

Consultar el detalle en:

- [Progreso y validación de BASS](bass-ref-progress-2026-12-23.md).
- [Música, conversión y pruebas](bass-ref-music-2026-12-23.md).
- [API de animación clásica](../../authoring/09-classic-animation.md).

Los últimos commits de esta continuación son:

- `7330f6a`: desbloqueo del audio en captura y limpieza de sus oyentes.
- `4b0bb59`: música original de ambas salas, continua y en bucle.
- `36ee4ac`: documentación de la conversión y validación musical.

La música se inicia con el primer gesto, no se reinicia al pasar a Travelco y repite al
terminar. La demo tiene su propio adaptador y lo destruye al desmontarse. Pasan 16 tests
específicos, 7 comprobaciones de audio en Chromium, typecheck, lint de los archivos
modificados y build de la aplicación con acceso de red para las fuentes de Google.

## Trabajo que sí puede continuarse ahora

### 1. Resolver la incompatibilidad del test de forest con la suite global

Último `npm test`: falla la suite
`apps/web-demo/assets-src/generated/forest-lib.test.mjs` con:

```text
Error: No test suite found in file
```

Los tests de paquetes pasaron y en esa ejecución global de la app pasaron 334 tests;
el fallo fue la detección de este archivo como suite de Vitest. Es anterior a los cambios
de BASS y ya estaba señalado en el relevo inicial.

El archivo importa `test` de `node:test` y documenta su ejecución con Node, mientras Vitest
lo está descubriendo como si fuera una suite propia. Integrar correctamente ambos runners
sin perder cobertura. No arreglarlo eliminando pruebas o excluyéndolas sin otro comando que
las ejecute. El archivo y su generador pertenecen al trabajo sin commitear del owner:
conservar sus cambios y no mezclarlos con los commits de BASS.

Reproducción desde la raíz:

```powershell
npm.cmd test
```

Su comando nativo, desde `apps/web-demo`, es:

```powershell
node --test assets-src/generated/forest-lib.test.mjs
```

### 2. Investigar el smoke de la aventura principal

Último `npm run smoke`:

- Demo principal: **69/69** comprobaciones correctas.
- Demo mínima: **8/8**.
- Aventura principal: **17/19**, detenida tras llegar a `adv-town`.

Fallo concreto: «la casa al noreste del pueblo lleva a la habitación» conserva la escena
`adv-town`; el registro muestra `player=6.83,-1.35,-10.07`, sin bocadillo abierto.
Después agota 20000 ms esperando `getByRole('menuitem').first()`.

Revisar `e2e/smoke-adventure.mjs`, su recorrido hacia la casa y la transición correspondiente:
determinar si falla el juego o las coordenadas/esperas del smoke. No atribuir una causa sin
reproducirla. En este trabajo no se modificaron las escenas ni los guiones de esa aventura.

Con el servidor de desarrollo levantado, desde la raíz:

```powershell
node e2e/smoke-adventure.mjs
```

El último registro está en `output/bass-ref/smoke.log` y en la copia local de validación.
Estas pruebas funcionales de la aventura son independientes de la comparación visual de BASS.

## Pendiente aparcado u opcional

- Comparación dinámica de BASS con el original: tiempos, poses, recorridos, máscaras y
  puzles completos. **No ejecutarla ahora**, según la instrucción del usuario.
- Fidelidad tímbrica opcional: las notas de la música son originales, pero el audio está
  sintetizado en General MIDI con FluidSynth y el banco local de Windows `gm.dls`.
  No es una grabación AdLib ni una reproducción idéntica a MT-32. No hay un fallo de
  reproducción pendiente; comparar o cambiar ese timbre requiere decidir antes la referencia.
- El globo es silencioso porque su script original no dispara sonido; no añadir uno inventado.

## Precauciones del workspace

- Herramientas, datos, fuentes auxiliares, conversor musical, MIDI, audio y validación:
  `C:\COMPARTIDO\bass-ref-local\`. Ya están preservados fuera del temporal de Claude.
- Assets de BASS en `apps/web-demo/public/assets/demos/bass-ref/`: ignorados por git, no subirlos.
- No tocar los cambios pendientes del owner en city-cinematic, night-forest, generadores,
  `next.config.ts`, `docs/BACKLOG.md`, `PlacedSceneItems.tsx`, `SceneDropTargets.tsx`,
  `SceneHotspots.tsx` ni el índice de demos. Revisar `git status` antes de editar.
- El relevo inicial `bass-ref-next-steps.md` sigue sin commitear y se ha conservado intacto.
- Si se modifican paquetes, ejecutar `npm.cmd run build:packages`: la demo consume `dist`.
- Mantener el core sin React, R3F ni navegador. Commits atómicos, en inglés y minúsculas;
  no incluir cambios ajenos ni assets locales. No se ha hecho push.
- Leer `AGENTS.md` y la guía pertinente de `node_modules/next/dist/docs/` antes de tocar Next.js.
