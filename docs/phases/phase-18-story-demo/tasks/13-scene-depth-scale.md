# Task 18.13 — Escala de personajes por escena

**Modelo**: sonnet, revisado por opus con capturas | **Blocks**: 11 | **Blocked by**: —

**Archivos permitidos**: `packages/engine-core/src/**`, `packages/engine-renderer-r3f/src/**` y sus tests, `apps/web-demo/adventure-content/**`, `e2e/smoke-adventure.mjs`, `docs/LIBRARY_API_CONTRACT_V1.md`, `docs/authoring/01-scenes-and-hotspots.md`. No toques `next.config.ts` ni uses `git checkout/restore/stash/reset/clean`.

## 🎯 Objetivo

Petición del owner (2026-12-14): **junto a una puerta, David mide algo menos que ella, y cuanto más se acerca a la cámara más grande se ve, siempre que quepa.**

Hoy no pasa: `spriteScaleAtDepth` interpola entre `DEPTH_FAR_Z = -16` y `DEPTH_NEAR_Z = 8`, constantes globales, y se topa en z > 8. En los fondos nuevos el suelo por debajo de la fila ~730 (la mayor parte) cae en z > 7.8, así que David apenas cambia de tamaño. Además cada fondo tiene su perspectiva: no hay una escala global válida.

## 📝 Instructions

1. **Core** (aditivo): campo opcional en `GameSceneConfig` y `GameScene`, que pasa por `toRuntimeScene`:
   `depthScale?: { far: { z: number; height: number }; near: { z: number; height: number }; maxHeight?: number }`.
   `height` es la altura en mundo del sprite de un personaje de tamaño por defecto (David). La altura es **lineal en z y se extrapola** fuera de [far.z, near.z]; se limita a [0.5, `maxHeight` ?? 0.62 × `WORLD_VIEW_HEIGHT`]. Función pura exportada `characterHeightAt(depthScale, z)`. Validación: alturas > 0, `far.z < near.z`.
2. **Renderer**: con `depthScale` en la escena, jugador, NPCs y el factor de radio de las luces (`radiusDepthFactor`) usan `characterHeightAt` (escala del sprite = altura / 2, multiplicada por `size[1] / DEFAULT_CHARACTER_SIZE[1]` para personajes de otro tamaño). Sin `depthScale`, exactamente lo de hoy. El colisionador del jugador sigue a la escala como ahora.
3. **Contenido**: helper en `layout.ts`, `depthScaleRows({ by, px }, { by, px }, maxPx?)`, que pasa una fila del fondo a z (`floorZ`) y una altura en píxeles del fondo a altura de mundo (px × `UNIT` / cos(0,24)). Calibración de partida, en píxeles del fondo de 1920×1080 (altura de David con los pies en esa fila):

   | Escena | Fila lejana → altura | Fila cercana → altura | Referencia medida |
   |---|---|---|---|
   | adv-room | 665 → 420 | 1040 → 620 | Puerta del fondo: 495 px |
   | adv-town | 490 → 180 | 915 → 230 | Puerta de la mina: 210 px (fila ~480); puerta de la casa de David: 255 px (fila ~915) |
   | adv-backlog | 660 → 400 | 1040 → 600 | Estanterías del fondo: ~525 px |
   | adv-engine | 730 → 430 | 1060 → 620 | Puerta de la izquierda: ~510 px |
   | adv-heap | 610 → 260 | 1060 → 440 | Sin puerta; escalera de la izquierda |

   Tope: 0.62 de la vista (~670 px).
4. Revisa con capturas de cada escena: David junto a cada puerta (algo más bajo que ella) y en primer plano (más grande). Ajusta los números si algo se ve mal y anota los finales en el informe. Comprueba también a HERO_01 sobre su pedestal y al glitch.
5. Las posiciones del smoke pueden cambiar si un sprite más grande tapa un objetivo (como pasó con la mina): ajústalas.

## ✅ Success Criteria

- [ ] Gate técnico y `npm run smoke` verdes (sin `depthScale`, `/` no cambia).
- [ ] Capturas por escena junto a la puerta y en primer plano, revisadas.
- [ ] Tests de `characterHeightAt` (interpolación, extrapolación y límites) y de la validación.

## On Complete

Informe a opus (`pointclick`) con los valores finales y las capturas. Sin commit.
