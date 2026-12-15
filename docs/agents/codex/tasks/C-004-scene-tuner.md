# C-004 — Afinador de escenas: luces, ambiente y escala sobre el fondo real

**Fase**: 20, tarea 04 · **Ruta**: `/lab/scene-tuner`

## Contexto

En la tarea 20.04 opus coloca luces en las fuentes pintadas de cada escena de `/adventure` (inventario en `docs/phases/phase-20-ambience/README.md`) y baja el ambiente. Hoy eso es editar `scenes.ts` a ciegas. Hace falta una herramienta que pinte la escena con el motor y deje mover y ajustar las luces con el ratón, exportando el dato.

`/lab/lighting` ya carga copias de las escenas de la aventura con `GameViewportView`; úsalo de referencia. El motor tiene perfiles (`bulb`, `flame`, `led`), luces de área (`kind: "area"`), `depthScale` por escena y `camera.follow`.

## Archivos permitidos

- `apps/web-demo/app/lab/scene-tuner/**` (nuevo), `apps/web-demo/lab-content/scene-tuner/**` (nuevo)
- `e2e/smoke-scene-tuner.mjs` (nuevo) y su línea `smoke:scene-tuner` en el `package.json` raíz
- `docs/agents/codex/**`

Lee, pero no modifiques, `apps/web-demo/adventure-content/**` y `packages/**`.

## Pasos

1. Selector de escena: las cinco de `ADVENTURE_CONTENT`, pintadas con `GameViewportView` y sus datos reales (fondo, overlays, escala, NPCs), con David movible.
2. Panel de luces: añadir, duplicar y borrar luces; arrastrarlas sobre la imagen (la posición se convierte a mundo con la misma cámara, ver `adventure-content/layout.ts`); tipo (point, spot, area), perfil y sus parámetros, color, intensidad, radio, ángulo, suavidad y tamaño de área. Ambiente (color e intensidad). Opcional: capas `dark` y `emissive` si existen en `public/assets/adventure/background/`.
3. Gizmos visibles solo en el editor: posición, radio, cono y rectángulo de área, y la línea de suelo de `depthScale`.
4. Exportar el bloque `lighting: { ambient, dark?, emissive?, lights: [...] }` de la escena como TypeScript listo para pegar (posiciones redondeadas a 2 decimales y, además, en píxeles del fondo como comentario), y JSON. Importar el `lighting` actual de la escena. Borrador en `localStorage` por escena, con try/catch.
5. Smoke: añadir una luz `flame`, arrastrarla, exportar e importar sin cambios; los píxeles cambian al encender la luz; vista a 390×844; sin errores de consola, página ni HTTP.

## Criterios

- Typecheck, lint (sin errores nuevos), tests y `smoke:scene-tuner` en verde; el resto de smokes sin cambios. Informe en `reports/C-004.md`.
