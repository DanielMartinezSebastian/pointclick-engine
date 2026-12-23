# 02 — Pipeline de capas

## Prerequisites

Tarea 01 aprobada. Leer `mine-layers.mjs`, `mine-dark.mjs` y `hallway-depth.mjs` (mismo estilo y `--check`).

## Action

Escribir `forest-layers.mjs`, `forest-dark.mjs` y `forest-depth.mjs` en `assets-src/generated/` según
[art-plan](../art-plan.md): recorte de magenta, lienzo 2560×1440, versiones oscuras, emisivas (ventanas, luna,
cristal de faroles), mapas de profundidad de `ground-far`, `ground-mid` y `main`, `forest-void.png`, troceado de
props y `forest-layers.json`. Salida en `public/assets/demos/night-forest/`. Tests de lo puro (rampas, umbrales).

## Success Criteria

`node …` reproduce todo; `--check` detecta deriva. Alfa limpio sobre fondo claro y oscuro; emisivas solo donde
brilla algo; mapas sin saltos bruscos. Nada fuera de `assets/demos/night-forest/`.

## On Complete

Marcar tracking con una hoja de contacto de capas (en `output/`, no en `public/`).
