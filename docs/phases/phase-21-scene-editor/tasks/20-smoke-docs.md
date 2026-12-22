# Task 21.20 — Smoke y documentación

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: todas

**Archivos permitidos**: `e2e/smoke-editor.mjs` (nuevo), `docs/authoring/**`, `apps/web-demo/app/editor/README.md`.

## 🎯 Objetivo

Cerrar la fase con un smoke de extremo a extremo y una guía para quien escriba escenas.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Smoke: abrir cada escena, seleccionar desde las tres vistas, mover con flechas y con teclado, deshacer, jugar y parar, guardar (en desarrollo).
2. Guía `docs/authoring/08-scene-editor.md`: flujo de trabajo, atajos, qué va en JSON y qué en TS, limitaciones.
3. Actualizar CLAUDE.md (fase activa) y el índice de docs.

## ✅ Success Criteria

- [ ] Validación de nivel 1 (tipos, lint, tests y smokes) con el resultado literal.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
