# Task 21.09 — Vistas 3D, planta y alzado

**Modelo**: sonnet | **Blocks**: 11 | **Blocked by**: 05

**Archivos permitidos**: `apps/web-demo/app/editor/**`, `apps/web-demo/app/lab/scene-tuner/Scene3D.tsx` (extraer).

## 🎯 Objetivo

Generalizar `Scene3D` a una vista configurable: perspectiva orbital, planta ortográfica (desde arriba) y alzado (la cámara del juego sin efectos).

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Mismo contenido que hoy (fondo proyectado, cartones de planos, luces, partículas, figuras, cámara), más hotspots, salidas, paredes y zona transitable.
2. Selección con clic en cualquier elemento; resaltado compartido; `F` encuadra la selección.
3. Disposición de 1, 2 o 4 vistas desde la barra; `1`, `3` y `7` cambian la vista que está bajo el ratón.
4. La planta es la mejor para la zona transitable y las profundidades: rejilla en unidades de mundo.

## ✅ Success Criteria

- [ ] Captura de las cuatro vistas a la vez en la mina; más de 30 fps de edición en escritorio con GPU.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
