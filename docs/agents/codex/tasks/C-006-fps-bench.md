# C-006 — Medidor de fps por ruta y nivel de calidad

**Fases**: 19 (tarea 06) y 20 (tarea 10)

## Contexto

Los gates de luz y ambientación piden fps medidos por nivel de calidad (`low`, `medium`, `high`) en escritorio y en móvil emulado, y nadie lo ha hecho. El headless de Playwright usa render por software (swiftshader): sus números no son los de una GPU real, pero sí sirven para **comparar** rutas y niveles entre sí y detectar regresiones.

## Archivos permitidos

- `e2e/bench-fps.mjs` (nuevo) y su línea `bench:fps` en el `package.json` raíz
- `docs/perf/README.md` (nuevo) con la tabla de resultados y cómo leerla
- `docs/agents/codex/**`

## Pasos

1. Mide con `requestAnimationFrame` durante 5 s, tras 2 s de calentamiento: media de fps, percentil 5 y fotogramas por encima de 50 ms.
2. Rutas: `/`, `/adventure` (pasada la intro, en la habitación), `/lab/lighting` (con la linterna `flame` y una lámpara), `/lab/planes`, `/lab/magma`, `/lab/depth`. Cada una en `low`, `medium` y `high` cuando la ruta tenga selector de calidad (si no, solo una vez).
3. Dos perfiles: escritorio 1280×720 y móvil 390×844 con CPU ralentizada ×4 (CDP `Emulation.setCPUThrottlingRate`).
4. Si hay GPU disponible, prueba también sin swiftshader y anótalo; si no, indica que los números son de render por software.
5. Salida: tabla en consola y JSON en `output/perf/`. Copia la tabla al `docs/perf/README.md` con fecha, commit y máquina.

## Criterios

- `npm run bench:fps` termina sin errores y la tabla está en `docs/perf/README.md`. Informe en `reports/C-006.md`.
