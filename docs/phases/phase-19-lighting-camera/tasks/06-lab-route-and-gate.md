# Task 19.06 — Ruta `/lab/lighting` y gate

**Modelo**: sonnet, revisado por opus | **Blocks**: medio plazo (07–09) | **Blocked by**: 02, 03, 04, 05

**Archivos permitidos**: `apps/web-demo/app/lab/**` (nuevo), `apps/web-demo/lab-content/**` (nuevo), `e2e/smoke-lab.mjs` (nuevo), script `smoke` de `package.json` raíz.

## 🎯 Objetivo

Probar la luz y los efectos en una escena real, sin tocar `/` ni `/adventure`.

## 📝 Instructions

1. Escena `lab-lighting` con las capas de 19.05, una lámpara de escena (`point`) que se enciende con un interruptor (hotspot + flag) y el ítem `flashlight` en el suelo. Al cogerlo y "usarlo" se enciende la luz del jugador.
2. `camera.effects` con viñeta y grano suaves, y un hotspot que cambia el foco al fondo y vuelve (`act.focus`).
3. Selector de calidad en la UI de la ruta (`low`, `medium`, `high`).
4. `e2e/smoke-lab.mjs`: entra, coge la linterna, la enciende, camina en las cuatro direcciones y captura; mide los fps medios durante 5 s en cada nivel de calidad y los imprime.

## ✅ Success Criteria

- [ ] Gate técnico y `npm run smoke` verdes, incluido el nuevo.
- [ ] Capturas revisadas por opus: oscuridad legible, cono correcto, emisivos visibles, sprite teñido.
- [ ] fps medidos y anotados en el README de la fase (escritorio; móvil emulado a 390×844 con CPU ×4 más lenta).

## On Complete

Informa a opus (`pointclick`). Opus decide con el owner si la luz entra en la aventura.
