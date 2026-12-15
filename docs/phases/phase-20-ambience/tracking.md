# Phase 20 — Tracking

> Marca `[x]` solo con Success Criteria validados. Tras cada tarea: gate técnico y todos los smokes (`smoke`, `smoke:states`, `smoke:lighting`, `smoke:depth`).
> Diseño: [ADR-0015](../../decisions/0015-ambient-lights-and-scene-planes.md). Decisiones del owner (sí a las cuatro) en el [README](README.md).

## Luces con carácter

- [x] [01-light-profiles](tasks/01-light-profiles.md) — sonnet — _core 783, renderer 217; smokes verdes_ — perfiles `bulb`, `flame`, `led` y luz de área, core + renderer + laboratorio (absorbe la antigua 02)
- [x] 03-dark-emissive-art — Codex vía QUEUE (Q-018..Q-027), revisado en edc66ed — versión oscura pintada y máscara emisiva de los cinco fondos
- [x] 04-adventure-light-design — sonnet (reasignada) — _calibrado a ojo, importable en /lab/scene-tuner; smoke-adventure 366 → 577 s con render por software_ — luces en las fuentes pintadas de cada escena (inventario del README), ambiente bajo, calibrado en `/lab/lighting`; capturas por escena

## Huecos y planos

- [x] [05-scene-planes](tasks/05-scene-planes.md) — sonnet — _core 800, renderer 224; /lab/planes y smoke:planes. Pendiente al integrar (07): cursor de /adventure, dianas de drop y approach por plano, luz sobre plano desplazado vista a ojo_ — `planes` con huecos, orden por los pies, cámara con seguimiento y parallax, interacción, luz y foco por plano; `/lab/planes` (absorbe la antigua 06)
- [x] [07-doorway-cutouts](tasks/07-doorway-cutouts.md) — sonnet — _puerta de la habitación hecha (smoke-adventure 59/59); la mina, pendiente del owner; la nota TODO sigue visible con la puerta reparada_ — puerta de la habitación y mina recortadas, con lo de detrás pintado; David pasa y queda enmarcado; una zona solo visible por un hueco

## Fondos vivos

- [x] [08-living-layers](tasks/08-living-layers.md) — sonnet — _core 811, renderer 233. Pendiente: la luz emitida se desplaza dos veces sobre su propio plano con seguimiento; perfiles de luces emitidas no se paran con movimiento reducido_ — planos shader `flow` y `glyphs` (atlas de caracteres por una polilínea), luces emitidas que acompañan a la capa
- [x] [09-heap-magma](tasks/09-heap-magma.md) — sonnet — _core 813, renderer 234, demo 108; smokes verdes. Límites: lámpara flotante y su dibujo se separan unos px con la cámara; doble desplazamiento de la luz emitida_ — río de magma vivo con letras hexadecimales que iluminan a David

## Gate

- [x] [11-performance](tasks/11-performance.md) — sonnet — _/adventure 16 → 25 fps, /lab/planes 11 → 38 (software); calidad automática; /lab/depth sigue lento (su compositor)_
- [ ] 10-ambience-gate — opus — capturas de las cinco escenas, fps en `low`/`medium` (escritorio y móvil emulado), revisión con el owner

## Más adelante (no planificado)

- Niebla entre capas y por distancia · lens flare (linterna, soles con oclusión) · neones como formas y materiales
