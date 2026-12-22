# Task 21.00b — Kit de autor en el core

**Modelo**: sonnet | **Blocks**: 00c | **Blocked by**: 00a

**Archivos permitidos**: `packages/engine-core/src/**`, `apps/web-demo/adventure-content/**`.

## 🎯 Objetivo

Llevar al core los conversores que usa el contenido (`standAt`, `lightAt`, `walkArea`, `pieceAt`, `areaSize`, `bgPoint`…) sobre `sceneProjection` (revisión, punto 3).

Contexto: [revisión del motor](../../../reviews/2026-12-22-engine-review.md) y [README de la fase](../README.md).

## 📝 Instructions

1. Módulo `authoring` del core con los conversores y sus convenciones (pies, centro del cuerpo, ítems) documentadas.
2. `adventure-content/layout.ts` pasa a reexportarlos (sin cambiar el contenido).
3. Tests con los mismos valores que hoy.

## ✅ Success Criteria

- [ ] Escenas idénticas (test de igualdad de `adventureScenes`).
- [ ] Tipos, lint y tests verdes.

## On Complete

Informe a opus con los resultados literales.
