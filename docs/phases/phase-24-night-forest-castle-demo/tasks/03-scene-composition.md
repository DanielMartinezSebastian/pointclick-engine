# 03 — Composición de la escena

## Prerequisites

Tareas 01–02; Adventure cerrada. Leer [scene-plan](../scene-plan.md) y el patrón de `demo-content/city-cinematic/`.

## Action

Crear `demo-content/night-forest/` y la ruta `/demos/night-forest` (sin tocar Adventure). **Primero** comprobar el plan A
(fondo vacío + planos): que el suelo `depth: 0` reciba luces y sombras como el fondo; si no, plan B. Montar los 11 planos,
`camera.follow`, `depthScale`, `walkable`, hotspots y el farol de mano. Alinear los corredores con `rect` hasta que el
castillo asome a dos tercios del recorrido.

## Success Criteria

`validateContent` limpio. Al andar de lado se ven seis o más velocidades de parallax; los clics, las oclusiones
(`baseZ`) y el paso de David por detrás de los troncos funcionan; ningún borde de capa asoma con la cámara a tope.

## On Complete

Marcar tracking con capturas (`output/`) y la decisión plan A/B.
