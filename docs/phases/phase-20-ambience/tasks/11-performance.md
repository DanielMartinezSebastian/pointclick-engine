# Task 20.11 — Rendimiento de la luz y las capas

**Modelo**: sonnet | **Blocks**: 10 | **Blocked by**: 04, 09 (hechas)

**Archivos permitidos**: `packages/engine-renderer-r3f/src/**` y sus tests, `packages/engine-core/src/**` si hace falta, `apps/web-demo/adventure-content/**` (solo el nivel de calidad), `docs/perf/README.md` (añadir una sección "después"). No toques `e2e/bench-fps.mjs` (es de Codex; úsalo), `SpeechBubble.tsx` (C-009 de Codex) ni `app/adventure/**` (C-007 de Codex).

## 🎯 Objetivo

Con luz en las cinco escenas, `smoke-adventure` pasó de 366 a 577 s con render por software, y el bench de Codex (`docs/perf/README.md`) marca `/lab/planes` y `/lab/depth` entre 5 y 10 fps en escritorio. Antes de llevar la ambientación a móvil: medir, encontrar dónde se va el tiempo y recortarlo sin cambiar el aspecto.

## 📝 Instructions

1. **Medir antes**: `npm run bench:fps` con la demo en marcha y sin nada más corriendo. Añade `/adventure` en el heap y en la sala de máquinas si el bench no los cubre (pide el cambio a opus en el informe en vez de tocar el script).
2. **Perfilar**: dónde se va el tiempo de GPU y CPU por frame (pases del composer, muestras de desenfoque, número de texturas por fragmento en el shader del fondo, planos que se pintan a pantalla completa, glifos instanciados, `useFrame` con trabajo en JS).
3. **Recortar**, cada cosa con su medida:
   - El shader del fondo no debe muestrear `dark`, `emissive`, el mapa de flujo ni el desenfoque cuando la escena no los usa (variantes del shader con `defines`, no ramas en tiempo de ejecución).
   - Planos que no ocupan toda la pantalla: geometría ajustada a su `rect` o a su máscara, no un cuadrado completo.
   - Nada de trabajo por frame en JS que pueda hacerse al cambiar el estado.
   - **Calidad automática**: si el renderer es de software, o el dispositivo es táctil con poca memoria, bajar a `low` por defecto, salvo que el host fije la calidad. Documenta el criterio.
4. **Medir después** y añade a `docs/perf/README.md` una tabla "después" con las mismas condiciones, y el tiempo de `smoke-adventure`.
5. Ningún cambio visible en calidad `medium`/`high`: compara capturas antes y después de las cinco escenas y de `/lab/planes`.

## ✅ Success Criteria

- [ ] Gate técnico y todos los smokes verdes, uno a uno.
- [ ] Mejora medida en las rutas pesadas y en `smoke-adventure`, con la tabla antes/después.
- [ ] Capturas antes/después sin diferencias visibles en `medium`.

## On Complete

Informe a opus (`pointclick`). Sin commit.
