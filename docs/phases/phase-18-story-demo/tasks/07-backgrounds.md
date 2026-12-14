# Task 18.07 — Fondos de la aventura

**Modelo**: opus (orquesta Codex `imagegen`) | **Blocks**: 10 | **Blocked by**: 06

**Archivos permitidos**: `apps/web-demo/assets-src/generated/**`, `apps/web-demo/public/assets/adventure/background/**` (nuevo).

## 🎯 Objetivo

Los fondos restantes en el estilo aprobado, cada uno contando su puzzle.

## 📝 Instructions

1. Un prompt por fondo en `prompts/`: `bg-backlog`, `bg-engine`, `bg-heap`, `bg-ending`, con el bloque de `style.md`, el tema y los hotspots de su fila en [art-plan.md](../art-plan.md).
2. Referencias en cada llamada: David, `bg-room` y `bg-town` aprobados.
3. Por fondo: 2–3 variantes y hoja de contacto con David a escala; elige y anota el motivo en el prompt.
4. Variantes de estado por edición sobre el fondo elegido, no de cero: `bg-room-door`, `bg-heap-bucket`, `bg-engine-ok`. Compara con el original: solo cambia lo indicado.
5. `postprocess.mjs` y copia a `public/assets/adventure/background/<id>.jpg` (calidad 88), incluidos `bg-room` y `bg-town` del piloto.
6. Rejilla final con los seis fondos para juzgar el conjunto.

## ✅ Success Criteria

- [ ] Seis fondos y tres variantes a 1920×1080 en `public/assets/adventure/background/`.
- [ ] Cada hotspot y cada salida se reconocen sin explicación; los chistes visuales no tapan los hotspots.
- [ ] En la rejilla ningún fondo desentona.
- [ ] Prompts finales en el repo; `raw/` fuera de git.

## On Complete

Marca en `tracking.md`.
