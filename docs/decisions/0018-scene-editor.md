# 0018-scene-editor

**Status**: accepted (2026-12-22: el owner pidió empezar con las decisiones recomendadas)
**Date**: 2026-12-22

## Context

Las escenas se escriben en TypeScript (`adventure-content/scenes.ts`) y se colocan a ojo con laboratorios
sueltos (`/lab/scene-tuner`, `/lab/mask-editor`, `/lab/planes`…). Cada uno edita una parte, guarda en el
navegador y exporta texto que hay que pegar a mano. Los ajustes guardados congelaban la escena (corregido
en `parseRig` con `withContent`). El owner pide un editor único, «Blender simplificado mezclado con Unity»,
limitado a lo que admiten el motor y el renderer, con vista 3D y vista final a la vez.

## Decision

1. **Un editor, `/editor`**, en `apps/web-demo` (herramienta de la demo; extraíble a `packages/engine-editor`
   cuando el modelo se estabilice). El modelo del editor (documento, comandos, deshacer, validación) es TS
   puro sin React ni Three, como `lab-content/`.
2. **Datos colocables en JSON, lógica en TS.** Cada escena tiene `adventure-content/layout/<id>.json` con
   todo lo que se coloca (fondo, suelo, zona transitable, planos, luces, partículas, hotspots, salidas, NPCs,
   ítems, cámara, escala, atmósfera, sombras). `scenes.ts` lo fusiona con la lógica escrita en código
   (condiciones, acciones, diálogos), que el editor muestra pero no edita. Los ids unen ambas partes.
3. **Guardar en disco solo en desarrollo**: una ruta de Next que solo existe con `NODE_ENV=development`
   valida con `validateContent` y escribe el JSON. En producción el editor es de solo lectura y exporta.
4. **Una sola fuente de verdad**: los rigs de `/lab/scene-tuner`, `lightingOverrides` y `mine.json` migran
   al JSON de escena. La publicación en el navegador queda solo como vista previa en `/adventure`.

## Consequences

- ✅ Lo que se coloca en el editor queda en el repo con un diff legible; sin pegar bloques a mano.
- ✅ La lógica sigue tipada y revisable en TS; el editor no puede romper la historia.
- ✅ Los laboratorios pasan a ser bancos de pruebas del motor, no herramientas de contenido.
- ❌ Migrar las seis escenas a JSON es trabajo y toca `scenes.ts` entero (tarea propia, escena a escena).
- ❌ Dos archivos por escena: hay que validar que todo id del JSON tenga su lógica y viceversa.

## Notas de implementación (21.01–21.03)

- El JSON guarda el documento de escena (`SceneDoc`) **en mundo**, no en píxeles: la migración es exacta (las
  escenas quedan idénticas) y no hay dos redondeos. El formato de autor en píxeles (ADR-0019) es el de las
  herramientas: el inspector del editor y las de MCP convierten con `sceneSpace`.
- La lógica va en `SceneLogic`, por id. La propuesta de la [revisión](../reviews/2026-12-22-engine-review.md)
  (punto 4: la escena entera como datos, con JSON Schema) queda para después: las condiciones y acciones ya son
  datos, así que podrán pasar al JSON sin cambiar este formato.

## Alternatives considered

- **Editar el TS con un AST** (ts-morph): frágil con funciones auxiliares (`lightAt`, `pieceAt`…). Descartada.
- **Solo navegador + exportar** (lo de ahora): ya ha dado problemas de copias congeladas. Descartada como base.
- **Editor externo** (Blender/Tiled + importador): no ve la luz ni las reglas del motor. Descartada.
