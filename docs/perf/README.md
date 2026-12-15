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

Documentación consultada: [rAF](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame),
[CDPSession](https://playwright.dev/docs/api/class-cdpsession) y
[CPU throttling](https://chromedevtools.github.io/devtools-protocol/tot/Emulation/#method-setCPUThrottlingRate).
