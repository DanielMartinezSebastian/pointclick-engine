# 0023-screen-weather

**Status**: accepted
**Date**: 2026-12-22

## Context

El ambiente tenía niebla por distancia de cada grupo de planos (ADR-0016, estática), viñeta, grano, aberración
cromática y tres tipos de partículas (polvo, brasas, luciérnagas). No había nada que se moviera a escala de pantalla:
ni bruma que derive, ni lluvia, nieve, relámpagos o haces de luz. Sin ellos, una escena exterior se ve igual de seca
con tormenta que con sol.

## Decision

1. **`scene.weather`**: lista de entradas `SceneWeather` con `when`; vale la primera que se cumple (como `atmosphere`).
   Cada entrada combina `mist`, `precipitation` (`rain` | `snow` | `ash`), `shafts`, `lightning`, `wind` y `gloom`.
2. **Core puro** (`logic/weather.ts`): `activeWeather`, `weatherState`, `blendWeather`, `hasWeather` y
   `lightningFlash`. Todo numérico y determinista; el renderer solo lo dibuja. Validación en `validateWeather.ts`
   (`invalid-weather`, `unreachable-weather`).
3. **Un solo quad a pantalla completa** (`WeatherOverlay`, un draw call): el fragment shader calcula bruma (fbm de
   dos capas con paralaje), lluvia (trazos por celdas inclinados por el viento), nieve y ceniza (motas por celdas),
   haces y relámpago. Sin texturas, sin buffers, sin objetos React por partícula. Alfa premultiplicado: bruma y
   precipitación tapan; haces y relámpago suman luz.
4. **Reloj vivo**: el tiempo es `getLivingTime()` (se para con movimiento reducido o pestaña oculta). El relámpago
   se calcula en CPU con `lightningFlash`, así que cualquier luz que lo acompañe ve el mismo valor que el shader.
5. **Fundido**: al cambiar la entrada activa, suavizado exponencial de 1,5 s. Al cambiar de escena no se funde: el
   clima aparece ya puesto.
6. **Calidad**: `low` 2 octavas y 1 capa; `medium` 3 y 2; `high` 4 y 3.
7. Pintado con `renderOrder` 10500: sobre suelo y planos de delante, bajo los bocadillos. `raycast` nulo: no tapa clics.

## Consecuencias

- Es un efecto de pantalla, no de mundo: la lluvia no moja el suelo ni la bruma tiene profundidad real. Para eso
  siguen la niebla por grupo (ADR-0016) y las luces. Combinarlas da el resultado: niebla por grupo para la distancia,
  `weather.mist` para el movimiento.
- Sin `weather`, no se monta nada: cero coste y escenas existentes sin cambios.
- Una escena sin planos no avanza el reloj vivo (límite ya existente de las partículas), así que su clima se vería quieto.
- No hay audio de lluvia ni de trueno: se enlaza desde el guion con las acciones de sonido existentes.
