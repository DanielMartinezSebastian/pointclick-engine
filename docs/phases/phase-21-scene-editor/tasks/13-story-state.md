# Task 21.13 — Panel de estado de la historia

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: 05

**Archivos permitidos**: `apps/web-demo/app/editor/**`.

## 🎯 Objetivo

Ver la escena en cualquier momento de la historia (flags, inventario, escenas visitadas) para todo lo que depende de condiciones.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Lista de los flags que usa la escena (generalizar `visualFlags` del afinador) con casillas; inventario de prueba.
2. Preajustes con nombre («puerta arreglada», «linterna encendida») guardados con el layout.
3. En la jerarquía, marca de qué elementos se ven u ocultan con el estado actual.

## ✅ Success Criteria

- [ ] Smoke: activar `door.fixed` muestra el muro y el marco de la habitación.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
