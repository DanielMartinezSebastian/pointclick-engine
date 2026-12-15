# Task 20.12 — Colisiones y oclusión fieles al dibujo

**Modelo**: sonnet, revisado por opus con capturas | **Blocks**: 13, 14 | **Blocked by**: —

**Archivos permitidos**: `packages/engine-core/src/**`, `packages/engine-renderer-r3f/src/**` y sus tests, `apps/web-demo/adventure-content/**`, `e2e/smoke-adventure.mjs`, `apps/web-demo/assets-src/generated/postprocess.mjs` (recortes), `public/assets/adventure/background/` (piezas recortadas del propio fondo), docs del contrato y `authoring/01`. **No toques** `app/lab/foreground/**`, `lab-content/foreground/**` ni `public/assets/lab/foreground/**` (Codex, por encargo del owner); léelos.

## 🎯 Objetivo

El owner (2026-12-15): *«No hay colisiones para que el fondo simule tener paredes y barandillas, que deberían ser assets en el pueblo para que el personaje se vea por detrás, y en las pantallas el personaje no se monte por encima de lo que se supone es una pared.»*

Hoy cada escena tiene un suelo rectangular y unos cuantos `floorBlock` aproximados. David puede pisar lo que el dibujo enseña como pared, roca o mueble, y pasa por delante de vallas que deberían taparle.

## 📝 Instructions

1. **Zona transitable fiel al dibujo**: evalúa si basta con muros más finos o si hace falta un **área transitable poligonal** por escena (p. ej. `ground.walkable?: [number, number][]` en coordenadas normalizadas del fondo, más agujeros opcionales), que respeten `findPath`, el clic para caminar, el joystick y el teclado. Si la añades, es aditiva: sin ella, todo igual que hoy. Decide y justifícalo.
2. **Por escena** (las cinco, y el pasillo de la habitación): traza la zona transitable sobre el dibujo (el editor de Codex, `/lab/mask-editor`, exporta polígonos normalizados), de modo que David nunca se monte sobre una pared, roca, mueble o borde pintado, y que las salidas sigan siendo alcanzables.
3. **Pueblo: vallas y barandillas como piezas.** La valla de abajo a la derecha, la de la casa de David, el muro de piedra de las casas y cualquier barandilla deben ser **planos recortados del propio fondo** (`mask` o imagen con alfa) con `baseZ` en su base, de modo que David se vea **detrás** cuando sus pies están detrás y delante cuando no. Si al recortar queda un hueco sin pintar detrás, pide a opus un pedido de imagen ("fondo limpio") en el informe; mientras tanto, usa la capa tal cual.
4. Lo mismo, con criterio, en el resto de escenas donde el dibujo tenga algo que deba tapar a David a cierta profundidad (cama y escritorio de la habitación, pedestal y cajas del backlog, consola de la sala de máquinas). **No** dupliques lo que Codex está preparando en su laboratorio para backlog, sala de máquinas y heap (va en la 20.14).
5. Un test o smoke por escena: David no puede alcanzar puntos dentro de una pared pintada (clic sobre la pared → se para en el borde), y en el pueblo la valla le tapa cuando está detrás (píxeles).

## ✅ Success Criteria

- [ ] Gate técnico y todos los smokes verdes, uno a uno (la máquina va justa de memoria: un solo servidor y nada en paralelo).
- [ ] Capturas por escena con la zona transitable superpuesta, y del pueblo con David detrás y delante de la valla.

## On Complete

Informe a opus (`pointclick`). Sin commit.
