# Phase 20 — Tracking

> Marca `[x]` solo con Success Criteria validados. Tras cada tarea: gate técnico y todos los smokes (`smoke`, `smoke:states`, `smoke:lighting`, `smoke:depth`).
> Diseño: [ADR-0015](../../decisions/0015-ambient-lights-and-scene-planes.md). Decisiones del owner (sí a las cuatro) en el [README](README.md).

## Luces con carácter

- [x] [01-light-profiles](tasks/01-light-profiles.md) — sonnet — _core 783, renderer 217; smokes verdes_ — perfiles `bulb`, `flame`, `led` y luz de área, core + renderer + laboratorio (absorbe la antigua 02)
- [ ] 03-dark-emissive-art — Codex vía QUEUE (Q-018..Q-027) — versión oscura pintada y máscara emisiva de los cinco fondos
- [ ] 04-adventure-light-design — opus — luces en las fuentes pintadas de cada escena (inventario del README), ambiente bajo, calibrado en `/lab/lighting`; capturas por escena

## Huecos y planos

- [x] [05-scene-planes](tasks/05-scene-planes.md) — sonnet — _core 800, renderer 224; /lab/planes y smoke:planes. Pendiente al integrar (07): cursor de /adventure, dianas de drop y approach por plano, luz sobre plano desplazado vista a ojo_ — `planes` con huecos, orden por los pies, cámara con seguimiento y parallax, interacción, luz y foco por plano; `/lab/planes` (absorbe la antigua 06)
- [ ] 07-doorway-cutouts — Codex (arte) + opus (datos) — puerta de la habitación y mina recortadas, con lo de detrás pintado; David pasa y queda enmarcado; una zona solo visible por un hueco

## Fondos vivos

- [x] [08-living-layers](tasks/08-living-layers.md) — sonnet — _core 811, renderer 233. Pendiente: la luz emitida se desplaza dos veces sobre su propio plano con seguimiento; perfiles de luces emitidas no se paran con movimiento reducido_ — planos shader `flow` y `glyphs` (atlas de caracteres por una polilínea), luces emitidas que acompañan a la capa
- [ ] 09-heap-magma — Codex (Q-028 plano cercano, Q-029 vista del río) + opus (polígono de la máscara, polilínea, luces) — río de magma vivo con letras hexadecimales que iluminan a David

## Gate

- [ ] 10-ambience-gate — opus — capturas de las cinco escenas, fps en `low`/`medium` (escritorio y móvil emulado), revisión con el owner

## Más adelante (no planificado)

- Niebla entre capas y por distancia · lens flare (linterna, soles con oclusión) · neones como formas y materiales
