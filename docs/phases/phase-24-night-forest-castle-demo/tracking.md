# Fase 24 — tracking

- [x] Registrar concepto, capas y reparto arte/motor (README, art-plan, scene-plan).
- [x] Prompts de las 12 piezas (`prompts/forest-night.md`) y pedidos F-047..F-058 en la cola, en `[-]`.
- [x] Owner autoriza la preproducción de arte (2026-12-22): F-047, F-048 y F-054 desbloqueados.
- [x] Aprobar paleta y trazo (F-047 v3, F-048 v2, F-054 v1) → resto desbloqueado (F-049..F-053, F-055..F-058).
- [x] [01 — Generar el arte](tasks/01-art-generation.md). 11 de 11 capas y props aprobados (F-049 v5 y F-057 v4 repetidas el 2026-12-23).
- [x] [02 — Pipeline de capas](tasks/02-layer-pipeline.md): `forest-layers.mjs` + `forest-lib.mjs` (7 tests, `node --test`), `--check` sin deriva, 39 salidas (~40 MB) en `public/assets/demos/night-forest/`, hoja de contacto en `apps/web-demo/output/forest-contact.png`. `far-trees` (F-049 v5) y `foreground-close` limpio (F-057 v4) ya integrados.
- [ ] Cierre de Adventure y coordinación con el editor.
- [~] [03 — Composición de la escena](tasks/03-scene-composition.md): primera pasada en `/demos/night-forest` (`demo-content/night-forest/`, plan A con fondo liso: los suelos y planos negativos funcionan). Falta afinar el reveal del castillo (cuerpo casi invisible, solo se ven las ventanas) y los recuadros tenues que aparecen en algunos planos.
- [~] [04 — Luz, niebla y clima](tasks/04-lighting-weather.md): luna, 2 faroles, ventanas del castillo (flag `castle.seen`), linterna de David, luciérnagas, polen, niebla por grupo y bruma/haces de luna. Falta el flag `storm` enlazado y el farol de mano como ítem.
- [ ] [05 — Rendimiento y validación](tasks/05-validation.md).
- [x] Escala (owner, 2026-12-23): props reescalados y `main` sustituida por F-059 v4 (`rectAt(1.15, 0.87, 890)`). Queda revisar el farol en la mano (`held.ts`).
- [x] Recorrido (2026-12-23): castillo desplazado a un claro (`rectAt(0.9,0.55,540,0.3)`, pinos `cx 0.5`), niebla lejana más ligera y hotspots recolocados para `main` v4. Pendiente: el cuerpo del castillo sigue poco visible, solo asoma por la rendija al final del camino.
