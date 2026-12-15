# Medición de cadencia por ruta

Ejecutar la demo en otra terminal y lanzar desde la raíz:

`npm run bench:fps` (o `npm run bench:fps -- http://localhost:3000`).

El script abre una sola página cada vez, entra en el juego tras la intro,
espera los indicadores de carga y calienta 2 s antes de medir 5 s mediante
`requestAnimationFrame`. En aventura espera el cierre del primer bocadillo en
la habitación; en iluminación activa una linterna `flame` y una lámpara fija.
Mide los tres niveles cuando hay selector de calidad (lighting y depth); en
las demás rutas usa la configuración inicial. Cada ruta tiene contexto nuevo.
No ejecutar otros smokes, builds o benchmarks durante la medida.

## Condiciones de esta pasada

- Fecha UTC: 2026-12-15T03:13:23.192Z.
- Commit: `a7c39cacfee6ad04a70b2769da21e4f696bcfc06`; árbol con cambios: sí.
- Máquina: Windows_NT 10.0.26300 x64; Intel(R) Core(TM) i5-14400F; 16 hilos;
  31.8 GiB RAM. Node v24.13.1, Chromium 148.0.7778.96.
- Demo en servidor de desarrollo Next, http://localhost:3000; no es un build de producción.
- Escritorio: 1280×720, CPU ×1. Móvil: 390×844, touch/mobile, CPU ×4
  mediante CDP; ambos con deviceScaleFactor 1.
- Renderer: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`.
- Se probó también Chromium sin flags SwiftShader: detectó el mismo renderer
  de software. No hay GPU física disponible; no se duplica esa pasada.
- JSON con intervalos individuales y metadatos: `output/perf/2026-12-15T03-13-23-192Z.json`.
  Salida de consola: `output/codex/C-006-bench.txt` (artefactos ignorados).

## Resultados

| Renderer | Perfil | Ruta | Calidad | FPS media | FPS p5 | >50 ms | % >50 ms |
|---|---|---|---|---:|---:|---:|---:|
| software | desktop | / | default | 42.66 | 29.94 | 0 | 0 |
| software | desktop | /adventure | default | 49.24 | 29.94 | 0 | 0 |
| software | desktop | /lab/lighting | low | 24.4 | 12 | 30 | 24.19 |
| software | desktop | /lab/lighting | medium | 23.76 | 11.99 | 27 | 22.5 |
| software | desktop | /lab/lighting | high | 21.53 | 11.99 | 25 | 23.15 |
| software | desktop | /lab/planes | default | 10 | 5 | 45 | 88.24 |
| software | desktop | /lab/magma | default | 60 | 59.88 | 0 | 0 |
| software | desktop | /lab/depth | low | 8.93 | 4.62 | 41 | 89.13 |
| software | desktop | /lab/depth | medium | 5.94 | 2.73 | 25 | 83.33 |
| software | desktop | /lab/depth | high | 5.52 | 2.86 | 25 | 86.21 |
| software | mobile | / | default | 58.61 | 59.88 | 1 | 0.34 |
| software | mobile | /adventure | default | 60 | 59.52 | 0 | 0 |
| software | mobile | /lab/lighting | low | 39.07 | 14.99 | 19 | 9.69 |
| software | mobile | /lab/lighting | medium | 40.93 | 15.02 | 15 | 7.28 |
| software | mobile | /lab/lighting | high | 44.85 | 20 | 9 | 4 |
| software | mobile | /lab/planes | default | 47.04 | 20 | 9 | 3.81 |
| software | mobile | /lab/magma | default | 60 | 59.52 | 0 | 0 |
| software | mobile | /lab/depth | low | 54.82 | 30.03 | 1 | 0.36 |
| software | mobile | /lab/depth | medium | 34.37 | 19.96 | 9 | 5.2 |
| software | mobile | /lab/depth | high | 35.08 | 14.99 | 14 | 7.95 |

## Cómo leerlos

Media = número de intervalos dividido por su duración total. p5 es el percentil
5 de `1000 / intervalo`: el 5 % de las muestras es igual o más lento que ese
valor. >50 ms cuenta los intervalos estrictamente mayores que 50 ms y su
porcentaje; cuantos más, peor continuidad. El JSON conserva duración y recuento.

Se mide la cadencia del navegador, no consultas de tiempo de GPU ni la tasa
interna de render de Three. No son resultados de GPU física ni de un teléfono.
El canvas visible y su tamaño dependen del layout de cada ruta; un canvas menor
puede mejorar mucho el móvil pese a CPU ×4. No comparar perfiles como si solo
cambiase el procesador ni extrapolar estos fps a hardware real.

Solo hay una ventana por combinación: cachés, compilación de shaders, servidor
de desarrollo y actividad ajena pueden cambiar el resultado. Medium/high no
tienen por qué ordenar una muestra corta. Para investigar regresiones, repetir
en la misma máquina, navegador, commit, layout y condiciones y conservar todos
los JSON. Esta tabla es una referencia, no un gate de fps.

En esta pasada las rutas planes y depth son las más costosas en escritorio;
magma ronda 60 fps. No se han alterado rutas ni efectos para mejorar cifras.

## Después de la tarea 20.11 (rendimiento de la luz y las capas)

Misma máquina, mismo script (`npm run bench:fps`) y mismas condiciones que arriba (SwiftShader,
servidor de desarrollo, nada más ejecutándose). «Antes» es una pasada nueva sobre el commit
`c7988d4`, con luz ya en las cinco escenas de la aventura (20.04 y 20.09): por eso `/adventure`
cae respecto a la primera tabla. JSON: `output/perf/2026-12-15T06-48-43-113Z.json` (antes) y
`output/perf/2026-12-15T07-01-04-308Z.json` (después).

| Perfil | Ruta | Calidad | Antes fps | Antes % >50 ms | Después fps | Después % >50 ms |
|---|---|---|---:|---:|---:|---:|
| desktop | / | default | 44.65 | 0.45 | 47.84 | 0 |
| desktop | /adventure | default | 16.24 | 73.17 | 24.72 | 8.06 |
| desktop | /lab/lighting | low | 26.23 | 15.15 | 38.67 | 2.58 |
| desktop | /lab/lighting | medium | 24.92 | 20.8 | 39.07 | 0.51 |
| desktop | /lab/lighting | high | 23.64 | 18.49 | 35.56 | 3.91 |
| desktop | /lab/planes | default | 10.76 | 87.04 | 38.15 | 0.52 |
| desktop | /lab/magma | default | 60 | 0 | 60 | 0 |
| desktop | /lab/depth | low | 9.74 | 79.59 | 13.75 | 82.61 |
| desktop | /lab/depth | medium | 5.69 | 86.21 | 7.58 | 81.58 |
| desktop | /lab/depth | high | 6.51 | 78.79 | 7.72 | 79.49 |
| mobile | /adventure | default | 60 | 0 | 60 | 0 |
| mobile | /lab/lighting | medium | 38.74 | 9.74 | 40.86 | 3.9 |
| mobile | /lab/planes | default | 39.74 | 7 | 40.07 | 4.98 |
| mobile | /lab/depth | medium | 36.36 | 5.46 | 43.46 | 4.59 |
| desktop | /adventure (adv-room) | low | — | — | 23.32 | 9.4 |
| desktop | /adventure (adv-room) | medium | — | — | 20.93 | 14.29 |
| desktop | /adventure (adv-room) | high | — | — | 20.59 | 17.31 |
| desktop | /adventure (adv-heap sin cubo) | low | — | — | 9.05 | 95.65 |
| desktop | /adventure (adv-heap sin cubo) | medium | — | — | 7.35 | 94.59 |
| desktop | /adventure (adv-heap sin cubo) | high | — | — | 6.45 | 90.91 |
| desktop | /adventure (adv-heap con cubo) | low | — | — | 7.58 | 94.74 |
| desktop | /adventure (adv-heap con cubo) | medium | — | — | 6.12 | 93.55 |
| desktop | /adventure (adv-heap con cubo) | high | — | — | 5.28 | 92.59 |
| desktop | /adventure (adv-engine) | low | — | — | 23.64 | 10.08 |
| desktop | /adventure (adv-engine) | medium | — | — | 19.74 | 25.25 |
| desktop | /adventure (adv-engine) | high | — | — | 20 | 22.77 |
| mobile | /adventure (adv-room) | low | — | — | 60 | 0 |
| mobile | /adventure (adv-room) | medium | — | — | 60 | 0 |
| mobile | /adventure (adv-room) | high | — | — | 60 | 0 |
| mobile | /adventure (adv-heap sin cubo) | low | — | — | 60 | 0 |
| mobile | /adventure (adv-heap sin cubo) | medium | — | — | 60 | 0 |
| mobile | /adventure (adv-heap sin cubo) | high | — | — | 60 | 0 |
| mobile | /adventure (adv-heap con cubo) | low | — | — | 60 | 0 |
| mobile | /adventure (adv-heap con cubo) | medium | — | — | 60 | 0 |
| mobile | /adventure (adv-heap con cubo) | high | — | — | 55.62 | 0 |
| mobile | /adventure (adv-engine) | low | — | — | 60 | 0 |
| mobile | /adventure (adv-engine) | medium | — | — | 60 | 0 |
| mobile | /adventure (adv-engine) | high | — | — | 60 | 0 |

Ampliación C-010 (2026-12-15T09:37:40.046Z, commit `3353d726ca41f04b2325e186070a264f6c457f1f`, árbol con cambios: sí):
24 filas nuevas con calidad forzada por `?lighting=`; «Antes» queda en — porque no hay una
línea base equivalente para esas combinaciones. JSON completo (42 medidas, p5 e intervalos):
`output/perf/2026-12-15T09-37-40-046Z.json`; consola: `output/codex/C-010-bench.txt`.
Misma máquina, Chromium 148.0.7778.96, SwiftShader, viewports, DPR 1, CPU ×1/×4 y ventanas
de 2 s + 5 s; ejecución secuencial. Se comprueba escena y flag de cubo y se espera a la red
antes del calentamiento. Las partidas inyectadas omiten la intro; la habitación conserva el pico.
Movimiento reducido desactivado: flujo, glifos y luces vivas están activos. No se detectó GPU física.
Desde C-007 el canvas táctil de aventura es 390×219,375 dentro de la pantalla 390×844, frente
a los 1280×720 de escritorio; los 60 fps móviles no representan una GPU móvil ni aíslan CPU ×4.
Los metadatos guardan el rectángulo real del canvas, URL, escena y flags de cada medida.


`smoke-adventure` (58/58, solo, sin nada más ejecutándose): 366 s antes de la luz, 577 s con luz
en las cinco escenas, **435 s** después.

Qué se ha cambiado:

- **Variantes del shader de luz** (`lightingDefines`): `HAS_DARK`, `HAS_EMISSIVE`, `HAS_MASK`,
  `HAS_FLOW` y `USE_BLUR` como `defines`, no ramas en tiempo de ejecución. Una capa no muestrea
  lo que no tiene, y el desenfoque solo se compila mientras el foco por capas está activo.
- **Bucle de luces de longitud fija** (`LIGHT_COUNT`, `syncLightCount`): se recompila solo al
  cambiar el número de luces. Con un `break` según un uniforme, SwiftShader lo ejecutaba más lento.
- **Planos ajustados a su máscara** (`planeBounds`): un plano con máscara se pinta solo en la
  caja de la máscara (más el margen de su desplazamiento), no a pantalla completa. Es lo que más
  gana en `/lab/planes`.
- **Una lista de luces por frame** (`lightsForFrame`): el fondo y los tintes de todos los sprites
  comparten las luces del frame (las emitidas incluidas) en vez de recalcularlas cada uno.
- **Glifos**: no se recolocan si ni el tiempo vivo ni la cámara han cambiado.
- **Calidad automática** (`autoLightingQuality`), cuando el host no fija `lightingQuality`:
  `low` si el renderer de WebGL es de software (SwiftShader, llvmpipe, softpipe, Microsoft Basic
  Render) o si el dispositivo es táctil (`pointer: coarse`) con `navigator.deviceMemory` <= 4;
  `medium` en los demás casos. `?lighting=low|medium|high` en la URL la fuerza (pruebas y
  capturas). `low` pinta 2 luces y el desenfoque a media resolución. Por eso, en este bench
  (software) `/adventure` y `/lab/planes` van en `low`; `/lab/lighting` y `/lab/depth` fijan la
  calidad con su selector.

Sin cambios visibles en `medium`: capturas con movimiento reducido (luces, flujo y glifos quietos)
de las cinco escenas de `/adventure` (`?lighting=medium`) y de `/lab/planes`, antes y después.
Las cinco escenas son idénticas píxel a píxel. En `/lab/planes` difieren 79 píxeles de 1440×810
con una tolerancia del 2 %, y ninguno con el 8 %: el borde de la máscara del muro, ahora con
geometría propia.

Lo que queda: el perfil de CPU de `/adventure` (habitación) da el 98 % del tiempo en código
nativo (el rasterizado de SwiftShader), no en JS. El shader con luz lee tres texturas de
1920×1080 a pantalla completa (imagen, versión oscura y emisiva), frente a una sin luz. En una
GPU real eso no es un problema; con software, `low` es lo razonable. `/lab/depth` (laboratorio de
ADR-0014) compila siempre el desenfoque y sigue siendo lento con software. Su compositor es
experimental y no se ha tocado más allá de pedir esa variante.

Documentación consultada: [rAF](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame),
[CDPSession](https://playwright.dev/docs/api/class-cdpsession) y
[CPU throttling](https://chromedevtools.github.io/devtools-protocol/tot/Emulation/#method-setCPUThrottlingRate).

## Puerta de la fase 20 (20.10)

Mismo script y condiciones, sobre `8d535b1` (mina nueva y piezas de primer plano en backlog,
máquinas y heap). JSON: `output/perf/2026-12-15T17-12-57-456Z.json`. Frente a la tabla «después»
de la 20.11:

| Perfil | Ruta | Calidad | 20.11 fps | 20.11 % >50 ms | Puerta fps | Puerta % >50 ms |
|---|---|---|---:|---:|---:|---:|
| desktop | / | default | 47.84 | 0 | 45.5 | 0 |
| desktop | /adventure (adv-room) | low | 23.32 | 9.4 | 22.85 | 13.04 |
| desktop | /adventure (adv-room) | medium | 20.93 | 14.29 | 21.39 | 12.96 |
| desktop | /lab/lighting | medium | 39.07 | 0.51 | 49.04 | 0.81 |
| desktop | /lab/planes | default | 38.15 | 0.52 | 34.69 | 0.57 |
| desktop | /adventure (adv-heap sin cubo) | low | 9.05 | 95.65 | 8.74 | 97.73 |
| desktop | /adventure (adv-heap con cubo) | low | 7.58 | 94.74 | 6.71 | 97.06 |
| desktop | /adventure (adv-engine) | low | 23.64 | 10.08 | 21.46 | 12.96 |
| desktop | /adventure (adv-engine) | medium | 19.74 | 25.25 | 17.48 | 51.14 |
| mobile | /adventure (todas) | low/medium | 60 | 0 | 60 | 0 |
| mobile | /adventure (adv-heap con cubo) | high | 55.62 | 0 | 50.86 | 0 |

Lectura: sin regresiones salvo `adv-engine` en `medium` (los frames de más de 50 ms pasan del
25 % al 51 %), que coincide con sus piezas de primer plano nuevas (20.14). El heap sigue siendo
la escena más cara con render por software (7–9 fps en escritorio), igual que tras la 20.11.
En móvil emulado todas las escenas de la aventura van a 50–60 fps.
