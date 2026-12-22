# Task 21.18 — Absorber los laboratorios de contenido

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: 08–16

**Archivos permitidos**: `apps/web-demo/app/lab/**`, `apps/web-demo/app/lab/catalog.ts`.

## 🎯 Objetivo

Que `/lab/scene-tuner` y `/lab/mask-editor` lleven al editor, y que lo útil de `/lab/relighting` se pueda importar.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Redirigir las dos rutas a `/editor` con la escena; migrar sus borradores al layout (aviso si hay conflicto).
2. Importar en el editor el JSON de `/lab/relighting`.
3. Actualizar el índice `/lab` y sus miniaturas; los laboratorios del motor (planes, lighting, flashlight…) se quedan.

## ✅ Success Criteria

- [ ] `smoke-lab-index` verde; un borrador antiguo del afinador aparece en el editor.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
