# Phase 20 — Tracking

> Marca `[x]` solo con Success Criteria validados. Tras cada tarea: gate técnico y todos los smokes (`smoke`, `smoke:states`, `smoke:lighting`, `smoke:depth`).
> Diseño: [ADR-0015](../../decisions/0015-ambient-lights-and-scene-planes.md). Decisiones del owner pendientes en el [README](README.md).

## Luces con carácter

- [ ] 01-light-profiles — sonnet — `profile` (`steady`, `bulb`, `flame`, `led`) con fórmulas puras deterministas en el core; luz de área `kind: "area"`; validación; tests
- [ ] 02-light-profiles-renderer — sonnet — perfiles y área en el shader del fondo, en el tinte de sprites y en `/lab/lighting` (selector de perfil)
- [ ] 03-dark-emissive-art — Codex vía QUEUE — versión oscura pintada y máscara emisiva de los cinco fondos
- [ ] 04-adventure-light-design — opus — luces en las fuentes pintadas de cada escena (inventario del README), ambiente bajo, calibrado en `/lab/lighting`; capturas por escena

## Huecos y planos

- [ ] 05-scene-planes-core — sonnet — `planes` (imagen o polígono, profundidad, `baseZ`), pertenencia de hotspots/zonas/ítems a un plano, validación
- [ ] 06-scene-planes-renderer — sonnet — orden frente al jugador por sus pies, parallax con seguimiento suave de cámara, luz y foco por plano, interacción que se mueve con su plano
- [ ] 07-doorway-cutouts — Codex (arte) + opus (datos) — puerta de la habitación y mina recortadas, con lo de detrás pintado; David pasa y queda enmarcado; una zona solo visible por un hueco

## Fondos vivos

- [ ] 08-living-layers — sonnet — planos shader `flow` y `glyphs` (atlas de caracteres por una polilínea), luces emitidas que acompañan a la capa
- [ ] 09-heap-magma — Codex (fondo limpio y vista del río) + opus (polígono de la máscara, polilínea, luces) — río de magma vivo con letras hexadecimales que iluminan a David

## Gate

- [ ] 10-ambience-gate — opus — capturas de las cinco escenas, fps en `low`/`medium` (escritorio y móvil emulado), revisión con el owner

## Más adelante (no planificado)

- Niebla entre capas y por distancia · lens flare (linterna, soles con oclusión) · neones como formas y materiales
