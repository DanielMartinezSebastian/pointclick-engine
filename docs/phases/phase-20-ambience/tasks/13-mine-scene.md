# Task 20.13 — La mina como escena nueva entre el pueblo y el backlog

**Modelo**: sonnet, revisado por opus | **Blocks**: 10 | **Blocked by**: 12

**Archivos permitidos**: `apps/web-demo/adventure-content/**`, `public/assets/adventure/background/` (exportar el arte de la mina), el motor si hace falta (aditivo), `e2e/smoke-adventure.mjs`, `docs/phases/phase-18-story-demo/design.md` (escenas y conexiones). Lee `app/lab/foreground/**`, `lab-content/foreground/mine.ts` y `public/assets/lab/foreground/mine/` (Codex), sin modificarlos.

## 🎯 Objetivo

Decisión del owner (2026-12-15): el túnel de la mina (Q-031, `mine-tunnel` v2, aprobado por él) es **una escena jugable nueva**, `adv-mine`, entre el pueblo y el backlog. David la recorre con las rocas de primer plano que Codex preparó en `/lab/foreground?scene=mine` siempre delante.

## 📝 Instructions

1. Conexiones: `adv-town → adv-mine` por la puerta de la mina (sigue bloqueada hasta `backlog.open`, con su frase), `adv-mine → adv-backlog` al fondo del túnel (el brillo violeta), y las vueltas, todas con `spawnPosition`. El orden de los puzzles no cambia.
2. Arte: el fondo limpio y las dos capas de roca de `public/assets/lab/foreground/mine/` (y lo que diga su README). Expórtalos a `public/assets/adventure/background/` con nombres `bg-mine*`. Si falta su versión oscura o emisiva, pídela a opus en el informe y usa la luz sin ellas.
3. Escena: `depthScale`, zona transitable fiel (20.12), las rocas como planos que **siempre** tapan a David (como en el laboratorio: `depth` positivo, sin `baseZ`), luz (el farol colgado como `flame`, el brillo violeta del fondo como área), `camera.follow` moderado y textos `es`/`en` (nombre de la escena y, si hace falta, un hotspot como el farol o las cajas TODO, sin añadir puzzles).
4. Contenido y tests: `validateContent` sin avisos; el test headless de la aventura recorre la mina; `smoke-adventure` pasa por ella (actualiza las posiciones).
5. Actualiza la tabla de escenas y conexiones de `design.md`.

## ✅ Success Criteria

- [ ] Gate técnico y todos los smokes verdes, uno a uno.
- [ ] Capturas de la mina con David delante de las rocas, detrás de ellas y en las dos salidas.

## On Complete

Informe a opus (`pointclick`). Sin commit.
