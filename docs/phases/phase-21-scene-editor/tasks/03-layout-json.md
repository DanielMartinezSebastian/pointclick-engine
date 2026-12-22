# Task 21.03 — JSON de colocación por escena (migración)

**Modelo**: opus | **Blocks**: 17 | **Blocked by**: 01

**Archivos permitidos**: `apps/web-demo/adventure-content/**`, `docs/authoring/**`.

## 🎯 Objetivo

Mover lo colocable de cada escena a `adventure-content/layout/<id>.json` y que `scenes.ts` lo fusione con la lógica (ADR-0018). Escena a escena, empezando por la habitación.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. `loadLayout(id)` y la fusión con la lógica de `scenes.ts` usando `applyDoc` (01).
2. Migrar `adv-room`; capturas de `/adventure` antes y después idénticas (diferencia de píxeles < 1 %).
3. Migrar el resto una a una; `lighting/mine.json` se integra en el JSON de la mina.
4. `validateContent` comprueba que cada id del JSON tenga su lógica y al revés (código de aviso nuevo).
5. Documentar en `docs/authoring/01-scenes-and-hotspots.md` qué va en JSON y qué en TS.

## ✅ Success Criteria

- [x] `npm run smoke` y `smoke-adventure` iguales que antes; capturas por escena sin cambios.
- [x] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
