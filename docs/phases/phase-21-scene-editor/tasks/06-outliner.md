# Task 21.06 — Jerarquía

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: 05

**Archivos permitidos**: `apps/web-demo/app/editor/**`.

## 🎯 Objetivo

El árbol de la escena como el Outliner de Blender: agrupado por tipo, con búsqueda, visibilidad y bloqueo.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Grupos: Fondo, Suelo y paredes, Planos (en orden de pintado), Luces (en orden de prioridad), Partículas, Hotspots, Salidas, NPCs, Ítems, Cámara.
2. Ojo (ocultar en las vistas de edición, no en el juego), candado (no seleccionable), icono por tipo, marca si depende de la historia.
3. Clic selecciona; Mayús/Ctrl multiselección; doble clic encuadra (F); arrastrar reordena planos y luces (comando de 02).
4. Filtro por texto y por tipo.

## ✅ Success Criteria

- [ ] Smoke: seleccionar en la jerarquía resalta el elemento en todas las vistas.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
