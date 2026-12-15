# Task 20.17 — Grupos de planos y atmósfera: niebla, hora del día y luces por grupo

**Modelo**: sonnet, revisado por opus | **Blocks**: 16, 18, C-013 | **Blocked by**: —

**Archivos permitidos**: `packages/engine-core/src/**` y sus tests, `packages/engine-renderer-r3f/src/**` (no los archivos nuevos de Codex de la C-012: `lighting/lensFlare*` si existen, y nada de `app/lab/flashlight`), `apps/web-demo/app/lab/planes/**` y su `lab-content`, `e2e/smoke-planes.mjs`, `e2e/smoke-lighting.mjs`, `docs/authoring/06-ambience.md`, `docs/decisions/0016-*.md` (notas).

## 🎯 Objetivo

[ADR-0016](../../../decisions/0016-layered-views-and-atmosphere.md): las vistas al exterior y lo lejano van por capas, con efectos entre ellas. Esta tarea pone las primitivas del motor; el arte llega por la cola (Q-032..Q-040) y la integración en las escenas es la 20.16 y la 20.18.

## 📝 Instructions

1. **Core (tipos, validación y fórmulas puras con tests)**:
   - `ScenePlane.group?: string` y `ScenePlane.nightImage?: string` (variante de noche de `image`, mismo encuadre).
   - `SceneAtmosphere` en la escena: lista de entradas `{ group, when?, fog?: { color, density, near?, far? }, tint?: { color, strength }, exposure?, saturation?, night?: number /* 0..1 */ }`. La primera entrada cuyo `when` se cumpla, por grupo.
   - `fogAmount(depth, fog)`: más niebla cuanto más lejos (`depth` más negativo); 0 en el plano del fondo. Documenta la curva.
   - `SceneLight.groups?: string[]`: sin ella, la luz alcanza el fondo y todos los planos sin grupo (lo de hoy); con ella, solo los planos de esos grupos (y el fondo si incluye `"background"`). Decide y documenta si los sprites cuentan como interior.
2. **Renderer**: variante del shader de planos (`HAS_ATMOSPHERE`, por `define`) que aplica, en este orden, la luz del grupo, el tinte, exposición y saturación, la mezcla con `nightImage` según `night` (las emisivas siguen brillando), y la niebla según su profundidad. Las transiciones de atmósfera (al cambiar el `when`) se funden en ~1 s, no de golpe. Respeta el `depthMap` de la 20.15: la niebla de un plano con mapa usa la profundidad por píxel.
3. **Laboratorio**: en `/lab/planes`, controles de niebla (color, densidad), noche (0..1) y una luz limitada al grupo de las capas de detrás, sobre las capas que ya tiene. Su comprobación en `smoke:planes` (píxeles: con niebla, la capa lejana se acerca al color de la niebla más que la cercana; de noche, el exterior baja y el interior no).
4. Sin `group`/`atmosphere`, nada cambia (tests y smokes de planos y de luz iguales).

## ✅ Success Criteria

- [ ] Validación de nivel 1 (motor: `smoke:lighting` + `smoke:planes`, y `smoke-adventure` porque el shader es compartido). Resultado literal.
- [ ] Capturas del laboratorio: sin efecto, con niebla, de noche y con una luz solo en el exterior.

## On Complete

Informe a opus (`pointclick`). Sin commit.
