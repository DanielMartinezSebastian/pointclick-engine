# Táctil y pantalla vertical

Dos piezas del renderer (`@pointclick-engine/engine-renderer-r3f`) para llevar a móvil un juego pensado para ratón
sin cambiar su lógica. La demo de referencia es `apps/web-demo/app/demos/bass-ref/BassRef.tsx`.

## Clic derecho en táctil: `useTouchMouseButtons`

Las aventuras de dos botones (BASS: izquierdo mira y derecho usa; SCUMM: el derecho lanza el verbo por defecto)
necesitan el derecho. En vez de rediseñar la interfaz, los gestos se traducen a los botones que el juego ya
entiende:

| Gesto | Botón |
|-------|-------|
| Toque corto | izquierdo (`click`) |
| Pulsación larga (450 ms) sin moverse | derecho (`contextmenu`) |
| Segundo dedo durante el toque | derecho |
| Toque con «derecho fijado» | derecho (y se suelta solo) |
| El dedo se desplaza más de 12 px | nada (es un arrastre) |

```tsx
const fitRef = useRef<HTMLDivElement>(null);
const buttons = useTouchMouseButtons(fitRef, { enabled: touchDevice });
// buttons.press: toque en curso, para pintar un anillo de pulsación larga.
// buttons.latched / setLatched: el botón «Usar» de la interfaz fija el derecho para el siguiente toque.
```

El hook escucha en captura sobre `window`, se queda los eventos táctiles reales de dentro del elemento y reenvía en
el punto tocado `pointermove`, `pointerdown`, `pointerup` y `click` o `contextmenu` como si fueran de ratón. El
juego no distingue un dedo de un ratón. Con ratón no hace nada.

Las reglas son puras y están en `touchGestureButton` / `isSecondaryNow`, con tiempos y distancia configurables
(`longPressMs`, `slopPx`, `twoFingerSecondary`).

Si el juego usa la pulsación larga para otra cosa, por ejemplo el joystick flotante de las otras demos, hay que
desactivarla allí. En la demo: `<Joystick floating={false} />`.

## Ventana que sigue al personaje: `pixelWindowLayout` y `pixelWindowOffset`

Un juego de pixel art se pinta a un fotograma fijo (BASS: 320x200 nativos, 1600x1200 en pantalla). En vertical,
encajarlo entero lo deja diminuto. La ventana recorta ese fotograma sin reescalarlo de forma distinta:

- `pixelWindowLayout(frame, available, zoom, minViewWidth)` devuelve una escala **uniforme** (nada se estira) y el
  ancho visible. Con `zoom` 0 encaja la sala entera; con 1 llena el alto del hueco y recorta a los lados, con el
  límite de `minViewWidth`. En apaisado no recorta.
- `pixelWindowOffset(targetX, viewWidth, frameWidth, current, deadZone)` da el borde izquierdo para seguir al
  personaje: centrado en él, pegado a los bordes de la sala y quieto dentro de la zona muerta.

En la demo, la ventana se desplaza en píxeles nativos **enteros** para que la rejilla no se descuadre. Además:

- salta a su sitio al cambiar de sala;
- con el selector de diálogo abierto vuelve a la sala entera, porque sus líneas van de borde a borde;
- los textos sobre la cabeza y la etiqueta del puntero se colocan dentro de lo que se ve.

## Joystick

El joystick de la demo escribe en `useMobileInputStore`. Para que el motor lo lea, hay que pasar
`spriteRuntimeProps={{ getMobileInput: useMobileInputStore.getState }}` al `GameViewportView`.
