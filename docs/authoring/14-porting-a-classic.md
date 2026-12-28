# 14 — Portar una aventura clásica

Lo aprendido al llevar *Beneath a Steel Sky* entero al motor: qué pone el motor, qué hay que escribir y en qué orden.

## Antes de empezar: ¿se puede publicar?

Comprueba la licencia de los **datos** del juego, no la de ScummVM. Las de los *freeware* de Revolution y de
*Flight of the Amazon Queen* permiten versiones modificadas y gratuitas si conservas su `readme` y su copyright, y si
avisas a la vista de que es una versión modificada. Los datos originales y los extractores se quedan fuera de git.

## Qué pone el motor y qué pone el port

| Necesidad | Motor | Lo escribe el port |
|---|---|---|
| Sala, suelo, máscaras, escala por profundidad | `sceneAuthoring`, `pixelArt`, `walkable.clearance`, `hotspotPick: "listOrder"` | Extractor: imágenes, contornos y cajas |
| Suelo por cajas enlazadas (SCUMM, Queen) | `walkBoxes`, `onWalkBoxes` | Extractor: rectángulos y enlaces; qué pasa al toparse con una cerrada |
| Verbos propios y «dar X a Y» | `verbs`, `withItem`, `useVerbStore` (la orden a medio decir) | Su panel y sus respuestas |
| Personajes y sprites | `CharacterDefinition`, sprites de escena, `playerVariants` | Extractor de fotogramas |
| Guiones y conversaciones | Acciones, ramas, bucles, colas (`lane`), `runScript` | Traductor del lenguaje de guiones original |
| Rutinas de personajes fuera de pantalla | `npcWalkTo` con `sceneId`, `position()` de un guion | Quién hace qué y cómo se retoma al cargar |
| Puertas y salidas andando | `walkInto`, `through`, `holdFrame` | Dónde está el umbral |
| Dos botones y móvil | `useTouchMouseButtons` | Qué verbo es cada botón |
| Ver un trozo de la sala, con zoom | `createPixelCamera` | A quién sigue |
| Carga rápida | `packImages` + `loadImagePacks`, `preloadScene`, `sceneAhead` | Qué salas y sonidos lanza cada rutina |
| Sonido | `WebAudioAdapter`, `preloadAudio`, música por estado | Conversión a formatos web |
| Voces | `packVoices`, `createVoiceBank`, `createSpeechVoice` y `voice` en `act.say` | Número de frase → grabación |
| Idiomas | `registerRule` cambia las frases en marcha; las claves no cambian | Textos por idioma, con la misma clave |
| Partidas y pausa | `createSaveSlots` (con `format` si la partida es tuya), `createSaveGuard`, `webStorage`, `runtime.pause()` | Apuntar las rutinas antes de guardar |
| Menús, pantalla antigua y puntero | `@pointclick-engine/engine-ui` | El tema: fuentes, marcos y colores en variables CSS |
| Letra original | `BitmapFont`, `<BitmapText>` | Pasar su letra a `BitmapFont` (`bassText.ts` y `GameText.tsx` son dos ejemplos) |

## Orden que ha funcionado

1. **Una sala fiel**: fondo, suelo, máscaras y un personaje, comparados con capturas del original.
2. **El traductor de guiones**, no las salas a mano. Las primeras cinco salas de BASS se escribieron a mano; el resto
   salió de compilar los guiones, con menos errores y mucho antes.
3. **El recorrido sin navegador** (`createPlaythrough`) desde el primer puzle hasta los créditos. Es la red de seguridad.
   Si la lógica del juego son tablas, un explorador que pruebe lo que menos ha probado encuentra solo los fallos: en
   *Flight of the Amazon Queen* cada partida atascada señaló un error de lectura (`demo-content/queen/logic/explorer.ts`).
4. **Cada sala en un navegador.** La lógica puede pasar y la sala verse mal: puertas cruzadas a destiempo, parpadeos,
   personajes delante de lo que no toca. Al encontrar un fallo, busca el mismo en las demás salas.
5. Móvil, menús, idiomas, voces y carga, sobre un juego que ya se termina.

## Errores que costaron tiempo

- **Miles de imágenes de 1 KB**: la descarga la domina el número de peticiones, no el peso. Empaqueta desde el principio.
- **Tamaño por React y posición por `requestAnimationFrame`**: la imagen tiembla. Lo que cambia en cada fotograma se
  escribe entero y en un solo sitio.
- **Listas nuevas en cada render** como entrada de un sprite: reinician su animación.
- **Ampliar píxeles que no son cuadrados** con `sharp`: `resize(w, h)` recorta para mantener la proporción. Hace falta
  `fit: "fill"`. La sala parece buena hasta que un objeto no cuadra con el fondo.
- **Números con signo leídos sin él**: una salida en x = −16 se convierte en 65520 y nadie llega a ella.
- **Archivos que solo existen en la demo**: el paquete parecía funcionar porque la demo los servía.
  `npm run smoke:consumer` instala los paquetes en un proyecto vacío y juega; pásalo antes de publicar.
- **Funciones de servidor que cargan con `public/`**: Vercel las rechaza por encima de 250 MB
  (`outputFileTracingExcludes`).
- **La voz necesita un gesto previo** en Safari: `createVoicePlayer().unlock()` al pulsar «Jugar».

- **La letra original con tildes**: que el dibujo exista no basta. En *Amazon Queen* la «í» traía tres columnas vacías
  delante y partía las palabras («m ía»). Mira una frase con tildes, eñes y «¿¡» antes de dar la letra por buena.

- **Tamaño por zonas**: si el original encoge a los personajes por rectángulos de suelo, pásalos en `depthScale.zones`. Promediar
  por filas hacía que Joe cambiara de tamaño al pararse a hablar en 24 salas. Una sola fórmula para andar y para los gestos.
- **Puntos de apoyo con signo**: un dibujo puede tener el suyo fuera de sí mismo. Leídos sin signo, 257 dibujos de *Amazon Queen*
  quedaban fuera de la pantalla. Comprueba que ninguna pieza cae lejos de su sala.

## Qué sigue siendo propio de cada port

El traductor de guiones, porque cada compañía tenía su lenguaje; las rutinas de personajes de BASS
(`demo-content/bass-full/sky/runtime.ts`), que copian la lógica de Revolution; y los menús. Si un segundo port necesita
lo mismo, será el momento de subirlo al motor: con un solo caso se generaliza mal.
