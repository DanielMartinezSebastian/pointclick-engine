# Task 18.08 — Personajes, ítems y UI

**Modelo**: opus (orquesta Codex `imagegen`) | **Blocks**: 10 | **Blocked by**: 06

**Archivos permitidos**: `apps/web-demo/assets-src/generated/**`, `apps/web-demo/public/assets/adventure/items/**` (sustituir), `apps/web-demo/public/assets/adventure/sprites/**` (nuevo), `apps/web-demo/public/assets/adventure/ui/**` (nuevo).

## 🎯 Objetivo

Sustituir el glitch derivado por código, Helix y los iconos CC0 por arte generado del mismo juego.

## 📝 Instructions

1. **Ítems**: recorta los 10 de la hoja aprobada en el piloto, compruébalos sobre la mochila y sobre un fondo, y sustituye los PNG de `public/assets/adventure/items/` con los mismos nombres.
2. **NPC importado**: sobre el idle aprobado, genera por edición 4 frames de habla (solo boca y gesto) y 3 de desvanecerse. Exporta `sprites/imported/imported_idle.png`, `imported_speaking_000N.png`, `imported_vanish_000N.png`.
3. **Glitch**: edición de `public/assets/sprites/david/david_idle.png` según [art-plan.md](../art-plan.md); idle y 4 frames de habla. Exporta en `sprites/glitch/`. David no se modifica.
4. **UI**: icono de mochila, cursor de mano y de lupa a 32 px, tarjeta de título sin texto. En `ui/`.
5. Postproceso: un lienzo común por personaje, alineado por los pies, altura relativa a David fijada en el piloto.
6. Tira o GIF de cada animación: míralo buscando saltos de posición, tamaño o paleta.

## ✅ Success Criteria

- [ ] 10 ítems a 64×64 con transparencia, mismo estilo que los fondos.
- [ ] Frames de cada NPC sin saltos entre sí; el glitch se reconoce como David roto.
- [ ] UI legible a su tamaño final.

## On Complete

Marca en `tracking.md`.
