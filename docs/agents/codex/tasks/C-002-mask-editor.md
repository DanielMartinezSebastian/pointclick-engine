# C-002 — Editor de máscaras y polilíneas sobre los fondos

**Fase**: 20, tareas 07 y 09 · **Ruta**: `/lab/mask-editor`

## Contexto

Los huecos de las puertas, las ventanas y la vista del heap se recortan con polígonos normalizados en datos (ADR-0015, punto 5), y las capas vivas siguen polilíneas (el cauce del magma). Hoy esas coordenadas se calculan a ojo. El owner dibujó a mano el contorno del magma en `.ovis/paste-20261214-214732-1f1a95bd.png`: hace falta una herramienta para hacer eso y obtener los datos directamente.

## Archivos permitidos

- `apps/web-demo/app/lab/mask-editor/**` (nuevo)
- `apps/web-demo/lab-content/mask-editor/**` (nuevo): funciones puras y sus tests
- `e2e/smoke-mask-editor.mjs` (nuevo) y un script `smoke:mask-editor` en el `package.json` raíz (solo esa línea)
- `docs/agents/codex/**`

Nada de `packages/**`, `adventure-content/**` ni `app/adventure/**`.

## Pasos

1. Selector de fondo: los de `public/assets/adventure/background/` (los `.jpg`), mostrados a 16:9 ocupando el máximo posible.
2. Herramientas:
   - **Polígono**: clic para añadir vértices, arrastrar para moverlos, clic en una arista para insertar, tecla Supr para borrar el vértice seleccionado, cerrar con Intro o clic en el primero.
   - **Polilínea** con ancho por vértice (rueda del ratón o deslizador sobre el vértice seleccionado).
   - Varias formas por fondo, con nombre editable (`room-door`, `heap-vista`, `heap-river`…).
   - Zoom con la rueda y desplazamiento con espacio + arrastre; ajuste opcional a píxeles del fondo.
3. **Vista previa del recorte**: la zona del polígono se ve como hueco (a cuadros, o con un color sólido detrás) para juzgar el corte.
4. **Exportar e importar** JSON con coordenadas normalizadas 0–1 (origen arriba a la izquierda), redondeadas a 4 decimales: `{ background, shapes: [{ id, kind: "polygon" | "polyline", points: [[x, y], …], widths?: number[] }] }`. Copiar al portapapeles y descargar archivo; importar pegando o cargando un archivo. Guarda el trabajo en curso en `localStorage` por fondo, envuelto en try/catch.
5. Funciones puras con tests: normalizar y desnormalizar, insertar un vértice en la arista más cercana, punto dentro del polígono, simplificación opcional (Douglas-Peucker) con tolerancia en píxeles.
6. **Smoke**: dibuja un polígono de 4 puntos y una polilínea de 3, exporta, recarga, importa, y comprueba que el JSON coincide; vista a 390×844 sin desbordes; sin errores de consola, página ni HTTP.

## Criterios

- `npm run typecheck`, `npm run lint` (sin errores nuevos), `npm test` y `npm run smoke:mask-editor` en verde; el resto de smokes sigue verde.
- Un ejemplo exportado del contorno del magma del heap, aproximado al de la captura del owner, guardado en `apps/web-demo/lab-content/mask-editor/examples/heap.json`.
- Informe en `reports/C-002.md`.
