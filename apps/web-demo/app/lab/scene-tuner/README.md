# Afinador de escenas

`/lab/scene-tuner` copia las seis escenas de `ADVENTURE_CONTENT` (habitación, pueblo,
mina, backlog, sala de máquinas y heap) en un runtime temporal. Conserva fondo,
paredes, overlays, escala, planos, NPCs e ítems. Quita guiones, hotspots,
transiciones y música; no activa persistencia de la aventura. David se mueve con
clic en el suelo o teclado y lleva la linterna en la mano, con sus normales.

## El ajuste completo (rig)

El borrador es un `LightingRig` (`adventure-content/lighting-rig.ts`): iluminación de
la escena (ambiente, capas, luces, halos, partículas, paredes de sombra), planos,
escala, linterna (`playerLight`) y superficie de David (normales y ribete). El mismo
contrato lo usan el editor, la publicación y la aventura.

- **Luces:** añadir, duplicar o borrar; arrastrar el marcador (mantiene su z; X/Y/Z
  para cambiarla); tipo, perfil y su variación, color, intensidad, radio, dirección,
  apertura, suavidad, tamaño y halo visible de la fuente.
- **Linterna:** encendida o no en la vista previa, flare, color, intensidad, alcance,
  apertura, suavidad, inclinación, halo de la punta y rebote sobre David.
- **Superficie de David:** normales sí/no, fuerza del relieve, ribete y su anchura.
- **Sombras de planos:** activar y dar opacidad a los planos que ya proyectan sombra.
- **Partículas:** añadir y editar polvo, brasas o luciérnagas, incluidas las motas que
  iluminan (0 a 2 por emisor). Se colocan como las luces: en la vista del juego, su volumen
  se dibuja proyectado y el rombo del centro se arrastra (conserva la profundidad); en la
  vista 3D, un clic en su caja la selecciona y sus flechas la mueven en X, Y y Z. Las flechas
  van en lo último que se seleccionó, luz o partículas.
- **Estado de la historia:** casillas con los flags que cambian lo que se ve (luces,
  planos y capas condicionales). Solo afectan a la vista previa.
- **Escala de David:** filas y alturas de `depthScale`.

## Vista 3D del escenario

Debajo de la vista del juego, `Scene3D.tsx` muestra la escena en 3D con cámara
orbital (arrastrar para girar, rueda para acercar, botón derecho para desplazar). Se
oculta con «Vista 3D del escenario».

- El fondo se proyecta sobre el suelo (bajo la línea del horizonte) y sobre una pared
  vertical en el fondo de la zona transitable. Como la cámara del juego es
  ortográfica, la proyección es exacta en esos dos planos. Lo pintado que no está en
  ellos (paredes laterales, postes del dibujo) se ve estirado: es un esquema, no una
  reconstrucción.
- Cada plano es un cartón vertical en su `baseZ`, con su imagen y su máscara. Borde
  naranja si proyecta sombra; translúcido si depende de la historia. Al pasar el
  ratón se ve su id. Un plano sin `baseZ` se pega al fondo, o detrás de él si su
  `depth` es negativa.
- Luces: esfera de su color con su nombre y una línea hasta el suelo. Los focos
  muestran su cono y las de área su rectángulo; la seleccionada, también su alcance.
  Un clic en una luz la selecciona en el panel. La seleccionada lleva flechas
  (`TransformControls`: rojo X, verde Y, azul Z; el centro la mueve en el plano de la
  vista). Mientras se arrastra, la órbita se detiene y el borrador se actualiza unas
  diez veces por segundo, así que la vista del juego sigue la luz; al soltar, la
  posición queda redondeada a dos decimales.
- David y los NPCs son cápsulas con la altura de `depthScale`. Las partículas se ven
  como cajas de su volumen y la zona transitable como línea cian (obstáculos en magenta).
- La caja atenuada es lo que ve la cámara del juego.

Las cuentas puras (proyección del fondo, profundidad y vértices de los planos) están
en `lab-content/scene-tuner/view3d.ts`, con pruebas en `view3d.test.ts`.

## Límite de luces

Cada calidad pinta como mucho 8 (baja), 10 (media) o 12 (alta) luces, así que siempre
caben 6 de escena con la linterna encendida. Primero van la
linterna y su rebote (2 plazas si está encendida); después, las luces de la escena en
el orden de la lista, y al final las motas de partículas que iluminan. Las que no caben
no se pintan.

La lista numera las luces por prioridad y marca las que no se ven: «fuera del
límite» o «apagada por la historia» (su `when` es falso con los flags de la vista
previa). Debajo se resume cuántas se pintan y cuántas ocupa la linterna. El estado sale
de lo que el renderer pintó de verdad en el último frame. «Subir prioridad» y «Bajar
prioridad» cambian el orden, que se exporta y se aplica a la aventura.

La linterna arranca encendida solo en la mina y el backlog
(`FLASHLIGHT_PREVIEW_SCENES` en `adventure-content/flashlight.ts`); en las demás
escenas se puede encender a mano.

«Cargar iluminación de la escena» vuelve al ajuste del código. Los borradores se
guardan en `pointclick.scene-tuner.v1.<id>`; los antiguos (`{ lighting, depthScale }`)
se migran al abrirlos.

## Aplicar a la aventura

«Aplicar a la aventura» valida el rig y lo guarda en
`pointclick.lighting.published.v1.<id>`. `/adventure` (`useAdventureLighting`) lo lee
al arrancar y cada vez que cambia, también desde otra pestaña: actualiza luces,
planos, escala, linterna y superficie sin tocar posición, inventario, flags ni
partida. «Retirar ajuste aplicado» vuelve al ajuste del código.

Es por navegador: no escribe archivos del proyecto. Para llevar el resultado al
código o a otro equipo, copiar el JSON del ajuste completo (o el TypeScript de
iluminación) y pegarlo en el contenido; el de la mina vive en
`adventure-content/lighting/mine.json`.

## Importar y exportar

El JSON exportado es `pointclick-lighting-rig/v2` con `sceneId`. La importación
acepta ese formato, el `v1` de `/lab/relighting` y un bloque `lighting` suelto; lo que
falta sale de la escena. Solo se interpreta JSON, nunca código. Se rechaza un
`sceneId` de otra escena y se valida con el editor y con `validateContent` del motor.
**Las condiciones narrativas siempre salen del contenido**: la de la linterna y las
`when` de luces y planos con el mismo id se restauran aunque el JSON las cambie o
las quite. Las luces nuevas conservan la suya.

La proyección usa la cámara ortográfica de `adventure-content/layout.ts` (1920×1080,
altura 19.28, posición 0/5.4/25, inclinación −0.24); los tests la comparan con
`standOn` y `floorZ`.

## Estructura y verificación

- `adventure-content/lighting-rig.ts`: contrato, `parseRig`, `applyRig`, `rigJSON`.
- `app/lib/lightingOverrides.ts`: publicación en el navegador y evento de cambio.
- `lab-content/scene-tuner/model.ts`: geometría, exportación TypeScript y validación
  estricta de `lighting`, sin React ni Three.
- `TunerScene.tsx`: runtime sin guiones, linterna con flag propio del lab
  (`tuner.flashlight`) y telemetría desde `useFrame`.
- `SceneTuner.tsx`: controles, borradores y publicación, con try/catch en el almacenamiento.

Con la demo en `localhost:3000`: `npm run smoke:scene-tuner` (editor, seis escenas,
móvil) y `node e2e/smoke-lighting-publish.mjs` (aplicar, actualizar una partida
abierta en otra pestaña sin mover a David y retirar). Pruebas unitarias en
`adventure-content/lighting-rig.test.ts`.

## Pendiente: la interfaz

El owner la da por buena de momento, pero es incómoda para trabajar (2026-12-22). A mejorar:

- **Distribución:** el panel derecho es una columna larguísima; los controles de una
  luz quedan lejos de la vista y obligan a hacer scroll continuo. Agrupar en pestañas
  o secciones plegables (Escena · Luces · Linterna · David · Partículas · Sombras ·
  Exportar) y dejar a la vista solo lo de la luz seleccionada.
- **Vistas:** la vista del juego y la 3D compiten por espacio una debajo de otra.
  Ponerlas lado a lado o en pestañas, con tamaño ajustable.
- **Edición directa:** mover luces solo con flechas o campos; faltan arrastrar
  partículas y planos, ajustar el radio desde el propio marcador y atajos de teclado
  (borrar, duplicar, deshacer).
- **Deshacer/rehacer:** no existe; «Cargar iluminación de la escena» lo borra todo.
- **Lista de luces:** crece en horizontal y se vuelve ilegible con muchas luces.
  Lista vertical con reordenar arrastrando, visibilidad on/off y color de cada luz.
- **Campos:** deslizadores sin valor editable al lado, unidades sin explicar (mundo,
  píxeles, grados) y etiquetas largas. Unificar y mostrar el valor.
- **Exportar/aplicar:** los bloques de texto ocupan media página. Pasarlos a un
  diálogo y dejar a la vista solo «Aplicar a la aventura» y su estado.

## Limitaciones conocidas

- La linterna y la superficie de David son globales: la aventura usa las del rig
  publicado de la escena en la que se está, y las del código en las demás.
- El editor no crea planos con sombra nuevos ni edita su silueta (usar
  `/lab/mask-editor`); el motor admite como mucho 4 planos con sombra por escena.
- Las paredes de sombra (`shadowWalls`) se conservan pero no se editan aquí.
- No hay deshacer: «Cargar iluminación de la escena» es la vuelta atrás.
- En la vista 3D solo se mueven luces y partículas; planos y NPCs se ven pero no se
  arrastran.
