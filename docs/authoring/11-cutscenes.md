# Introducciones y secuencias por fotogramas

El core describe una cinemática como `CutsceneSequence`, sin navegador ni React. El renderer
la reproduce con `CutscenePlayer`: canvas a resolución nativa, ampliado sin suavizar, imágenes,
animaciones, fundidos, música, efectos y voces con subtítulos.

```tsx
import type { CutsceneSequence } from "@pointclick-engine/engine-core";
import { CutscenePlayer } from "@pointclick-engine/engine-renderer-r3f";

const intro: CutsceneSequence = {
  id: "opening",
  size: [320, 200],
  animations: {
    arrival: {
      sheet: "/intro/arrival.png", columns: 4, frameSize: [320, 200],
      frames: 12, frameMs: 80,
    },
  },
  steps: [
    { show: "/intro/title.png" }, { fadeIn: 500 }, { delay: 1000 },
    { animate: "arrival" },
    { voice: "/intro/arrival.ogg", text: "Al fin hemos llegado.", speaker: "guide" },
    { waitVoice: true }, { waitAnimation: true }, { fadeOut: 500 },
  ],
};

// El contenedor debe tener ancho y alto. El host decide qué montar al terminar.
<CutscenePlayer sequence={intro} style={{ width: "100%", aspectRatio: "8 / 5" }}
  onEnd={(skipped) => startGame(skipped)} />;
```

## Pasos y esperas

Cada paso tiene una operación. `show` dibuja una imagen sobre negro; `fadeIn` y `fadeOut`
reciben milisegundos. `delay` espera milisegundos. `clear: [x,y,w,h]` pinta negro en esa región.

`animate` reemplaza la animación actual y arranca inmediatamente. Con `wait: true` espera al
último fotograma. Sin ello, los siguientes pasos pueden sonar o hablar mientras se anima.
`waitAnimation` espera la animación actual; `stopAnimation` la interrumpe conservando el dibujo.

`voice` reemplaza la voz anterior y muestra su `text` opcional. `waitVoice` espera su final.
Un archivo fallido o el rechazo de autoplay libera la espera; el host puede continuar o saltar.
`sound` reemplaza el efecto actual, acepta `loop`; `stopSound` lo detiene. `music` reemplaza
la música actual y la repite en bucle. Música, voz y efecto son canales independientes.

## Imágenes completas y parches

Una animación de fotogramas completos usa `sheet`, `columns`, `frameSize`, `frames` y `frameMs`.
Una animación incremental usa `sheet`, `frames`, `frameMs` y un `patches` por fotograma:
`[sx, sy, width, height, dx, dy]`. El rectángulo de la hoja se dibuja en `(dx,dy)` del canvas,
conservando lo anterior. Un parche de ancho cero no modifica el canvas.

`cutsceneFrameRect(animation, frame)` devuelve ese rectángulo para ambos formatos.
`validateCutscene(sequence)` detecta operaciones desconocidas, referencias de animaciones
ausentes y metadatos de fotogramas incompletos. `cutsceneAssets(sequence)` devuelve URLs
únicas en `{ images, audio }`, útil para verificar el paquete de recursos antes de distribuirlo.

## Integración y ciclo de vida

- El player precarga las imágenes antes de comenzar; una imagen que falla se omite.
- `onEnd(false)` indica final natural y `onEnd(true)` indica salto. Se notifica una sola vez.
- Por defecto, clic, toque, Escape, Enter y espacio saltan la secuencia completa.
  `skippable={false}` lo impide; `skipHint={null}` oculta el aviso.
- `muted` silencia los canales sin acortar la duración de las voces.
- `renderSubtitle(text, speaker)` permite usar la fuente, colores y posición del juego.
- Cambiar `sequence` cancela la anterior. Al saltar o desmontar se detienen audio,
  intervalos de animación y esperas pendientes.
- Inicia la reproducción desde un gesto del jugador para permitir audio en el navegador.

Ejemplo real: `/demos/bass-opening`, con contenido normalizado en
`apps/web-demo/demo-content/bass-opening/`. Su prueba funcional no hace capturas:
`node e2e/smoke-bass-opening.mjs` (requiere el servidor en el puerto 3000).

## Dos zonas del mismo fondo

`GameSceneConfig.curtainGroup` permite modelar, por ejemplo, dos plantas del mismo dibujo.
Si ambas escenas tienen el mismo grupo **no vacío**, el cambio mantiene la imagen sin
cortina de transición. El estado, la zona transitable y los hotspots sí cambian. Entre grupos
distintos se conserva la transición habitual. No sustituye a `act.changeScene` ni a las
acciones de aparición y paseo de entrada del personaje.

## Ajustes del jugador

`volumes={{ voice, sound, music }}` (0 a 1) aplica el volumen de cada parte, también en marcha. `skipHint` admite un elemento
propio, que se coloca solo: BASS pinta el suyo con la letra del juego (`SkipHint`, en `BassOpening.tsx`).
