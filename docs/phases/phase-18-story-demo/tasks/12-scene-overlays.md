# Task 18.12 — Capas de escena condicionales (`overlays`)

**Modelo**: sonnet | **Blocks**: 10 | **Blocked by**: 09 (toca los mismos archivos del viewport)

**Archivos permitidos**: `packages/engine-core/src/**`, `packages/engine-renderer-r3f/src/**` y sus tests, `docs/LIBRARY_API_CONTRACT_V1.md`, `docs/authoring/01-scenes-and-hotspots.md`. No toques `apps/web-demo/next.config.ts` (cambio local del owner) ni uses `git checkout/restore/stash/reset/clean`.

## 🎯 Objetivo

Implementar [ADR-0011](../../../decisions/0011-scene-overlays.md): capas de imagen a pantalla completa sobre el fondo, visibles según una condición.

## 📝 Instructions

1. **Core**: tipo `SceneOverlay = { id: string; image: string; when?: Condition }`, exportado. Campo `overlays?: SceneOverlay[]` en `GameSceneConfig` (`game/runtime/types.ts`) y en `GameScene` (`game/types/index.ts`), y paso por `toRuntimeScene` (`game/runtime/registry.ts`).
2. **`validateContent`**: error si dos capas de una escena comparten id o si `image` está vacía; las condiciones de `when` se validan igual que las de los NPCs.
3. **Renderer**: junto a `SceneBackgroundPlane` (`viewport/GameViewportView.tsx`), un plano por capa visible, con el mismo tamaño, ajuste y posición que el fondo, un poco por delante en z y por detrás de ítems y personajes. Visibilidad con `evaluateCondition` sobre el estado, recalculada al cambiar (como `visibleNpcs.ts`): la parte pura va en una función aparte con test. Precarga las texturas de todas las capas de la escena al cargar el fondo.
4. Las capas no reciben clicks ni colisión.
5. Tests: core (tipos, `toRuntimeScene`, `validateContent`) y renderer (selección pura de capas visibles).
6. Documenta el campo en `docs/LIBRARY_API_CONTRACT_V1.md` y en `docs/authoring/01-scenes-and-hotspots.md`, con un ejemplo corto.

## ✅ Success Criteria

- [ ] Gate técnico verde con los tests nuevos.
- [ ] `npm run smoke` verde: ninguna escena existente cambia.
- [ ] Prueba manual con una escena de `/adventure` y una capa provisional (cualquier PNG transparente) que aparece al poner un flag, con captura antes y después. La prueba no se commitea.

## On Complete

Informa a opus (`pointclick`): archivos tocados, salida del gate y del smoke, capturas. Opus revisa y commitea.
