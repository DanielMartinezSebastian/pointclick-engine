# Task 20.01 — Perfiles de luz y luz de área (core + renderer)

**Modelo**: sonnet | **Blocks**: 04 | **Blocked by**: 18.14

**Archivos permitidos**: `packages/engine-core/src/**`, `packages/engine-renderer-r3f/src/**` y sus tests, `apps/web-demo/app/lab/lighting/**`, `e2e/smoke-lighting.mjs`, `docs/LIBRARY_API_CONTRACT_V1.md`, `docs/authoring/01-scenes-and-hotspots.md`. No toques `next.config.ts` ni `output/`.

## 🎯 Objetivo

Que cada luz tenga carácter ([ADR-0015](../../../decisions/0015-ambient-lights-and-scene-planes.md), puntos 1 y 2): bombillas que parpadean, llamas con vaivén, LED, y luces de área para paneles y pantallas.

## 📝 Instructions

1. **Core**, en `SceneLight` (y `PlayerLight`): `profile?: "steady" | "bulb" | "flame" | "led"` y `profileParams?: { strength?; speed?; jitter?; seed? }`. Una función pura `lightProfileAt(light, timeMs) → { intensity; radius; offset: GameVec3; colorShift }`, con la fórmula en el JSDoc para que otro renderer la reproduzca:
   - `steady`: identidad.
   - `bulb`: casi 1; caídas breves (80–200 ms) y raras con un ruido de valor determinista; zumbido de ±2 %.
   - `flame`: suma de 2–3 octavas de ruido de valor de baja frecuencia sobre la intensidad (por defecto ±25 %), el radio (±8 %) y un temblor de posición (`jitter`, por defecto 0.05 unidades); `colorShift` < 0 cuando baja (más cálido).
   - `led`: 1, con un PWM opcional de ±1 % a alta frecuencia.
   Semilla por defecto: un hash del `id`, para que dos velas no vayan sincronizadas. Reutiliza el estilo de `flickerFactor`.
2. **Luz de área**: `kind: "area"` con `size: [ancho, alto]` (en mundo, en el plano de la luz) y `softness`. Caída suave desde el borde del rectángulo, sin cono. Amplía `lightContribution` y valida tamaño > 0.
3. **Renderer**: el shader del fondo y el tinte de sprites aplican el perfil cada frame con el reloj inyectado (`ClockPort`), y pintan la luz de área. El color se desplaza con `colorShift` hacia el naranja.
4. **Laboratorio**: en `/lab/lighting`, un selector de perfil y de tipo (incluida el área) para las luces que ya tiene. Amplía `smoke:lighting` con un cambio de píxeles medible entre dos instantes con `flame`.
5. Tests puros: determinismo, rangos de cada perfil, semillas distintas que no van sincronizadas, y contribución de la luz de área (dentro, en el borde, fuera).

## ✅ Success Criteria

- [ ] Gate técnico y todos los smokes verdes (sin perfiles, nada cambia).
- [ ] Captura o GIF corto del laboratorio con una vela y una bombilla.

## On Complete

Informe a opus (`pointclick`). Sin commit.
