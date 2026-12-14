# Phase 19 — Tracking

> Marca `[x]` solo con Success Criteria validados. Tras cada tarea: gate técnico y `npm run smoke`.
> Decisiones del owner tomadas el 2026-12-14. Empieza tras la tarea 18.12 (`overlays`).

## Corto plazo

- [x] [01-lighting-model-core](tasks/01-lighting-model-core.md) — sonnet — _core 748 tests; smoke verde_ — tipos `lighting`, `camera.effects` y luz del jugador; función pura `evaluateLight` con tests; `validateContent`
- [x] [02-background-lighting-shader](tasks/02-background-lighting-shader.md) — sonnet — _renderer 177 tests; los ítems colocados aún no se tiñen (pasa a la 03)_ — shader del fondo (lit/dark/emissive + hasta 8 luces analíticas), tinte de sprites, niveles de calidad
- [x] [03-flashlight](tasks/03-flashlight.md) — sonnet — _core 751, renderer 186; smoke 69/69, 8/8, 57/57; David no se ilumina con su propia linterna (ajuste tras probar)_ — luz `spot` unida al jugador, dirección por sprite con giro suavizado, parpadeo opcional, encendido por condición
- [x] [04-camera-effects](tasks/04-camera-effects.md) — sonnet — _core 759, renderer 193; postprocessing directo (R3F 9.6.1 no admite @react-three/postprocessing reciente)_ — `@react-three/postprocessing`: viñeta, grano, aberración; desenfoque por capas y cambio de foco animado (acción declarativa)
- [ ] [05-lab-scene-art](tasks/05-lab-scene-art.md) — opus + Codex — fondo de laboratorio con su versión oscura pintada y su máscara emisiva
- [ ] [06-lab-route-and-gate](tasks/06-lab-route-and-gate.md) — sonnet, revisado por opus — `/lab/lighting`, smoke con capturas, medida de fps por nivel de calidad

## Medio plazo

- [ ] 07-depth-normal-pipeline — opus — mapas de profundidad (estimación de profundidad en el postproceso) y normales derivados
- [ ] 08-depth-aware-rendering — sonnet — el fondo escribe profundidad desde su mapa: profundidad de campo real, oclusión de sprites, cono proyectado en suelo y paredes
- [ ] 09-light-puzzles — sonnet — `cond.lit(...)` sobre la función pura del core
