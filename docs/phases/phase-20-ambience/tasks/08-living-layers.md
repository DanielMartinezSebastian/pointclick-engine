# Task 20.08 — Capas vivas en el motor (flow, glyphs y luz emitida)

**Modelo**: sonnet | **Blocks**: 09 | **Blocked by**: 05 (hecha)

**Archivos permitidos**: `packages/engine-core/src/**`, `packages/engine-renderer-r3f/src/**` y sus tests, `docs/LIBRARY_API_CONTRACT_V1.md`, `docs/authoring/01-scenes-and-hotspots.md`, `apps/web-demo/app/lab/planes/**` y `e2e/smoke-planes.mjs` (para probarlo). No toques `/lab/magma` ni `lab-content/magma` (son de Codex; léelos) ni `/adventure` (lo integra la 09).

## 🎯 Objetivo

[ADR-0015](../../../decisions/0015-ambient-lights-and-scene-planes.md), punto 4: que un plano de escena pueda ser una capa viva, y que su luz llegue a la escena. Codex hizo el prototipo en `/lab/magma` (commit d5d1cef) con la lógica pura en `apps/web-demo/lab-content/magma/model.ts`: **súbela al motor** en vez de reinventarla, y conserva sus tests.

## 📝 Instructions

1. **Core**: en `ScenePlane`, `living?: { flow?: { speed; direction?; path?: Polyline; pulse? }; glyphs?: { path: Polyline; charset?: string; speed; spacing; size?; color?; seed? }; emit?: { count; color; intensity; radius; profile?; along?: "path" } }`, con `Polyline = { points: [number, number][]; widths?: number[] }` normalizada al plano. Funciones puras (las del prototipo): longitud y punto/tangente a una distancia, posiciones de glifos en el tiempo, y `planeEmittedLights(plane, timeMs, mapToWorld)` → `SceneLight[]`. Validación de rutas y parámetros.
2. **Renderer**: un plano con `living.flow` desplaza su textura a lo largo de la ruta (o la dirección) con el reloj del runtime; uno con `living.glyphs` dibuja los caracteres instanciados desde un atlas generado en el cliente. Respeta `prefers-reduced-motion` (quieto) y pausa con la pestaña oculta, como ADR-0013.
3. **Luz emitida**: `collectLights` añade las luces emitidas por los planos vivos visibles, con su desplazamiento de plano, y cuentan para el tope de calidad después de la del jugador. Tiñen sprites e ítems como cualquier otra luz.
4. **Laboratorio**: en `/lab/planes`, un plano vivo de prueba en el hueco de la puerta (un pasillo con un "río" de glifos) que emita luz sobre David. Amplía `smoke:planes`: los píxeles del plano vivo cambian entre dos instantes, no cambian con movimiento reducido y David se aclara al acercarse.
5. Tests puros: ruta, glifos, luces emitidas, y `collectLights` con y sin planos vivos.

## ✅ Success Criteria

- [ ] Gate técnico y todos los smokes verdes, uno a uno (sin planos vivos, nada cambia).
- [ ] Capturas del laboratorio en dos instantes y con David cerca y lejos.

## On Complete

Informe a opus (`pointclick`). Sin commit.
