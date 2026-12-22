# Task 21.19 — Rendimiento del editor

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: 09

**Archivos permitidos**: `apps/web-demo/app/editor/**`.

## 🎯 Objetivo

Cuatro vistas fluidas: una sola carga de texturas, vistas ocultas sin pintar y calidad de luz por vista.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Texturas compartidas entre vistas; no pintar las vistas ocultas o sin cambios (`frameloop="demand"` en las de edición).
2. La vista de juego con la calidad elegida; las de edición, sin postproceso.
3. Medir con `bench:fps` adaptado: 1 y 4 vistas, en escritorio y por software.

## ✅ Success Criteria

- [ ] Informe de fps en el README de la fase.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
