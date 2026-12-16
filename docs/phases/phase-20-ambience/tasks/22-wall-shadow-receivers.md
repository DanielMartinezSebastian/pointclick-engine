# Task 20.22 — Sombras sobre las paredes laterales (receptores por la escena)

**Modelo**: sonnet, revisado por opus | **Blocks**: 23 | **Blocked by**: —

**Archivos permitidos**: `packages/engine-core/src/**` y sus tests, `packages/engine-renderer-r3f/src/**`, `apps/web-demo/app/lab/planes/**` y su `lab-content`, `e2e/smoke-planes.mjs`, `docs/authoring/06-ambience.md`, ADR-0017 (notas).

## 🎯 Objetivo

El owner (2026-12-16): las vigas de la mina deben proyectar sombra. Con ADR-0017 cada píxel del fondo es **suelo** (bajo la línea de la pared del fondo) o **la pared del fondo** (un único plano en `ground.minZ`). En un túnel las sombras de los postes caen hacia los lados, sobre las **paredes laterales de roca**, y ahí el motor las proyecta mal o no las ve. Hay que poder decirle a la escena dónde están sus paredes.

## 📝 Instructions

1. **Dato** (core): `SceneLighting.shadowWalls?: { id: string; mask: GameVec2[]; base: GameVec2[] }[]`, en coordenadas normalizadas del encuadre. `mask` es la zona de la pared en la imagen; `base` es su línea de pie (donde la pared toca el suelo), una polilínea. Validación con avisos (polígono degenerado, base fuera de la máscara).
2. **Correspondencia pura** (core, con tests): un píxel de una pared → punto del mundo. Las verticales de una pared pintada son verticales en la imagen, así que su pie es el punto de `base` justo debajo (misma x); el pie da `x` y `z` con la correspondencia del suelo (`frameToReceiver`) y la altura sale de la distancia en la imagen entre el píxel y su pie, escalada con la escala de profundidad en esa `z`. Generaliza el caso actual: la pared del fondo es una pared con base horizontal en la línea de `ground.minZ`.
3. **Renderer**: hornea en la CPU un **mapa de receptores** (textura con la posición del mundo de cada píxel del fondo: suelo, pared del fondo o pared lateral) al cargar la escena, y el shader del fondo lo muestrea en lugar de la fórmula cuando la escena tiene `shadowWalls`. Sin `shadowWalls`, nada cambia y el coste es nulo. Mide la memoria y el tiempo de horneado (objetivo: < 50 ms, textura de media resolución si basta).
4. **Laboratorio**: en `/lab/planes`, una escena de pasillo con dos paredes laterales y un poste; la luz movible hace la sombra del poste sobre la pared lateral. Comprobación en `smoke:planes`: píxeles de la pared lateral más oscuros dentro de la sombra que fuera.

## ✅ Success Criteria

- [ ] Validación de nivel 1 (motor: `smoke:lighting` + `smoke:planes`, y `smoke-adventure`). Resultado literal.
- [ ] Capturas del laboratorio: sombra del poste en la pared lateral con la luz en dos posiciones.

## On Complete

Informe a opus (`pointclick`). Sin commit.
