# Móvil para aventuras clásicas: mejoras y estado en el motor

Fecha: 2026-12-23. Origen: adaptar la referencia de *Beneath a Steel Sky* (`/demos/bass-ref`) a móvil sin cambiar
su interfaz original. Guía de uso: [`docs/authoring/10-touch-and-portrait.md`](../../authoring/10-touch-and-portrait.md).

## Mejoras hechas

| # | Mejora | Dónde vive | ¿Reutilizable tal cual? |
|---|--------|------------|-------------------------|
| 1 | Gestos → botones del ratón: toque = izquierdo; pulsación larga o dos dedos = derecho | `useTouchMouseButtons` (renderer) | Sí |
| 2 | Lupa: un toque solo apunta (`pointermove`), como el hover del ratón; arrastrar sigue moviendo la vista | opción `hover` de `useTouchMouseButtons` | Sí, si el juego pinta algo al pasar el puntero |
| 3 | Arrastrar para mirar lo que no entra | opción `onDrag` de `useTouchMouseButtons` | Sí (solo da los desplazamientos) |
| 4 | Juego a toda pantalla sin deformar: escala uniforme, recorte y seguimiento | `pixelWindowLayout`, `pixelWindowOffset`, `clampPixelWindow` (renderer, puros) | Sí |
| 5 | Cámara: sigue al jugador, vuelve tras arrastrar, va a quien habla fuera de la vista | bucle de `BassRef.tsx` (demo) | **No**: hay que copiarlo |
| 6 | Canvas a resolución exacta en móviles de 3x | prop `dpr` de `GameViewportView` | Sí |
| 7 | El rayo de los toques reenviados usa la posición en pantalla (`clientX/Y`), no `offsetX/Y` | `eventToNdc` en `cameraRay.ts` (renderer) | Sí, ya activo en todos los juegos (solo para eventos sintéticos) |
| 8 | Barra de objetos original adaptada al ancho, con desplazamiento por sus flechas | `bassUi.tsx` (demo) | No: es la interfaz propia de BASS |
| 9 | Textos más pequeños en el móvil (`textScale`) y partidos al ancho visible | `bassUi.tsx` / `bassText.ts` (demo) | No: dependen de la fuente de BASS |
| 10 | Un toque que actúa no deja el nombre del objeto en pantalla | `bassUi.tsx` (demo) | No |
| 11 | El verbo sale del último botón pulsado, sin ventana de tiempo | `BassVerbs` (demo) | No: arregla un hueco del contrato del motor (ver abajo) |
| 12 | Joystick sin el modo flotante (la pulsación larga es «usar»), con el mismo margen a los dos bordes y zona táctil del tamaño de su base (+12 px) | `Joystick` (`floating`, `centered`) y CSS de la demo | Solo dentro de `apps/web-demo` |
| 13 | El smoke espera a que acabe el paseo (`data-walking`) | `e2e/smoke-adventure.mjs` | Infraestructura de pruebas |

## Evaluación: qué falta para usarlo en otros juegos sin copiar código

Bien resuelto en el motor: los puntos 1, 2, 3, 4, 6 y 7. Son piezas pequeñas, sin dependencias de BASS, con tests de
sus reglas puras (`touchButtons.test.ts`, `cameraRayNdc.test.ts`).

Pendiente, por orden de valor:

1. **Cámara de ventana como hook del renderer** (punto 5). Ahora son unas 40 líneas en `BassRef.tsx`. Propuesta:
   `usePixelWindowCamera({ frame, available, getTarget, getFocus, panHoldMs, deadZone, smoothing })`. Devolvería la
   transformación CSS y la ventana visible, y aceptaría los arrastres de `onDrag`.
   `getFocus` por defecto: el NPC que habla (`useDialogStore.speaker`) en `sceneStore.npcPositions`. Así no
   dependería de cómo pinta cada juego sus bocadillos.
2. **Botón que abrió el menú de verbos** (punto 11). El motor activa los hotspots en `pointerdown` y no dice con qué
   botón. Cada juego de dos botones tiene que adivinarlo. Propuesta: añadir `button: 0 | 2` a `VerbMenuProps`, o
   un verbo por botón en la escena (`buttonVerbs: { primary: "look", secondary: "use" }`). Así `BassVerbs` sería
   una línea.
3. **Contenedor de pixel art** (puntos 4 y 6 juntos). La demo monta a mano la caja escalada, el `dpr` real y la
   capa de interfaz en píxeles nativos. Un `<PixelArtStage frame={[320, 192]} scale={...}>` del renderer haría eso
   y expondría a la interfaz la ventana visible, que hoy es estado propio de `bassUi.tsx`.
4. **Joystick en el renderer** (punto 12). `Joystick` y `FloatingJoystick` viven en `apps/web-demo/app/components`.
   Otro proyecto no los tiene. Moverlos al renderer, con `floating` y la posición como props, o como adaptador de
   entrada (el puerto ya existe: `getMobileInput`).
5. **Tests del hook táctil en DOM**. Las reglas puras están cubiertas, pero el reenvío de eventos, la lupa y la
   supresión de los eventos de compatibilidad no. Hace falta un test con `jsdom` que dispare `PointerEvent` táctiles
   y compruebe lo que recibe el elemento.
6. **Hover genérico**. La lupa solo enseña algo si el juego pinta nombres al pasar el puntero. BASS lo hace en su
   capa propia. La interfaz por defecto del motor no tiene etiqueta de hover: si se quiere que la lupa sirva sin
   interfaz propia, falta un `HoverLabel` del renderer con el `label` del hotspot bajo el puntero.

No hace falta llevar al motor: la barra de objetos de BASS, su fuente y la escala de sus textos (puntos 8 a 10). Son
la interfaz de ese juego; otro juego aporta la suya por `overlay`, `verbMenu`, `speechBubble` y `dialogueChoices`.

## Riesgos conocidos

- En `npm run dev`, el indicador de Next («N») tapa el joystick y se queda sus toques. En producción no aparece.
- Safari no se ha probado en un iPhone real, solo WebKit de Playwright en Windows. Allí la imagen se veía
  suavizada, quizá por cómo rasteriza la capa con `transform`. El dueño usa Android, donde funciona.
- Smoke de la aventura intermitente en la plaza («el break libera al glitch»). Al acercar la cámara a la diana con
  clics de suelo, David a veces se queda deslizándose contra una valla, su paseo no termina y se agota la espera de
  20 s.
  - Resultados del 2026-12-23: 61/61 dos veces y 36/37 cuatro veces.
  - Falla también con el rayo de los clics reales idéntico al anterior, así que no es el punto 7. Aun así, ese
    punto se limitó a los eventos sintéticos por prudencia.
  - Hay que investigar el paseo bloqueado: un destino inalcanzable debería acabar el paseo, no dejarlo activo.
