# Task 20.19 — Sombras proyectadas por los planos

**Modelo**: sonnet, revisado por opus | **Blocks**: 20 | **Blocked by**: —

**Archivos permitidos**: `packages/engine-core/src/**` y sus tests, `packages/engine-renderer-r3f/src/**`, `apps/web-demo/app/lab/planes/**` y su `lab-content`, `e2e/smoke-planes.mjs`, `e2e/smoke-lighting.mjs`, `docs/authoring/06-ambience.md`, ADR-0017 (notas). Lee, sin modificar, `app/lab/flashlight/**` y `lab-content/flashlight/**` (Codex sigue trabajando ahí).

## 🎯 Objetivo

[ADR-0017](../../../decisions/0017-plane-shadows.md): un plano con `baseZ` puede proyectar sombra de las luces de la escena sobre el suelo, sobre los planos de detrás y sobre los sprites. Lo pide el owner para las columnas de la mina (20.20). Codex lo probó en `/lab/flashlight` (C-012): generalízalo.

## 📝 Instructions

1. **Core**: `ScenePlane.castShadow` (ver ADR), validación (solo con `baseZ`) y fórmulas puras con tests: cruce del rayo receptor→luz con el plano vertical en `baseZ`, punto del plano en UV de su imagen o de su recorte, y atenuación con `softness` y `strength`.
2. **Renderer**:
   - Receptores: el suelo del fondo (píxel → punto del suelo con la correspondencia de `lightAt`/`floorZ`), los planos detrás del oclusor y los sprites (varias muestras del cuerpo, promediadas, para una sombra parcial cuando David asoma).
   - El alfa del oclusor se lee de su textura (también de su máscara si es un recorte del fondo). Los huecos dejan pasar la luz.
   - Las luces de la escena y la linterna del jugador, cada una con sus oclusores. Hasta N oclusores por escena, en uniformes; variante de shader por `define`; sin sombras en calidad `low`.
3. **Laboratorio**: en `/lab/planes`, un poste con hueco que proyecta sombra de una luz que se puede mover. David puede pasar por delante y por detrás del poste, y queda en sombra al cruzarla. Comprobación en `smoke:planes`: píxeles del suelo más oscuros detrás del poste que fuera de la sombra, luz que pasa por el hueco, David más oscuro dentro de la sombra.
4. **Bench**: `/lab/planes` y `/adventure` (adv-room) en `low`/`medium`, antes y después. Sin oclusores, el coste debe ser nulo.
5. Sin `castShadow`, nada cambia.

## ✅ Success Criteria

- [ ] Validación de nivel 1 (motor: `smoke:lighting` + `smoke:planes`, y `smoke-adventure`). Resultado literal.
- [ ] Capturas del laboratorio con la luz en tres posiciones y David dentro y fuera de la sombra; tabla del bench.

## On Complete

Informe a opus (`pointclick`). Sin commit.
