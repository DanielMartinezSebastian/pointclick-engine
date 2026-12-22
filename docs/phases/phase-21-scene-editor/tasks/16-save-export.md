# Task 21.16 — Guardar, exportar y vista previa

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: 04

**Archivos permitidos**: `apps/web-demo/app/editor/**`, `apps/web-demo/app/lib/**`.

## 🎯 Objetivo

Guardar al repo en desarrollo, exportar JSON siempre y ver lo editado en `/adventure` sin guardar.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. `Ctrl+S` guarda por la ruta de 04, con aviso si el archivo cambió fuera (hash).
2. Borrador automático en el navegador; al abrir, ofrecer recuperarlo si es más nuevo que el archivo.
3. Vista previa en `/adventure` generalizando `lightingOverrides` al doc entero (prefijo nuevo; el antiguo se migra).
4. Exportar e importar el JSON del layout (para producción y para compartir).

## ✅ Success Criteria

- [ ] Smoke: editar, guardar y recargar; el cambio persiste en el archivo y en `/adventure`.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
