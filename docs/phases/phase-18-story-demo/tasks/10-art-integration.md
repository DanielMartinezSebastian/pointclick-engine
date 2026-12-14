# Task 18.10 — Integración del arte nuevo

**Modelo**: sonnet, revisado por opus con capturas | **Blocks**: 11 | **Blocked by**: 07, 08, 09

**Archivos permitidos**: `apps/web-demo/adventure-content/**`, `apps/web-demo/app/adventure/**`, `apps/web-demo/public/assets/LICENSES-art.md`, `e2e/smoke-adventure.mjs`. Ningún archivo de `packages/`.

## 🎯 Objetivo

Que `/adventure` use solo arte nuevo (más David), con la geometría hecha para cada fondo.

## 📝 Instructions

1. Fondos de las cinco escenas a `/assets/adventure/background/`. Variantes de estado según lo que haya decidido el owner (ver "Lo que admite el motor hoy" en [art-plan.md](../art-plan.md)): capas con `overlays` si existe la primitiva; si no, la puerta y la consola como NPC-decorado (`visibleWhen` y caja de click mínima) y el cubo con `placeItem`.
2. `characters.ts`: `glitch` e `imported` con los frames nuevos; fuera `HELIX` y `sprites/david-glitch`. Si el motor no reproduce un clip una sola vez, el desvanecerse se queda fuera y se anota.
3. Geometría por escena, sin copiar la de la demo: suelo, muros, hotspots, NPCs, ítems y zonas de salida sobre el fondo nuevo, con `spawnPosition` en cada transición. Verifica con capturas de Playwright y míralas.
4. Pantalla final sobre `bg-ending`; tarjeta de título en la intro; mochila y cursores de `ui/` si la ruta lo permite sin tocar `packages/`.
5. Textos `es` y `en`: quita los chistes que dependían del arte prestado ("el pack de iconos era gratis", "o un colmillo") y describe los ítems y hotspots como se ven ahora. Actualiza [design.md](../design.md).
6. `LICENSES-art.md`: sección de arte generado; créditos de la aventura solo con lo que use.

## ✅ Success Criteria

- [ ] `grep` en `adventure-content/` y `app/adventure/` sin `town.jpg`, `mazmorra.jpg`, `volcanico.jpg`, `sciFiLab.jpg`, `personalRoom`, `sprites/helix` ni `david-glitch`.
- [ ] Capturas de las cinco escenas: cada hotspot sobre su objeto, cada salida sobre su puerta.
- [ ] Test headless, `validateContent` y `npm run smoke` verdes.

## On Complete

Marca en `tracking.md`.
