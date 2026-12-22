# Task 21.08 — Vista de juego con marcadores

**Modelo**: sonnet | **Blocks**: 11 | **Blocked by**: 05, 07

**Archivos permitidos**: `apps/web-demo/app/editor/**`, `apps/web-demo/app/lab/scene-tuner/**` (extraer).

## 🎯 Objetivo

La vista final (motor real) con marcadores 2D para todo lo colocable, generalizando `LightGizmos`.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Runtime sin guiones como `TunerScene`; flags de la historia desde su panel (13).
2. Marcadores: luces (alcance, cono, área), partículas (volumen), hotspots y salidas (cajas), NPCs e ítems (pies), punto de inicio, planos (contorno y línea de suelo).
3. Arrastrar mantiene la profundidad; con `Alt`, mueve en profundidad siguiendo la fila del suelo.
4. Capas de ayuda conmutables: escala, zona transitable, rejilla de suelo.

## ✅ Success Criteria

- [ ] Smoke: mover una luz, un hotspot y un NPC en la vista de juego cambia el doc.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
