# Task 18.09 — Fallos del movimiento

**Modelo**: sonnet | **Blocks**: 10 | **Blocked by**: — (en paralelo con 06–08)

**Archivos permitidos**: `packages/engine-core/src/**`, `packages/engine-renderer-r3f/src/**` y sus tests. No toques `apps/web-demo/next.config.ts` (cambio local del owner) ni uses `git checkout/restore/stash/reset/clean`.

## 🎯 Objetivo

Corregir los tres fallos que destapó la aventura (README, "Estado al 2026-10-12"): con fondos nuevos y salidas pintadas, aparecer siempre en el mismo sitio se nota mucho más.

## 📝 Instructions

1. Lee la deuda de los dos sistemas de movimiento anotada en la Fase 17 y localiza dónde divergen.
2. `spawnPosition` de una transición: el renderer coloca al jugador ahí al llegar, no en `playerSpawn`.
3. `approach` de un hotspot: `walkTo` lleva al punto pedido, no devuelve al jugador al spawn.
4. Límite de z ≈ 23.8: el jugador alcanza `ground.maxZ`.
5. Un test por fallo que falle antes del arreglo. Sin cambios en la API pública; si hicieran falta, para y repórtalo.

## ✅ Success Criteria

- [ ] Gate técnico verde con los tres tests nuevos.
- [ ] `npm run smoke` verde (`/`, `/example-minimal`, `/adventure`).
- [ ] Captura en `/adventure` volviendo del backlog al pueblo: el jugador aparece junto a la mina.

## On Complete

Actualiza la lista de fallos del README y marca en `tracking.md`.
