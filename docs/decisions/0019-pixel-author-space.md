# 0019-pixel-author-space

**Status**: accepted
**Date**: 2026-12-22

## Context

El contenido se escribe pensando en el fondo («la lámpara está en 470, 410») y se guarda en mundo: unas 200
llamadas a conversores (`lightAt`, `standAt`, `floorZ`…) en `adventure-content`. Un editor, un agente de IA o un
modelo con visión trabajan en píxeles del fondo; obligarles a conocer la cámara es la principal fricción
([revisión del motor](../reviews/2026-12-22-engine-review.md), punto 1).

## Decision

- **Formato de ejecución**: `GameSceneConfig` sigue en mundo (x, y, z). Sin cambios de API.
- **Formato de autor**: píxeles del fondo de referencia y fila del suelo, `PixelPoint = { px: [x, y], floor? }`.
  `floor` solo aparece si el punto no está apoyado en el suelo en ese mismo píxel (una luz colgada, un NPC
  subido a algo). Rectángulos en píxeles `[x, y, ancho, alto]`.
- `sceneSpace()` del core convierte en las dos direcciones con la cámara de la escena (`sceneProjection`) y las
  convenciones del kit (`sceneAuthoring`): pies para cuerpos, punto propio para luces e ítems.
- Las herramientas (inspector del editor, MCP) usan el formato de autor. El JSON de colocación (21.03) guarda
  mundo, para que la migración sea exacta (nota de ADR-0018); la conversión es de ida y vuelta.

## Consequences

- ✅ Lo que se ve en el fondo se escribe tal cual; la cámara puede cambiar sin tocar el contenido.
- ✅ Ida y vuelta probada sobre todo lo colocado en la aventura (luces, NPCs, inicios, ítems): menos de 0,01 unidades (el redondeo del contenido actual); píxel → mundo → píxel, exacto.
- ❌ Dos formatos: el de ejecución se deriva siempre del de autor, nunca al revés en el contenido nuevo.

## Alternatives considered

- **Cambiar `GameSceneConfig` a píxeles**: rompe la API y al renderer. Descartada.
- **Coordenadas normalizadas [0, 1]**: menos legibles y peores para un modelo con visión. Se aceptan solo en
  máscaras, como hoy.
