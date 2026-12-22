# Task 21.02 — Comandos, selección y deshacer

**Modelo**: sonnet | **Blocks**: 05–16 | **Blocked by**: 01

**Archivos permitidos**: `apps/web-demo/editor-model/**` y tests.

## 🎯 Objetivo

Toda edición es un comando puro y reversible: deshacer y rehacer sin límites prácticos, con un arrastre como un solo paso.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. `Command = { label, apply(doc): doc, revert(doc): doc }`; `History` con `push`, `undo`, `redo` y `coalesce` (un arrastre = un paso).
2. Comandos: mover (posición, vértice), cambiar propiedad (por ruta), añadir, duplicar, borrar, reordenar.
3. `Selection`: ids seleccionados y el activo; se limpia si su entidad desaparece.
4. Tests de cada comando: aplicar + revertir = identidad; coalesce de 30 movimientos = 1 paso.

## ✅ Success Criteria

- [x] Tests verdes; ningún comando muta el doc de entrada.
- [x] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
