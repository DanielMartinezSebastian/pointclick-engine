# 0020-sprite-shadows-and-light-masks

**Status**: accepted
**Date**: 2026-12-22

## Context

El owner pidió, desde el editor de escenas, controlar como en otros motores qué luces proyectan sombra y a qué
iluminan (al fondo, a los personajes, a los objetos), la dureza con que la luz cae sobre los assets y que los
objetos proyecten sombra reaccionando a las luces. Hasta ahora solo los planos con `castShadow` (ADR-0017)
tapaban luz, cada plano decidía qué luces tapaba y la caída de todas las luces era la misma.

## Decision

1. **Dureza por luz** (`SceneLight.hardness`, > 0, por defecto 1): la caída suave de siempre elevada a
   `hardness`. La aplican igual `lightContribution` (core), el shader del fondo y los planos y el del volumen de
   los sprites.
2. **Máscara de luz** (`SceneLight.affects = { scenery?, characters?, items? }`, por defecto todo): `scenery` es
   el fondo y los planos (su máscara de grupos queda a 0), `characters` el jugador y los NPCs, `items` los ítems
   colocados. `lightAffects(light, target)` en el core.
3. **Luz sin sombras** (`SceneLight.castShadows: false`): ningún plano la tapa (`lightTransmission` devuelve 1 y
   su bit sale de las máscaras de los oclusores) y no proyecta sombras de sprites.
4. **Sombras de sprites** (`SceneLighting.spriteShadows`): con ellas, cada personaje (y cada ítem con
   `castShadow: true`; un NPC se quita con `castShadow: false`) proyecta su silueta en el suelo, lejos de cada una
   de las `maxLights` luces que más le aportan, y tiene una sombra de contacto bajo los pies. La geometría la
   calcula `spriteShadowCasts` (pura): opacidad `strength * sqrt(a / (ambiente + a))`, longitud por la altura de
   la luz sobre los pies. El renderer la pinta como la silueta del sprite en negro tumbada en el suelo, justo
   antes que el sprite (los planos de delante la tapan). La propia luz del jugador no le hace sombra.
5. **Piezas que no reciben luz** (`ScenePlane.receivesLight`, `PlacedSceneItem.receivesLight`, `GameSceneNpc.receivesLight`, `false`): solo les llega el ambiente. En un plano, su capa usa un bit de grupo que no tiene ninguna luz (`unlitGroupBit`); en un sprite, el tinte se calcula sin luces. Es el lado del receptor de `affects`: una librería de primer plano no la ilumina la linterna de David, que está detrás.
6. **La linterna y la superficie de David** (normales, contorno) pasan a `adventure-content/layout/game.json`, que
   el editor edita y guarda como las escenas.

## Consequences

- ✅ Cada luz se controla como en Unity o Godot: sombra sí o no, y a qué capas ilumina.
- ✅ Todo es opcional y con los valores por defecto nada cambia: las escenas actuales se ven igual.
- ❌ Las sombras de sprites son siluetas planas en el suelo: no se doblan en paredes ni muebles. La cámara mira
  casi de frente (inclinación 0,24 rad), así que el suelo se ve muy aplastado y una sombra hacia la cámara o
  desde ella es corta en pantalla; las laterales se ven enteras.
- ❌ Una luz más en el shader: `uLightHardness` (un float por luz) en el fondo y en el volumen de los sprites.

## Alternatives considered

- **Mapas de sombra de Three.js**: piden geometría 3D de todo; aquí el decorado es pintado. Descartada.
- **Sombras de sprites en el shader del fondo** (como las de los planos): cuatro oclusores como mucho y
  texturas por sprite animado. Descartada por coste; la silueta tumbada basta para personajes.
