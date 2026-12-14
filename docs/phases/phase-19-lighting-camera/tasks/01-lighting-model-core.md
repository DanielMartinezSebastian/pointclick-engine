# Task 19.01 — Modelo de luz en el core

**Modelo**: sonnet | **Blocks**: 02, 03, 04 | **Blocked by**: 18.12 (`overlays`)

**Archivos permitidos**: `packages/engine-core/src/**` y sus tests, `docs/LIBRARY_API_CONTRACT_V1.md`, `docs/authoring/01-scenes-and-hotspots.md`. No toques `apps/web-demo/next.config.ts` ni uses `git checkout/restore/stash/reset/clean`.

## 🎯 Objetivo

Declarar la luz y los efectos de cámara como dato, y escribir la función de luz de referencia ([ADR-0012](../../../decisions/0012-layered-lighting-and-camera-effects.md)).

## 📝 Instructions

1. Tipos nuevos, todos opcionales, en `GameSceneConfig` y `GameScene` (pasan por `toRuntimeScene`):
   - `lighting?: { ambient: { color: string; intensity: number }; dark?: string; emissive?: string; lights?: SceneLight[] }`.
   - `SceneLight = { id; kind: "point" | "spot"; position: GameVec3; color: string; intensity: number; radius: number; direction?: GameVec3; angle?: number; softness?: number; when?: Condition }`.
   - `camera?: { effects?: { vignette?: number; grain?: number; chromaticAberration?: number; focus?: { mode: "layers"; background?: number; foreground?: number; sprites?: number } } }` (radios de desenfoque en px a 1080p).
2. Luz del jugador: `playerLight?: Omit<SceneLight, "position" | "direction"> & { offset?: GameVec3 }` en la configuración del runtime (no en la escena: la lleva el jugador entre escenas). Su `when` decide si está encendida.
3. Función pura `evaluateLight(lights, point, ambient) → { color: [r,g,b]; intensity: number }`: caída radial suave (`smoothstep` de `radius` a 0), cono para `spot` con `angle` y `softness`, suma limitada a 1. Exportada. Sin dependencias de renderer.
4. Helper `facingToDirection(facing)` para orientar la luz del jugador según el sprite.
5. `validateContent`: ids únicos por escena, `intensity` ≥ 0, `radius` > 0, `angle` en (0, π), condiciones válidas.
6. Tests de `evaluateLight` (punto, cono dentro y fuera, suma, ambiente) y de la validación.

## ✅ Success Criteria

- [ ] Gate técnico verde; ninguna escena existente cambia.
- [ ] `evaluateLight` documentada con la fórmula, para que otro renderer la reimplemente igual.

## On Complete

Informa a opus (`pointclick`). Sin commit.
