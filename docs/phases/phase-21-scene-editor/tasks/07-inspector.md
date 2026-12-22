# Task 21.07 — Inspector por esquema

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: 05

**Archivos permitidos**: `apps/web-demo/app/editor/**`, `apps/web-demo/editor-model/**`.

## 🎯 Objetivo

Propiedades del elemento activo generadas desde un esquema por tipo, con solo lo que admite el motor.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Esquema por tipo: campo, tipo (número, vector, color, enum, imagen, polígono, condición de solo lectura), rango, unidad y ayuda corta.
2. Número: arrastrar sobre la etiqueta cambia el valor (como Blender); valor editable siempre visible; unidades explicadas.
3. Secciones plegables, con las avanzadas cerradas. Errores de validación junto al campo.
4. Multiselección: editar lo común; «—» si los valores difieren.
5. Reutilizar las validaciones de `lab-content/scene-tuner/model.ts` y `adventure-content/lighting-rig.ts`.

## ✅ Success Criteria

- [ ] Todos los campos de luces, partículas y planos editables; tests del esquema contra los tipos del core.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
