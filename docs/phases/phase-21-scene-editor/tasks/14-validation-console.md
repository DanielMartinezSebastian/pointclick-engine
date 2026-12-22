# Task 21.14 — Consola de validación

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: 05

**Archivos permitidos**: `apps/web-demo/app/editor/**`.

## 🎯 Objetivo

`validateContent` en vivo sobre la escena editada, con clic para ir al elemento.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Errores y avisos agrupados, con contador en la barra; un clic selecciona y encuadra.
2. Incluye los avisos útiles al colocar: luces fuera del límite por calidad, más de 4 piezas con sombra, ids del JSON sin lógica.
3. Al guardar, los avisos se muestran pero no bloquean; los errores de tipo inválido sí bloquean.

## ✅ Success Criteria

- [ ] Smoke: una luz con radio 0 aparece en la consola y el clic la selecciona.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
