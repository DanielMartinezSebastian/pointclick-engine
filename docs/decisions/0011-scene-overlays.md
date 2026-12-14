# ADR-0011: Capas de escena condicionales (`overlays`)

**Status**: accepted (aprobado por el owner el 2026-12-14)
**Date**: 2026-12-14

## Context

La aventura de la Fase 18 rehace su arte con imagegen y necesita que el fondo refleje el estado: la puerta reparada, la consola en verde, el cubo bajo la fuga. Hoy no se puede:

- `GameScene.background` es una sola imagen fija.
- `placeItem` pinta un sprite del tamaño de un ítem, que no sirve para una puerta ni una pantalla.
- Un NPC con `visibleWhen` puede hacer de decorado, pero se escala con la profundidad y cuesta cuadrarlo con los píxeles del fondo. Es un apaño.

## Decision

1. **Campo opcional nuevo en la escena**: `overlays?: SceneOverlay[]` en `GameSceneConfig` y `GameScene`, con `SceneOverlay = { id: string; image: string; when?: Condition }`.
2. **Semántica**: cada capa es una imagen del mismo encuadre que el fondo (normalmente un PNG transparente del mismo tamaño). Se pinta encima del fondo y debajo de ítems, NPCs y jugador, en el orden del array. Solo se ven las capas cuyo `when` se cumple (sin `when`, siempre), y se recalcula al cambiar el estado, igual que `visibleWhen` de los NPCs.
3. **Core**: tipo, paso por `toRuntimeScene` y comprobaciones en `validateContent` (ids únicos en la escena, `image` no vacía, condiciones válidas). Sin lógica de render.
4. **Renderer**: un plano por capa con el mismo tamaño y ajuste que `SceneBackgroundPlane`; se precargan con el fondo para que no parpadeen al cumplirse la condición.
5. Las capas no interceptan clicks ni tienen colisión. Si algo de la capa debe ser interactivo, se declara un hotspot aparte.

## Consequences

- Cambio **aditivo**: ninguna escena existente cambia. Sube versión menor de los paquetes (0.7.0) al publicar.
- `docs/LIBRARY_API_CONTRACT_V1.md` y `docs/authoring/01-scenes-and-hotspots.md` lo documentan.
- Las variantes de estado del arte se producen como edición del fondo aprobado; el postproceso deja solo la diferencia como capa transparente.
- Queda fuera un clip de animación de una sola vez (p. ej. un NPC que se desvanece): si hace falta, ADR propio.
- No se ha abierto issue de GitHub porque el conector de GitHub falla en esta sesión. Este ADR hace de registro hasta que el owner la abra.
