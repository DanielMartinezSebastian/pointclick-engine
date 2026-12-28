# Táctil y pantalla completa en el móvil

Dos piezas del renderer (`@pointclick-engine/engine-renderer-r3f`) para llevar a móvil un juego pensado para ratón
sin cambiar su lógica. La demo de referencia es `apps/web-demo/app/demos/bass-ref/BassRef.tsx`.

## Los dedos no son un ratón: qué hace el motor solo

| Problema | Qué hace por defecto |
|---|---|
| El dedo tapa lo que toca y cae al lado | Tocar junto a un hotspot cuenta como tocarlo: lo que mide menos de 72 px CSS (`TOUCH_TARGET_PX`) recibe hasta 24 de margen a cada lado; lo grande, nada, para poder tocar el suelo de al lado. Si hay algo justo debajo, gana eso |
| El pulgar tiembla al mantenerlo | La pulsación larga aguanta 16 px de movimiento, dura 400 ms y el móvil vibra un instante |
| El joystick se empuja torcido | Andando contra el borde del suelo se resbala, también por un suelo escalonado (`stepInsideWalkable`) |
| iOS selecciona texto o abre su menú | Desactivado en la zona de juego |

Con ratón no cambia nada. Vale para el visor tal cual y para `useTouchMouseButtons`. Un juego con **sus propias zonas** le pasa `aim`, con la función
`aimAt(punto, rectángulos)` (Queen lo hace así); uno que pinta algo encima de la sala lo apaga mientras tanto (BASS, con su barra de objetos).
`npm run smoke:touch` lo prueba con toques desviados. **Prueba siempre fuera del centro**: con un clic exacto todo parece ir bien.

## Clic derecho en táctil: `useTouchMouseButtons`

Las aventuras de dos botones (BASS: izquierdo mira y derecho usa; SCUMM: el derecho lanza el verbo por defecto)
necesitan el derecho. En vez de rediseñar la interfaz, los gestos se traducen a los botones que el juego ya
entiende:

| Gesto | Botón |
|-------|-------|
| Toque corto | izquierdo (`click`) |
| Pulsación larga (400 ms) sin moverse | derecho (`contextmenu`) |
| Segundo dedo durante el toque | derecho |
| Toque con «derecho fijado» | derecho (y se suelta solo) |
| El dedo se desplaza más de 16 px | ningún clic: `onDrag(dx, dy, phase)` (mover la vista) |

```tsx
const fitRef = useRef<HTMLDivElement>(null);
const buttons = useTouchMouseButtons(fitRef, { enabled: touchDevice, onDrag: (dx, dy) => panView(dx, dy) });
// buttons.press: toque en curso, para pintar un anillo de pulsación larga.
// buttons.latched / setLatched: para un botón propio que fije el derecho para el siguiente toque (BASS no lo usa:
// no añade interfaz que no tenga el original).
```

El hook escucha en captura sobre `window`, se queda los eventos táctiles reales de dentro del elemento y reenvía en
el punto tocado `pointermove`, `pointerdown`, `pointerup` y `click` o `contextmenu` como si fueran de ratón. El
juego no distingue un dedo de un ratón. Con ratón no hace nada.

Las reglas son puras y están en `touchGestureButton` / `isSecondaryNow`, con tiempos y distancia configurables
(`longPressMs`, `slopPx`, `twoFingerSecondary`).

### Pellizco (`onPinch`) y ratón (`mouse`)

`onPinch({ scale, x, y, dx, dy })` llega en cada paso de un pellizco; con él, dos dedos solo son el botón derecho si se
levantan sin moverse. `pixelWindowZoom(frame, available, factor)` da la ventana para ese zoom. Con `mouse: true`, el botón
izquierdo del ratón también arrastra la vista: el clic se envía al soltar, si no se movió.

### Lupa: explorar sin actuar (`hover`)

Con `hover: true`, un toque solo apunta: envía `pointermove` donde se tocó, como un ratón sin pulsar, y nunca un clic
(tampoco la pulsación larga ni el segundo dedo). Arrastrar sigue moviendo la vista (`onDrag`), así que se puede
recorrer la escena y tocar lo que se quiera identificar. El juego decide qué enseña al pasar el puntero; BASS pinta
el nombre y su mira.

En la demo, los botones van abajo a la izquierda, lejos del joystick: objetos (la barra original), lupa (este modo), sonido y
pausa. El objeto que se lleva en la mano aparece junto a ellos, con una X para soltarlo. Con ratón son los mismos
controles sin lupa ni joystick, en una barra bajo el juego; la tecla H la quita junto con el marco.

Sin lupa, un toque actúa y no deja el nombre en pantalla, para que no se solape con lo que se dice. En el móvil los
textos se pintan a la mitad del tamaño de los píxeles del juego (`textScale` 0,5).

Si el juego usa la pulsación larga para otra cosa, por ejemplo el joystick flotante de las otras demos, hay que
desactivarla allí. En la demo: `<Joystick floating={false} />`.

## Pantalla completa en el móvil: `pixelWindowLayout`, `pixelWindowOffset` y `clampPixelWindow`

Un juego de pixel art se pinta a un fotograma fijo (BASS: 320x192 nativos, 1600x1152 en pantalla). En el móvil
ocupa toda la pantalla, de ancho y de alto: se recorta lo que no cabe, sin estirar nada.

- `pixelWindowLayout(frame, available, zoom)` devuelve una escala **uniforme** y el trozo visible (ancho y alto).
  - Con `zoom` 0 encaja el fotograma entero, con franjas (escritorio).
  - Con 1 lo cubre: en vertical llena el alto y recorta a los lados; en apaisado llena el ancho y recorta arriba y
    abajo.
  - Sin hueco medido devuelve escala 0, en vez de dividir por cero.
- `pixelWindowOffset(target, viewSize, frameSize, current, deadZone)` da el inicio de la ventana en un eje para
  seguir un punto: centrada en él, pegada a los bordes y quieta dentro de la zona muerta.
- `clampPixelWindow` mantiene dentro del fotograma la vista que se mueve a mano.

### Comportamiento en la demo

- **Cámara**:
  - sigue a Foster en los dos ejes y se desplaza en píxeles nativos **enteros**, para que la rejilla no se
    descuadre;
  - al cambiar de sala salta a su sitio;
  - mientras habla otro personaje, va a él. `follow` devuelve `speaker` (dónde está quien habla) y `conversation` (si aquello sigue, o `"waiting"`
    si hay que elegir), y el motor se queda con él entre frase y frase; vuelve a Foster al acabar, si habla otro o si Foster echa a andar.
- **Arrastre**: arrastrar con un dedo (`onDrag`) mueve la vista para mirar lo que no entra; a los 3 s vuelve a
  Foster.
- **Interfaz del original, dentro de lo visible**:
  - la barra de objetos baja arriba, como en el juego: con el ratón al llevarlo a la fila de arriba, con el dedo
    tocando arriba del todo;
  - tiene tantas casillas como quepan entre sus dos flechas y las flechas la desplazan;
  - el texto hablado, el nombre bajo el puntero y el selector de diálogo se parten al ancho visible, con la misma
    fuente y el mismo tamaño.
- **Pantalla**: no hay paneles propios; solo un icono de pantalla completa sobre el canvas, y el joystick a la misma
  distancia del borde derecho y del inferior.
- **`dpr` del canvas**: `GameViewportView` acepta `dpr`. R3F limita el dpr a 2, así que un móvil de 3x pintaría el
  canvas a dos tercios y el escalado descuadraría los píxeles. La demo pasa el `devicePixelRatio` real.
- **Elección del verbo**: el menú de verbos usa el **último** botón pulsado, sin ventana de tiempo, porque puede
  tardar en abrirse mientras el personaje anda. El eco izquierdo inmediato de un clic derecho no cuenta.

## Joystick

El joystick de la demo escribe en `useMobileInputStore`. Para que el motor lo lea, hay que pasar
`spriteRuntimeProps={{ getMobileInput: useMobileInputStore.getState }}` al `GameViewportView`.

No tapa lo que tiene debajo: un toque suelto sobre él, con algo de la escena ahí, es tocar eso.
