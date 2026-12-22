# Task 21.00c — Posiciones de autor en píxeles del fondo

**Modelo**: opus | **Blocks**: 03, 08 | **Blocked by**: 00b

**Archivos permitidos**: `packages/engine-core/src/**`, `docs/authoring/**`.

## 🎯 Objetivo

Que toda posición escrita por un autor (humano o IA) se pueda dar en píxeles del fondo y fila del suelo: `{ px: [x, y], floor }` (revisión, punto 1). Lo que un modelo con visión ve en el fondo se usa tal cual.

Contexto: [revisión del motor](../../../reviews/2026-12-22-engine-review.md) y [README de la fase](../README.md).

## 📝 Instructions

1. Tipo `ScenePoint` y resolución a mundo en la carga de la escena (antes de validar); `position` en mundo sigue valiendo.
2. Rects y tamaños en píxeles a la profundidad de la entidad; radios de luz en píxeles.
3. Una convención única de Y documentada en `docs/authoring/`.
4. ADR corto con la decisión; migrar una escena como ejemplo.

## ✅ Success Criteria

- [ ] Ida y vuelta mundo ↔ píxel exacta; escena de ejemplo idéntica en capturas.
- [ ] Tipos, lint y tests verdes.

## On Complete

Informe a opus con los resultados literales.
