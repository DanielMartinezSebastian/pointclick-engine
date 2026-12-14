# Phase 19 — Tracking

> Marca `[x]` solo con Success Criteria validados. Tras cada tarea: gate técnico y `npm run smoke`.
> Bloqueada por: decisiones del owner ([README](README.md)) y tarea 18.12 (`overlays`).

## Corto plazo

- [ ] 01-lighting-model-core — sonnet — tipos `lighting`, `camera.effects` y luz del jugador; función pura `evaluateLight` con tests; `validateContent`
- [ ] 02-background-lighting-shader — sonnet — shader del fondo (lit/dark/emissive + hasta 8 luces analíticas), tinte de sprites, niveles de calidad
- [ ] 03-flashlight — sonnet — luz `spot` unida al jugador, dirección por sprite con giro suavizado, parpadeo opcional, encendido por condición
- [ ] 04-camera-effects — sonnet — `@react-three/postprocessing`: viñeta, grano, aberración; desenfoque por capas y cambio de foco animado (acción declarativa)
- [ ] 05-lab-scene-art — opus + Codex — fondo de laboratorio con su versión oscura pintada y su máscara emisiva
- [ ] 06-lab-route-and-gate — sonnet, revisado por opus — `/lab/lighting`, smoke con capturas, medida de fps por nivel de calidad

## Medio plazo

- [ ] 07-depth-normal-pipeline — opus — mapas de profundidad (estimación de profundidad en el postproceso) y normales derivados
- [ ] 08-depth-aware-rendering — sonnet — el fondo escribe profundidad desde su mapa: profundidad de campo real, oclusión de sprites, cono proyectado en suelo y paredes
- [ ] 09-light-puzzles — sonnet — `cond.lit(...)` sobre la función pura del core
