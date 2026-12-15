# C-010 — El bench mide las escenas cargadas, y los smokes no pierden la calidad media

## Contexto

Tras la tarea 20.11 (commit 39a474d, tabla "después" en `docs/perf/README.md`) el bench mide `/adventure` solo en la habitación. Las escenas más caras son el heap (cueva + vista viva con flujo, glifos y luces emitidas; 6+ luces) y la sala de máquinas (área de la consola, tuberías, apliques). Además, desde la 20.11 el renderer elige la calidad sola: con SwiftShader cae a `low`, así que los smokes ya no recorren la aventura en `medium`.

## Archivos permitidos

- `e2e/bench-fps.mjs`, `docs/perf/README.md` (solo añadir filas y una nota)
- `e2e/smoke-adventure.mjs` (solo lo del paso 3)
- `docs/agents/codex/**`

## Pasos

1. Dos rutas nuevas en el bench: `/adventure` dentro de `adv-heap` y dentro de `adv-engine`, con partida inyectada en `localStorage` (como hace `e2e/smoke-state-overlays.mjs`) para no recorrer el juego. En el heap, con el cubo puesto y sin él.
2. Usa `?lighting=low|medium|high` (lo admite el renderer desde la 20.11) para medir los tres niveles en esas rutas y en la habitación. Añade las filas a la tabla "después" de `docs/perf/README.md`, con las mismas condiciones.
3. `smoke-adventure.mjs`: acepta una variable `ADVENTURE_QS` que ya existe para el sufijo de la URL. Documenta en su cabecera cómo pasarlo con `?lighting=medium` y ejecútalo una vez así: pega el resultado en el informe. No cambies las comprobaciones.

## Criterios

- `npm run bench:fps` termina sin errores con las rutas nuevas; `smoke-adventure` en verde por defecto y con `ADVENTURE_QS=?lighting=medium`. Informe en `reports/C-010.md`.
