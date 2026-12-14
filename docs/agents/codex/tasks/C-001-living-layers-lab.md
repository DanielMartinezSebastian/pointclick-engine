# C-001 — Prototipo de capas vivas: magma, letras y luz emitida

**Fase**: 20, tarea 08 ([ADR-0015](../../../decisions/0015-ambient-lights-and-scene-planes.md), punto 4) · **Ruta**: `/lab/magma`

## Contexto

El owner quiere que en el heap el río de magma (la zona marcada en `.ovis/paste-20261214-214732-1f1a95bd.png`) deje de ser parte del fondo y pase a ser una capa viva: el magma se desplaza, letras hexadecimales corren siguiendo el río y esa capa ilumina la escena (a David).

Este es el **prototipo**: vive en `apps/web-demo`, sin tocar los paquetes, para no chocar con sonnet, que está cambiando el renderer (perfiles de luz, planos). Su lógica se subirá al motor después, así que separa lo puro (sin React ni three) de lo que pinta.

Arte: Codex (imágenes) está generando `heap-plate` (cueva cercana con la vista en magenta) y `heap-vista` (el río solo, más ancho) en la QUEUE de imágenes, Q-028 y Q-029. Mientras no estén aprobados, usa `public/assets/adventure/background/bg-heap.jpg` y una máscara poligonal aproximada (la de la captura) para recortar la vista.

## Archivos permitidos

- `apps/web-demo/app/lab/magma/**` (nuevo)
- `apps/web-demo/lab-content/magma/**` (nuevo): datos y funciones puras
- `e2e/smoke-magma.mjs` (nuevo) y un script `smoke:magma` en el `package.json` raíz (solo esa línea)
- `docs/agents/codex/**` (tu informe y `NOTES.md`)

Nada de `packages/**`, `adventure-content/**` ni `app/adventure/**`.

## Pasos

1. **Datos puros** (`lab-content/magma/`), en coordenadas normalizadas del fondo (0–1, origen arriba a la izquierda):
   - `mask`: polígono de la vista recortada.
   - `river`: polilínea del cauce, con un ancho por vértice.
   - Funciones puras: longitud y punto/tangente a una distancia de la polilínea; posición de cada glifo en el tiempo (velocidad, separación, carril dentro del ancho); y `emittedLights(timeMs)`, que devuelve `SceneLight[]` (tipo del core, solo importar el tipo) que recorren el río.
   Tests con vitest.
2. **Capa `flow`**: shader que desplaza la textura de la vista a lo largo de la tangente del río (un mapa de flujo derivado de la polilínea, o UV desplazadas por bandas), con un brillo que late.
3. **Capa `glyphs`**: caracteres hexadecimales (`0-9`, `A-F`, `0x`) de un atlas generado en el cliente (canvas a textura), dibujados con instancias a lo largo del río, más grandes y brillantes cerca, más pequeños lejos, con un poco de aleatoriedad determinista.
4. **Composición**: la vista viva detrás; el fondo con el hueco (la máscara) delante; David (sprite `public/assets/sprites/david/david_idle.png`) delante, teñido con `evaluateLight` del core usando `emittedLights` y un ambiente bajo, como hacía el primer `/lab/lighting`. Un brillo aditivo de la capa en el borde del hueco ayuda a que se lea que la luz sale de ahí.
5. **Controles**: velocidad del flujo, densidad y velocidad de los glifos, intensidad de la luz emitida, mostrar/ocultar máscara y polilínea, mover a David a izquierda y derecha. Respeta `prefers-reduced-motion` (todo quieto, glifos estáticos).
6. **Smoke** `e2e/smoke-magma.mjs`: los píxeles de la zona del río cambian entre dos instantes; con movimiento reducido no cambian; David se aclara al acercarse al río; sin errores de consola, página ni HTTP; vista móvil a 390×844.

## Criterios

- `npm run typecheck`, `npm run lint` (sin errores nuevos), `npm test` y `npm run smoke:magma` en verde.
- El resto de smokes sigue verde: `npm run smoke`, `smoke:states`, `smoke:lighting`, `smoke:depth` (con la demo en marcha).
- Capturas: dos instantes del río, el modo de movimiento reducido y David cerca y lejos del río.
- Informe en `reports/C-001.md` según la plantilla del README.
