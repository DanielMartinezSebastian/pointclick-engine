# Task 21.05 — Armazón de la interfaz

**Modelo**: sonnet | **Blocks**: 06–11 | **Blocked by**: 02

**Archivos permitidos**: `apps/web-demo/app/editor/**` (nuevo).

## 🎯 Objetivo

La estructura fija del editor: barra superior, jerarquía, vistas, inspector y consola, con paneles redimensionables.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Ruta `/editor` (cliente), escena elegida en la barra; cuadrícula con divisores arrastrables; tamaños recordados en `localStorage` (con try/catch).
2. Barra: escena, Editar/Jugar (12), deshacer/rehacer con su etiqueta, calidad, estado de guardado (●/✓/⚠).
3. Paneles plegables; tema oscuro sobrio y legible (no el verde de los laboratorios); escritorio primero, móvil solo lectura.
4. Atajos globales registrados en un único mapa (17) y desactivados al escribir en un campo.

## ✅ Success Criteria

- [x] Capturas a 1440×900 y 1920×1080; sin desbordes; navegación por teclado entre paneles.
- [x] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
