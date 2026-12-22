# Task 21.10 — Gizmo de mover unificado

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: 08, 09

**Archivos permitidos**: `apps/web-demo/app/editor/**`.

## 🎯 Objetivo

Mover cualquier cosa igual en todas las vistas, con restricciones de eje e imán.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Flechas (como hoy, con `TransformControls`) para todo lo que tiene posición; un paso de deshacer por arrastre.
2. Modo teclado de Blender: `G`, luego `X`/`Y`/`Z` para restringir, un número para la distancia, `Intro` confirma y `Esc` cancela.
3. Imán con `Ctrl`: rejilla de 0,1 o 0,5 unidades, o pegado al suelo; `Mayús` para movimiento fino.
4. Multiselección: mueve el grupo respecto a su centro.

## ✅ Success Criteria

- [ ] Tests puros de la restricción y del imán; smoke moviendo con el teclado.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
