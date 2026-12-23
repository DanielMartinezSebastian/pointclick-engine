# Fase 24 — plan de escena y uso del motor

Cómo se monta la escena `night-forest` con lo que ya hay. Los valores son **punto de partida**: se ajustan en
la tarea 03/04 mirando la escena. Referencias: [planos y parallax](../../authoring/06-ambience.md), ADR-0012,
0014, 0015, 0016, 0017, 0020 y [0023 (clima)](../../decisions/0023-screen-weather.md).

## 1. Arquitectura de capas

Un plano de `depth < 0` se pinta **encima** del fondo, no debajo: el fondo siempre es lo más bajo. Por eso:

- **Plan A (por defecto):** el fondo `image` es `forest-void.png` (liso, casi negro) y **todo son planos** con
  imagen, en este orden de array (de lejos a cerca; el orden fija el pintado entre planos sin `baseZ`).
- **Plan B (si el plan A no da suelo correcto):** la placa jugable es el fondo y el resto entra por un hueco
  `mask` (flujo de las ventanas, ADR-0016). Mismos assets. **Verificarlo primero en la tarea 03**: que el suelo de un
  plano `depth: 0` reciba luces, sombras de sprite y la linterna como lo haría el fondo.

Todas las imágenes comparten lienzo 2560×1440 → `rect: [-1/6, -1/6, 4/3, 4/3]`. Margen necesario por
lado = `|depth| × follow.x × 56 px` (a `follow.x = 3.5`: ≤ 186 px < 320 disponibles).

## 2. Planos

| id | image / dark / emissive / depthMap | depth | group | baseZ | Notas |
|----|------|------|------|------|------|
| sky | sky | -0.93 | far | — | `receivesLight:false`; la luna lleva emisiva |
| castle | castle, dark, emissive | -0.85 | far | — | ventanas emisivas + luces `when` |
| far-trees | far-trees, dark | -0.70 | far | — | |
| ground-far | ground-far, dark, depthMap | -0.60 | far | — | camino que sube al portón |
| mid-a | mid-a, dark | -0.50 | mid | — | tapa el castillo en el arranque |
| mid-b | mid-b, dark | -0.30 | mid | — | `castShadow` desde los faroles |
| ground-mid | ground-mid, dark, depthMap | -0.30 | mid | — | |
| main | main, dark, depthMap | 0 | — | — | suelo jugable |
| trunks-near | trunks-near, dark | +0.25 | — | z de sus pies | David pasa por detrás; `castShadow` |
| foreground | foreground | +0.60 | — | — | `receivesLight:false`, `focus: 2` |
| foreground-close | foreground-close | +0.90 | — | — | `receivesLight:false`, `focus: 6` |

Reveal del castillo: con `follow.x = 3.5` la cámara recorre 7 unidades (~392 px del plano de juego). El castillo
(factor 0.15) se mueve ~59 px; `mid-b` (0.70), ~274 px: se desliza **~215 px respecto al castillo**, más que el
hueco de 269 px de `mid-b`. Los corredores de `far-trees` (50–68 %), `mid-a` (30–48 %) y `mid-b` (52–66 %) deben
alinearse hacia **dos tercios del recorrido**; se ajusta con el `rect` de cada plano, no regenerando. Con la
cámara a la izquierda, los troncos tapan el castillo; a la derecha, lo ven entero.

## 3. Cámara y escala

`camera.follow: { x: 3.5, y: 0.5, smoothing: 0.45 }` (la vista se acerca ~×1.26 para no enseñar bordes;
`followViewHeight`). `effects: { vignette: 0.4, grain: 0.07, chromaticAberration: 0.015, focus: { mode: "layers",
background: 2, foreground: 3, sprites: 0 } }`. `depthScale` con dos puntos (`far` en el camino lejano, `near` en
el delantero) para que David encoja al subir. Camino jugable (`ground.walkable`) en la banda 70–92 % de `main`,
con huecos en la estaca, la señal y el santuario. 2–3 `walls` invisibles en el borde.

## 4. Luz (ADR-0012/15/16/17/20)

- **Ambiente**: `ambient { color: "#2a3a5c", intensity: 0.16 }` y `dark` por plano: lo que la luz no toca, casi negro azulado.
- **Luna**: una luz grande y fría (`#9fb4ff`, intensidad baja, `groups: ["far","mid"]`) que recorta siluetas y
  da el contraluz; su `castShadow` desde `mid-b` y `trunks-near` echa sombras largas hacia el espectador.
- **Faroles del camino** (2–3, sin `groups` = suelo y sprites): `#ffb45a`, `profile: "flame"` (vaivén) en uno y
  `"bulb"` (cae y vuelve) en otro; `halo`; `castShadow` de troncos y señal sobre el suelo.
- **Castillo**: 3–4 luces puntuales ámbar (`groups: ["far"]`, `profile: "flame"`, `when` el flag `castle-seen`),
  sobre las ventanas emisivas: que **se enciendan** al pasar por el claro.
- **Linterna de David** (`playerLight`, `from: "held-tip"`, `pitch` ~0.5, `fill` cálido, `castShadows`), con lens
  flare y halo del motor; el farol de mano es un ítem con `litWhen`.
- **Sombras de sprite** (`spriteShadows`): `maxLights: 3`, `contact: 0.6`.
- Capas `foreground*` con `receivesLight:false`: marco casi negro que la linterna no ilumina.

## 5. Atmósfera y clima

```ts
atmosphere: [
  { group: "far", night: 1, fog: { color: "#1c2a44", density: 0.65, near: 0.4, far: 0.95 }, exposure: 0.9 },
  { group: "mid", night: 1, fog: { color: "#1a2740", density: 0.35, near: 0.2, far: 0.7 } },
],
weather: [
  { when: { flag: "storm" }, mist: { color: "#7a8aa8", density: 0.5, height: 0.6 },
    precipitation: { kind: "rain", intensity: 0.6 }, lightning: { strength: 0.6, intervalSec: 7 },
    wind: 0.5, gloom: { color: "#10151f", strength: 0.2 } },
  { mist: { color: "#8fa0bd", density: 0.28, scale: 1.3, height: 0.35 },   // bruma a ras de suelo
    shafts: { color: "#9fb4ff", strength: 0.22, angle: -20 }, wind: 0.15 },
],
```

Niebla por grupo para la distancia (el castillo emerge de la bruma al acercarse); `weather.mist` para el movimiento;
haces fríos de luna entre los troncos; **tormenta** opcional tras el flag `storm` (relámpago que recorta el
castillo). `fog` más ligera de `far` cuando `castle-seen`.

## 6. Partículas y vida

- `fireflies` (verde pálido `#b8ffc0`, `count: 28`, `light: { count: 2, intensity: 0.5, radius: 2.5 }`) cerca
  del camino medio; `dust` (polen frío) en el claro; un emisor `embers` en el farol de la estaca.
- Presupuesto de luces: jugador + 2 faroles + luna + 2 de partículas + ≤ 3 del castillo; en `low` el motor recorta
  por calidad (`QUALITY_LIGHT_COUNT`): comprobar que lo importante sobrevive.

## 7. Recorrido y pequeña narrativa

Salida a la izquierda; el jugador **coge el farol de mano** (hoja de props) junto a la estaca; la señal y el
santuario dan un `look`; un hotspot en el claro (`when` lejos del castillo) pone `castle-seen` al mirar. Sin
diálogos largos: 3–4 líneas. La puerta del castillo queda cerrada (fin de la demo).

## 8. Presupuesto y riesgos

- 11 planos con lienzo 2560×1440 + `dark` (+ emisiva y mapa en 5): ~25 texturas de 15 MB sin comprimir en GPU; si
  hace falta, bajar los planos lejanos a 1920×1080 (tienen poco detalle) o fusionar `foreground` y `-close`.
- **Riesgos:** (1) plan A vs B del suelo (§1); (2) corredores desalineados por la generación; (3) `castShadow` de
  planos con alfa grande (coste); (4) el clima de pantalla no se enlaza con el fondo del suelo; (5) una escena con
  planos avanza el reloj vivo, ok. Medir con `npm run bench` de la fase 20 al activar.
