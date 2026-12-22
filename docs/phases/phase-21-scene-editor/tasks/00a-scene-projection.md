# Task 21.00a — Proyección de cámara única en el core

**Modelo**: sonnet | **Blocks**: 00b, 00c, 08, 09 | **Blocked by**: —

**Archivos permitidos**: `packages/engine-core/src/**`, `packages/engine-renderer-r3f/src/**`, `apps/web-demo/**` (sustituir copias).

## 🎯 Objetivo

Una sola definición de la cámara fija y sus conversiones (píxel ↔ mundo, fila del suelo, altura), en el core; hoy está copiada en 10 archivos (revisión 2026-12-22, punto 2).

Contexto: [revisión del motor](../../../reviews/2026-12-22-engine-review.md) y [README de la fase](../README.md).

## 📝 Instructions

1. `SceneCamera` (posición, inclinación, alto visible, encuadre en píxeles) y `DEFAULT_SCENE_CAMERA` con los valores actuales.
2. `sceneProjection(camera)`: `worldToPixel`, `pixelToWorld`, `floorZ`, `floorRow`, `heightAt`, `unit`, vista de sombras. Pura y con tests.
3. Sustituir las copias: `cameraConstants` del renderer, valor por defecto del shader, `depthScale`, `layout.ts`, el afinador y los laboratorios (incluido el GLSL generado).
4. Sin cambios de resultado: `layout.ts` produce exactamente los mismos números (test con todas las escenas).

## ✅ Success Criteria

- [ ] Ninguna constante de cámara fuera de `sceneProjection` (grep de `0.24`, `19.28`, `5.4`).
- [ ] Smokes de iluminación, planos y editor verdes.
- [ ] Tipos, lint y tests verdes.

## On Complete

Informe a opus con los resultados literales.
