# Task 18.06 — Biblia de estilo y piloto

**Modelo**: opus (orquesta Codex `imagegen`) | **Blocks**: 07, 08 | **Blocked by**: —

**Archivos permitidos**: `apps/web-demo/assets-src/generated/**` (nuevo), `.gitignore` (añadir `apps/web-demo/assets-src/generated/raw/`). Nada de `public/` ni de `adventure-content/`. No toques `apps/web-demo/next.config.ts`.

## 🎯 Objetivo

Fijar el estilo del juego con tres piezas aprobadas antes de producir el resto.

## 📝 Instructions

1. Escribe `assets-src/generated/style.md` con el bloque de estilo de [art-plan.md](../art-plan.md), y los prompts `prompts/bg-room.md`, `prompts/bg-town.md`, `prompts/items-sheet.md` y `prompts/npc-imported.md`.
2. Genera con `codex exec` (skill `imagegen`, modo integrado) usando `public/assets/sprites/david/david_idle.png` como referencia de estilo: `bg-room` primero; cuando esté aprobado, úsalo también como referencia para `bg-town`, la hoja de ítems y el idle del NPC importado. 2–3 variantes de cada uno en `raw/<id>/vN.png`.
3. Escribe `postprocess.mjs` (fondos a 1920×1080, ítems a 64×64 sin suavizado, NPC alineado por los pies) y compara con y sin la reducción ×1/3 + ampliación.
4. Monta `raw/pilot-contact.png`: habitación y pueblo lado a lado con David superpuesto a escala, los 10 ítems a 64 px y el NPC junto a David.
5. Mírala. Itera con un cambio de prompt por vuelta hasta que pase los criterios, y enséñasela al owner.

## ✅ Success Criteria

- [ ] Habitación, pueblo, ítems y NPC parecen del mismo juego que David: píxel, contorno, sombreado y cámara.
- [ ] Cada fondo muestra todos los hotspots y salidas de su fila en [art-plan.md](../art-plan.md), sin personajes ni marcas de agua.
- [ ] Los 10 ítems se reconocen a 64 px.
- [ ] Aprobación del owner sobre la hoja de contacto: es el gate de 07 y 08.

## On Complete

Anota en `style.md` qué cambios del prompt funcionaron y cuáles no. Marca en `tracking.md`.
