# 0022-cinematics-and-world-lighting

**Status**: accepted
**Date**: 2026-12-22

## Context

El owner pidió una demo de cinemática (fase 23): un coche con faros que cruza una mini ciudad nocturna, con
columnas y objetos que proyectan sombra, y decidió hacerla en 2.5D (con el motor, no con una escena 3D aparte).
Faltaban tres cosas:

1. Algo que mueva un actor por una ruta y corte entre planos, determinista y sin estado (ir a t = 14 debe dar lo
   mismo que reproducir desde 0).
2. Luces que el host mueve en cada fotograma (los faros), que alumbren y hagan sombra como las de la escena.
3. La luz del fondo se calculaba en el plano de la imagen: un foco era un cono pintado sobre la lámina. Un faro
   que mira calle abajo dibujaba un triángulo hacia la cámara en vez de alumbrar el asfalto, y en el giro el cono
   giraba en pantalla, no en la calle.

## Decision

1. **Cinemáticas en el core** (`game/logic/cinematic.ts`, puro): `CinematicSequence` con una ruta (tramos rectos y
   arcos a velocidad constante), planos (`CinematicShot`, cada uno con su escena y un `CinematicShotSpace` que lleva
   el mundo de la cinemática a la escena: `anchor + scale · Ry(yaw) · (p − origin)`) y luces que viajan con el actor
   (`CinematicActorLight`, en los ejes del actor). `evaluateCinematic(seq, t)` devuelve el plano, la pose del actor
   (pies, dirección y una de ocho vistas) y sus luces en la escena. Evaluación absoluta en segundos.
2. **Luces del host** (`setRuntimeLights`, renderer): se suman a las de la escena en `lightsForFrame`; las tapan
   los planos con sombra y tiñen los sprites como cualquier otra.
3. **Luz en el mundo** (`SceneLighting.space: "world"`, opcional): caída y cono en 3D sobre el punto del mundo que
   se ve en cada píxel (el mapa de receptores de ADR-0017: suelo y `shadowWalls`) y, en un plano con `baseZ`, sobre
   su superficie vertical. Necesita las sombras activas; sin ellas (calidad baja), `frame`. Por defecto `frame`:
   la aventura no cambia.
4. **Viewport sin jugador** (`GameViewportView showPlayer={false}`) y, para los sprites del host,
   `useSpriteLightTint` y `actorRenderOrder` en la API.

La demo (`/demos/city-cinematic`) usa láminas renderizadas del blockout con la cámara del motor, así que la luz
cae sobre la geometría real del render.

## Consequences

- ✅ La misma cinemática se ve igual a cualquier tasa de fotogramas, y buscar un instante no acumula error.
- ✅ Un faro alumbra la calle de verdad y sigue el giro del coche; las columnas recortan su haz.
- ✅ Todo es aditivo y opcional: lo existente se ve igual.
- ❌ La luz en el mundo depende de que el fondo sea fiel a su geometría (láminas renderizadas o paredes bien
  marcadas); sobre un fondo pintado a mano con perspectiva libre, `frame` sigue siendo lo adecuado.
- ❌ Máximo cuatro planos con sombra por escena: los objetos de una misma acera comparten plano.

## Alternatives considered

- **Escena 3D aparte con mapas de sombra** (plan inicial de Codex): mostraba Three, no el motor. Descartada por el owner.
- **Faros como luz del jugador**: obligaba a un jugador y a su física. Descartada.
