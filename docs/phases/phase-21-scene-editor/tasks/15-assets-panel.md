# Task 21.15 — Panel de recursos

**Modelo**: sonnet | **Blocks**: — | **Blocked by**: 05

**Archivos permitidos**: `apps/web-demo/app/editor/**`.

## 🎯 Objetivo

Explorar las imágenes de `public/assets` y asignarlas arrastrando a los campos de imagen.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Listado en el servidor al cargar la página (como `page.tsx` del afinador), con miniaturas y filtro.
2. Arrastrar a un campo de imagen o a la vista crea o cambia un plano con esa imagen.
3. Detectar por el nombre las parejas de imagen oscura, emisiva y de normales, y ofrecerlas.

## ✅ Success Criteria

- [ ] Smoke: arrastrar una imagen crea un plano visible en la vista de juego.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
