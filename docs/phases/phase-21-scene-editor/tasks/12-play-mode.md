# Task 21.12 — Modo Jugar

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: 08

**Archivos permitidos**: `apps/web-demo/app/editor/**`.

## 🎯 Objetivo

Como el Play de Unity: probar la escena editada con David, guiones incluidos, y volver sin perder la edición.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. ▶ crea un runtime con la escena aplicada (`applyDoc`) y los flags del panel; ■ lo descarta y restaura el doc y la cámara de edición.
2. Durante el juego la edición queda bloqueada (jerarquía e inspector en gris) y la vista lleva un borde de color.
3. Nunca escribe en el guardado de la aventura (prefijo propio en `localStorage`).

## ✅ Success Criteria

- [ ] Smoke: jugar, recoger un ítem, parar; el doc y el guardado de la aventura quedan intactos.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
