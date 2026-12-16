# ADR-0017: Sombras proyectadas por los planos

**Status**: accepted (petición del owner del 2026-12-15 para la mina)
**Date**: 2026-12-15

## Context

El owner quiere que las columnas de madera de la mina sean piezas tras las que David se esconda un poco y que **proyecten sombra** con la luz del farol. Hoy las luces del motor (ADR-0012, ADR-0015) iluminan el fondo, los planos y los sprites sin oclusión: nada hace sombra. En `/lab/flashlight` (C-012) Codex probó una sombra 2.5D: el rayo de cada punto receptor hacia la luz cruza el plano de un poste en su `baseZ`, se lee el alfa real de la pieza en ese punto y, si es opaco, ese punto no recibe la luz. Funciona con huecos (la luz pasa entre los barrotes) y sin geometría 3D.

## Decision

1. **`ScenePlane.castShadow`** (`true` o `{ lights?: string[]; softness?: number; strength?: number }`): el plano, con su imagen o su recorte, es un oclusor vertical en su línea de suelo (`baseZ`). Solo los planos con `baseZ` pueden proyectar sombra.
2. **Receptores**: el suelo del fondo (cada píxel bajo la línea del horizonte de la escena se lleva a su punto del suelo con la misma correspondencia que `lightAt`), los planos que estén detrás del oclusor y los sprites (David y NPCs: un rayo desde varios puntos del cuerpo). Las paredes del fondo, solo si la escena da su plano (opcional, como el fondo del laboratorio de la linterna).
3. **Qué luces**: las puntuales y de foco, y la linterna del jugador. Las de área, como una puntual en su centro con más suavidad. El ambiente y lo emisivo no hacen sombra.
4. **Fórmulas puras en el core** (cruce del rayo con el plano, paso del punto del plano a sus UV, atenuación con la suavidad), con tests, como `planeParallaxShift`. El renderer las replica en el shader, con hasta N oclusores por escena (N pequeño, en uniformes) y solo en calidad `medium`/`high`; en `low`, sin sombras.
5. **Partir del prototipo de Codex** (`lab-content/flashlight/shadows.ts`, `ConeShadows.tsx`), generalizándolo, sin copiar sus atajos de escena fija.

## Consequences

- Las piezas con `baseZ` existentes (vallas del pueblo, cajas de la mina, primer plano del backlog) podrán proyectar sombra solo con marcarlas.
- Coste: un bucle oclusores × luces en el shader del fondo y de los planos. Se mide con el bench en la tarea y se limita N si hace falta.
- No hay sombras de David sobre el suelo (proyección del sprite): queda para más adelante si el owner lo pide.

## Notas de implementación (20.19)

- Core (`logic/shadows.ts`): `frameToReceiver` / `worldToFrame` (la correspondencia de `floorZ`), `occluderCrossing`, `frameToPlaneUv`, `lightTransmission` (producto de `1 - strength · alfa`, con cinco muestras si hay `softness`), `averageTransmission` (sprites) y `shadowCasters` (hasta `MAX_SHADOW_OCCLUDERS` = 4). `evaluateLight` acepta una transmisión por luz.
- Renderer: los oclusores van en uniformes compartidos (`uOccMap0..3`, encuadre, z, fuerza, suavidad, a qué luces tapan) y cada luz lleva su posición en el mundo. La variante `HAS_SHADOWS` con `OCCLUDER_COUNT` solo se compila si la escena tiene oclusores y la calidad no es `low`. Un oclusor no se hace sombra a sí mismo; los planos de delante no la reciben.
- El receptor de un píxel es el suelo; por encima de la línea de la pared del fondo (`ground.minZ` + el margen del jugador), la pared. Los planos traseros usan la misma correspondencia (sin su parallax).
- La linterna (`playerLight`) es una luz más: hace sombra igual.
- Una pieza con imagen y recorte usa el alfa de su imagen.

## Notas de implementación (20.22): paredes receptoras

- `SceneLighting.shadowWalls` (`mask` + `base`, normalizados) dice dónde están las paredes laterales. Core: `compileShadowWalls`, `wallBaseRow`, `frameToWallReceiver` (el pie de un píxel es el punto de `base` en su columna; da x y z como el suelo y la altura sale de la distancia en la imagen a su pie) y `receiverAt`. La pared del fondo de 20.19 es el caso de una línea de pie horizontal en la fila de `farZ`.
- Renderer: `bakeReceiverMap` hornea en la CPU, al cargar la escena, una textura RGBA de medio flotante (480×270, ~1 MB; ~10 ms medidos en el navegador con render por software, 15 ms en node) con el punto del mundo de cada píxel; `uReceiverMap` / `uReceiverOn`. Sin `shadowWalls`, `uReceiverOn = 0` y el shader usa la fórmula de siempre (coste nulo).
- Los sprites no cambian: se calculan en la CPU con puntos del mundo.
