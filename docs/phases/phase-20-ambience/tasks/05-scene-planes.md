# Task 20.05 — Planos de escena con huecos, orden por los pies y cámara con seguimiento

**Modelo**: sonnet, revisado por opus | **Blocks**: 07, 09 | **Blocked by**: 01

**Archivos permitidos**: `packages/engine-core/src/**`, `packages/engine-renderer-r3f/src/**` y sus tests, `docs/LIBRARY_API_CONTRACT_V1.md`, `docs/authoring/01-scenes-and-hotspots.md`, una ruta de laboratorio `apps/web-demo/app/lab/planes/**` (nueva) con su smoke. No toques `/adventure`: lo integra la tarea 07.

## 🎯 Objetivo

[ADR-0015](../../../decisions/0015-ambient-lights-and-scene-planes.md), punto 3, con las condiciones del [ADR-0014](../../../decisions/0014-layer-depth-laboratory.md) ("Recomendación para la aventura"): que el jugador pase por un hueco y quede enmarcado, y que lo de detrás se descubra con parallax.

## 📝 Instructions

1. **Core**: `planes?: ScenePlane[]` en la escena. `ScenePlane = { id; image?: string; mask?: [number, number][] (polígono normalizado que recorta la imagen o el fondo); depth: number (0 = plano del fondo; > 0 delante, < 0 detrás); baseZ?: number; when?: Condition }`. Hotspots, zonas de transición e ítems colocados pueden llevar `plane?: string`. Validación: ids, polígonos ≥ 3 puntos dentro de [0, 1], referencias a planos que existan.
2. **Orden por los pies**: un plano con `baseZ` se pinta **delante del jugador** si los pies del jugador tienen z < `baseZ` (está detrás), y detrás si no. Con varios planos, por `baseZ`. Lo mismo para NPCs.
3. **Cámara con seguimiento** (opcional por escena, `camera.follow?: { x?: number; y?: number; smoothing?: number }` en unidades máximas de desplazamiento): la cámara se desplaza suavemente hacia el jugador dentro de esos límites. El fondo y cada plano se desplazan según su `depth` (parallax). Los hotspots, zonas e ítems de un plano siguen a ese plano: clic, arrastre y caminata deben coincidir con la imagen.
4. **Luz y foco por plano**: las luces se proyectan con el desplazamiento de su plano; el radio de foco automático sale de `depth`, compatible con `act.focus`.
5. **Laboratorio** `/lab/planes`: una escena de la aventura (la habitación) con la puerta como plano de primer plano recortado (`mask`), una imagen provisional detrás (un pasillo plano de color, el arte llega en la 07) y seguimiento de cámara. Smoke: David pasa por detrás del marco y queda tapado (píxeles), el parallax mueve el plano trasero más que el delantero, y un hotspot de un plano sigue a su imagen.
6. Tests puros de orden, parallax y transformación de interacción.

## ✅ Success Criteria

- [ ] Gate técnico y todos los smokes verdes (sin `planes` ni `camera.follow`, nada cambia).
- [ ] Capturas del laboratorio: David delante y detrás del marco, y dos posiciones de cámara.

## On Complete

Informe a opus (`pointclick`). Sin commit.
