# Phase 19 — Iluminación por capas y efectos de cámara

**Objetivo**: que el jugador pueda llevar una linterna que ilumine la escena, y que la cámara tenga desenfoques controlados, en el renderer R3F, sin cerrar la puerta a otros renderers.
**Duración estimada**: 2–3 semanas (corto plazo); los mapas de profundidad y normales, aparte
**Estado**: planning, decisiones tomadas (2026-12-14). Diseño en [ADR-0012](../../decisions/0012-layered-lighting-and-camera-effects.md)
**Owner**: Daniel Martínez Sebastián
**Version target**: paquetes 0.7.x (cambio aditivo)

---

## Por qué

Una aventura gana mucho con escenas oscuras que se exploran con luz propia. Además es un escaparate del motor y un tipo de puzzle (lo que solo se ve iluminado). El renderer actual no tiene iluminación: todo es imagen plana, así que hace falta un modelo propio de luz 2D sobre fondos pintados.

## Resultado esperado

- Una escena de laboratorio (`/lab/lighting`) con un fondo oscuro, lámparas que brillan solas y David con una linterna que ilumina por donde mira.
- Viñeta, grano, aberración cromática y desenfoque por capas con cambio de foco animado, configurables como dato.
- La función de luz es pura, vive en el core y tiene tests; el renderer solo la pinta.
- Niveles de calidad, con 60 fps en un portátil medio y 30 fps en un móvil medio en `medium`.

## Cómo se ve la luz en un fondo pintado

Las luces de three.js iluminan geometría y aquí no la hay. Por eso se componen capas de imagen:

```
dark (pintada o calculada) ──┐
lit  (el fondo de siempre) ──┼── mix(dark, lit, clamp(luz + emisivo)) ──► fondo
emissive (máscara) ──────────┘                ▲
luces analíticas (mundo → pantalla) ──────────┘
sprites ── tinte = luz evaluada en sus pies
```

La versión oscura **pintada** es la que da calidad: la linterna "revela" el fondo iluminado sobre uno oscuro hecho a mano, en vez de oscurecer con un multiplicador. Se produce con el mismo pipeline de imagegen que la Fase 18 (edición del fondo aprobado: "de noche, luces apagadas"), y la máscara emisiva igual.

**Sobre los envmaps**: un *environment map* sirve para reflejos en superficies 3D; aquí no aplica. Lo que afina por dónde incide la luz en un fondo pintado son un **mapa de profundidad** (para proyectar el cono de la linterna en el suelo y las paredes, para la profundidad de campo real y para tapar a los sprites que pasan por detrás de objetos) y un **mapa de normales** derivado de él (para el sombreado según la dirección de la luz). Salen de un modelo de estimación de profundidad (p. ej. Depth Anything con transformers.js en el script de postproceso), no de imagegen, que no da profundidad coherente. Es medio plazo (tareas 07–08).

## Evaluación en otros renderers

| Plataforma | Luz por capas (máscara) | Luz con normales y profundidad | Profundidad de campo | Dolor principal |
|---|---|---|---|---|
| **three.js / R3F** (ahora) | Shader del fondo | Shader + `gl_FragDepth` | `@react-three/postprocessing` admite profundidad propia | Ninguno serio; coste de los pases a pantalla completa en móvil |
| **Canvas 2D / DOM** | Sí, con modos de composición (`destination-in`, `multiply`, `lighter`) | No: sin shaders | Solo por capas (`filter: blur`), con soporte desigual en navegadores | Todo en CPU: caro a 1080p y en móviles con DPR 3 |
| **PixiJS v8** | Filtros y shaders propios | Shader propio; plugins de luces solo para versiones antiguas | Manual | Un shader por backend si se usa WebGPU (GLSL y WGSL) |
| **Phaser** | Sí | Pipeline Light2D con normales, solo WebGL, luces puntuales sin cono ni sombras | Efectos Bokeh y TiltShift sin profundidad | El cono de la linterna hay que hacerlo a mano |
| **Godot 4** | `CanvasModulate` + `PointLight2D` con textura (cono) | Normales nativas, oclusores con sombras | No nativo en 2D: shader | El export web pesa mucho; otro lenguaje de shaders |
| **Unity URP 2D** | `Light2D` (spot, freeform) | Normales, `ShadowCaster2D` | El postproceso no tiene profundidad real en 2D | Build web pesado; licencia |
| **React Native + Skia** | Shaders `RuntimeEffect` (SkSL) | Shader propio | Manual | Rendimiento en móvil; otro lenguaje de shaders |

**Conclusión**: el modelo de capas con luces analíticas es portable a todos, incluso a Canvas 2D sin shaders. Lo que no viaja son los shaders, así que el contrato se queda en el dato (escena, luces, efectos), una función pura de referencia en el core y las imágenes auxiliares. Cada renderer reimplementa la composición en pocas líneas. La profundidad de campo real y la oclusión dependen del mapa de profundidad: en los renderers sin shaders se degradan a desenfoque por capas.

## Decisiones del owner (2026-12-14)

1. **Dependencia nueva**: `@react-three/postprocessing` y `postprocessing` como peer del renderer.
2. **Dirección de la linterna**: según hacia dónde mira el sprite (funciona igual en táctil).
3. **Aventura**: primero en `/lab/lighting`; si entra en la aventura se decide tras probarlo.

## Banco de ajuste

`/lab/lighting` (Codex, 2026-12-14) es un banco independiente del runtime: los cinco fondos de la aventura con deslizadores de ambiente, intensidad, alcance, apertura, borde y color. Sirve para elegir valores a ojo antes de escribirlos como dato de escena. Su shader replica la fórmula del core, pero no usa el renderer del motor.

## Tareas

Ver [tracking.md](tracking.md). Empieza cuando la Fase 18 termine la tarea 12 (`overlays`, ADR-0011): toca el mismo plano de fondo.
