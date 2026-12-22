# Task 21.04 — Guardar en disco en desarrollo

**Modelo**: sonnet | **Blocks**: 16 | **Blocked by**: 01, 03

**Archivos permitidos**: `apps/web-demo/app/api/editor/**` (nuevo), tests.

## 🎯 Objetivo

Una ruta de Next que solo existe en desarrollo y escribe el JSON de una escena tras validarlo.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Leer las guías de Next 16 en `node_modules/next/dist/docs/` (route handlers) antes de escribir (AGENTS.md).
2. `PUT /api/editor/layout/<id>`: 404 si `NODE_ENV !== "development"`; valida con `validateContent`; escribe con formato estable (2 espacios, claves ordenadas) para diffs limpios.
3. Solo escribe dentro de `adventure-content/layout/` (comprobar la ruta resuelta; sin `..`).
4. `GET` devuelve el JSON actual y su hash para detectar cambios externos (aviso de conflicto).

## ✅ Success Criteria

- [ ] Tests de la ruta: válido, inválido, producción y ruta fuera de la carpeta.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
