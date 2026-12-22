# Task 21.11 — Herramienta de polígonos

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: 08, 09

**Archivos permitidos**: `apps/web-demo/app/editor/**`, `apps/web-demo/app/lab/mask-editor/**` (extraer).

## 🎯 Objetivo

Editar los vértices de la zona transitable, sus agujeros, máscaras, siluetas, paredes de sombra y zonas de salida, en la vista de juego y en la planta.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Vértices arrastrables; doble clic en una arista añade uno; `Supr` borra; el polígono se cierra con un clic en el primero.
2. Avisos en vivo: polígono que se cruza, sin área o fuera del encuadre (mismos códigos que `validateContent`).
3. Absorbe lo de `/lab/mask-editor`.
4. En la planta, la zona transitable se edita directamente en mundo (x, z).

## ✅ Success Criteria

- [ ] Smoke: añadir un agujero a la zona transitable y comprobar en Jugar (12) que el camino lo esquiva.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
