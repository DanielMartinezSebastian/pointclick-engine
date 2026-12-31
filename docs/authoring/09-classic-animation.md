# Animación clásica y acompañantes

Estas capacidades son del motor y sirven para cualquier juego. El contenido sigue siendo dato;
el core no depende de React, Three ni del navegador.

## Objetos animados de la escena

`GameSceneConfig.sprites` acepta `SceneSprite[]`. Cada sprite tiene un `id` único entre los
destinos animables, un mapa `animations` y el nombre de su `animation` inicial.

```ts
sprites: [{
  id: "globe",
  animation: "still",
  baseZ: 5,
  animations: {
    still: { frames: [{ image: "/globe-0.png", rect: [0.4, 0.6, 0.1, 0.2] }] },
    spin: {
      frames: globeFrames,
      fps: 12.5,
      next: "still",
    },
    hidden: { frames: [] },
  },
}]
```

Con `receivesLight: true` lo iluminan las luces de la escena, como a un personaje de pie en `baseZ`: también las que se
mueven, parpadean o se encienden. Su dibujo debe venir sin luz. Con `normal` en cada frame, la luz llega por su lado;
`rimLight` dibuja el borde a contraluz y `castShadow` da su sombra en el suelo. El estudio (`?studio`) lo exporta así.

Cada frame contiene una URL `image` y un `rect` normalizado `[x, y, ancho, alto]` con origen
arriba a la izquierda del fondo. `fps` vale 12 por defecto. `loop` vale false; al terminar se
mantiene el último frame, o se pasa a `next`. Una lista vacía oculta el sprite. `when` controla
su visibilidad con una condición; `baseZ` ordena el objeto con los pies de los personajes.

`act.animate("globe", "spin")` cambia el clip y deja continuar el guion. Con `{ wait: true }`
espera su final. No esperes el final de un bucle continuo. El mismo constructor sirve para
`"player"` y para el id de un NPC: en esos casos el nombre se busca en `CharacterDefinition.actions`.
Los clips de acción se reproducen una vez y tienen prioridad sobre caminar, hablar y reposar.

## Personajes

`CharacterDefinition.clips` sigue conteniendo `idle`, `north`, `south`, `west` y `east`.
Sus frames son URLs; `fps` indica la velocidad y `mirror` permite reutilizar un clip reflejado.

- `stand`: clips de reposo por dirección. El jugador y los acompañantes conservan la última
  dirección de marcha al detenerse.
- `speaking`: clip de habla común.
- `speakingByDirection`: mapa parcial por dirección; una dirección ausente usa `speaking`,
  y sin él se usan los frames de `clips.idle`.
- `actions`: clips por nombre para `act.animate`.
- `idleLoop`: un NPC sin `facing` reproduce todo `clips.idle` en bucle; sin esta opción muestra
  únicamente su primer frame.
- `idleVariants`: gestos de reposo de un pase, `{ clip, weight }[]`. Se precargan junto con
  los demás clips. Peso cero excluye un gesto; los pesos positivos determinan su probabilidad.
- `idlePause`: `[mínimo, máximo]` en milisegundos entre gestos, por defecto `[2000, 6000]`.
  Hablar, caminar o actuar interrumpe el gesto y reinicia la pausa.

```ts
idleVariants: [
  { clip: scratchClip, weight: 3 },
  { clip: readClip, weight: 1 },
],
idlePause: [2000, 6000],
```

Los gestos aleatorios los aplica `NpcSprite`. Su reloj puro del core, `createIdleScheduler`,
recibe `{ weight, durationMs }[]`, el intervalo y un generador `random` opcional en `[0, 1)`.
`advance(deltaMs, active)` devuelve el índice del gesto o `null` durante la pausa.
Esto permite verificar los tiempos y probabilidades sin navegador.

## Acompañantes

En `GameSceneNpc`, `follow: { distance: 2.5, speed: 4 }` habilita seguir al jugador.
Ambos campos son opcionales: esos son sus valores por defecto, en unidades de mundo y unidades
por segundo. El acompañante entra en la posición del jugador y mantiene después la separación.
Se detiene durante los bocadillos.

`follow.park` cambia la separación fija por un sitio al azar cerca del jugador, como Joey en BASS:

```ts
follow: { speed: 4.5, park: { spread: [3.2, 0.9], zones: [
  { rect: [-8, 2, 8, 9], allow: true }, { rect: [-6, 4, 6, 6], allow: false },
] } },
```

Cada `everyMs` (800 por defecto), si el jugador se ha movido (o una vez de cada cuatro), elige
un punto a ±`spread` (X, Z) de él. Si cae fuera de las zonas permitidas, prueba alrededor de su
propia posición, y si tampoco vale, no se mueve. Entre las zonas que contienen el punto gana la
última, y fuera de todas no vale. Sin `zones`, vale cualquier punto. Al llegar se gira hacia el
jugador. La lógica pura (`pickParkSpot`, `parkAllowed`, `shouldRepark`, `faceToward`) está en el core.

```ts
act.npcWalkTo("robot", [4, 1, 8], { wait: true }),
act.animate("robot", "weld", { wait: true }),
act.npcWalkTo("robot", null),
```

Un destino explícito suspende el seguimiento hasta recibir `null`. El movimiento de NPC requiere
el renderer y un NPC visible. Usa `findPath` con el suelo, walkmesh, agujeros, muros activos y
objetos con colisión de la escena. La ruta se recalcula al cambiar el destino o los obstáculos;
una ruta parcial no declara alcanzado un destino todavía inaccesible. Evita esperar destinos
fuera de la región accesible. La altura del personaje permanece constante.

El store mantiene `npcPositions` y `setNpcPosition(id, position)` para que el hotspot y su
`approach` sigan al NPC sin modificar el contenido. Estas posiciones se vacían al cambiar de sala.

## Puntos de parada y entradas, como en el original

Los juegos clásicos llevan al personaje a un punto concreto antes de cada acción y lo giran hacia un lado. En
BASS es la tabla `getTo` de cada sala: `fnAr(x, y)` y luego `fnTurnTo(dir)`. En el motor:

- `approach`: el punto de parada, en un hotspot o un NPC.
- `approachFacing: "north" | "south" | "west" | "east"`: al llegar, el jugador se gira y se queda de pie mirando
  hacia ese lado. Sin él, mira hacia donde andaba.
- `act.face(dir)`: lo mismo dentro de un guion.

Para que el personaje entre andando en una sala:

- en una transición, se pone `spawnPosition` en la puerta y `targetPosition` hasta donde anda;
- en una salida que se pulsa, `act.changeScene(sala, puerta)` seguido de `act.walkTo(destino)`, porque el guion
  sigue en la sala nueva.

La referencia de BASS (`demo-content/bass-ref/index.ts`) toma todos estos puntos de los scripts originales.
Convierte las coordenadas del juego a píxeles con (x − 128, y − 128), los pies de Foster.

## Arte de píxel y bocadillos propios

`GameSceneConfig.pixelArt` describe la resolución del fondo y su rejilla original:

```ts
pixelArt: { frame: [1600, 1152], scale: [5, 6] }
```

`PixelArtCharacters` ajusta el tamaño visible a las texturas y alinea los sprites con esa rejilla,
sin alterar física ni rutas. El viewport lo monta automáticamente; se exporta para escenas R3F
compuestas por el host. Las texturas de personajes deben usar la resolución del fondo ampliado.

Si el fondo tiene sombras o focos pintados, `pixelArt.playerTones` hace que el jugador los note: una rejilla de casillas y,
por cada una, lo que se suma a sus colores (de -255 a 255). Un dibujo colocado con `setPoses` no lo recibe solo: pásale
`tone: toneAt(mapa, x, y)`.

```ts
playerTones: { cell: [4, 4], columns: 80, map: "000111…", tones: [[0, 0, 0], [-40, -40, -20]] }
```

`GameViewportView` y `GameViewport` aceptan `speechBubble: ComponentType<SpeechBubbleProps>`.
El componente sustituye el bocadillo del jugador y de los NPCs; recibe texto, trigger, visibilidad,
velocidad y callbacks. Debe llamar a `onTypingDone(trigger)` cuando termina de escribir y a
`onDismiss` cuando procede cerrar. Respeta `persistent` para elecciones de diálogo.
`anchorPosition` identifica el anclaje del NPC; el componente se monta dentro de su grupo móvil.

## NPCs que caminan por guion

`act.npcWalkTo(id, destino, { wait: true })` también funciona sin `follow`: el NPC
camina, notifica la llegada y se queda allí. No se convierte en acompañante. Sin una
orden conserva su posición inicial, aunque esta sea un punto de entrada fuera del suelo.

`GameSceneNpc.moveSpeed` fija su velocidad en unidades de mundo por segundo (por defecto 4).
`navigationGround` permite usar otro `GameSceneGround`, por ejemplo el suelo de la planta baja
mientras el jugador está en una pasarela del mismo fondo. `navigationPadding` ajusta la
separación al borde de ese walkmesh (por defecto 0.7); un importador cuya rejilla ya incluye
el ancho del actor puede poner 0 para no sumar el margen dos veces.

`GameSceneNpc.height` fija la altura de su lienzo en mundo, independiente de `scene.depthScale`
y de la escala del jugador. Sin ella se conserva el comportamiento anterior. La caja de
interacción por defecto se adapta a esa altura; `clickBox` sigue teniendo prioridad.
Ejemplo real: vigilante pequeño de 28 píxeles bajo Foster grande de 56 en `/demos/bass-opening`.

## Sonido de un guion

`act.playSfx(url)` despacha `audio:playSfx` y emite `audio:sfxRequested` con categoría `sfx`.
No espera a que el sonido termine. El host debe conectar un `AudioPort` mediante la opción
`audio` del controlador o `attachAudioSystem`; sin puerto el guion continúa silenciosamente.

Después de modificar paquetes, ejecuta `npm run build:packages` antes de abrir la demo,
que consume los directorios `dist`.

## Música según el estado

`music.variants` cambia la pista de una escena sin guiones: suena la primera cuyo `when` se cumple.

```ts
music: {
  trackUrl: "/music/nave.ogg",
  variants: [
    { when: cond.flag("peligro"), trackUrl: "/music/peligro.ogg", loop: false }, // una vez y silencio
    { when: cond.flag("apagado"), trackUrl: null }, // silencio
  ],
}
```

Se reevalúa al cambiar flags o inventario y al cargar partida. La misma pista entre escenas no se reinicia.
