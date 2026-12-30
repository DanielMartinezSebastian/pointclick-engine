# The Last Light · Inicio y puerta interior

El inicio muestra un primer plano grande de RobotExpressive a la izquierda, el
menú lateral con espacio libre a la derecha y los créditos al pie. Mantiene Empezar/Otra vez, Opciones,
Cómo se juega, Créditos y el enlace a Demos. En vertical, el menú queda debajo
del robot. BASS y Queen conservan sus menús.

## Robot

`RobotTitle.tsx` carga el GLB original de RobotExpressive y lo dibuja en 3D en
tiempo real. `robot-title-scene.ts` usa sus materiales, esqueleto y clips Idle,
Wave, Yes y ThumbsUp, con transiciones suaves. El encuadre es un plano americano
cerrado. La iluminación de luna usa los tonos fríos de la aventura, relleno tenue
y contraluz, con sombras del modelo y latón desaturado. El autor es Tomás Laulhé
/ Quaternius, con modificaciones de Don McCurdy (CC0).

El renderer se importa al entrar en el menú, adapta su resolución al espacio
disponible y limita el DPR a 1,5. Al empezar a jugar se liberan el renderer,
animaciones, geometrías, materiales y texturas del primer plano. Una hoja
renderizada previamente sirve de imagen durante la carga o sin WebGL.

La animación se detiene al abrir un panel o al pedir movimiento reducido, y su
reloj no avanza en pestañas ocultas. La hoja de respaldo y sus datos están en
`public/assets/demos/last-light/title/`.

## Mar del menú

`TitleSea.tsx` compone el cielo, la luna, las nubes, el mar, las olas, la niebla y
las tres rocas con espuma del muelle. No incluye las capas de madera ni edificios.
Usa `PixelAnimation` a 448 × 252 y ocho fotogramas por segundo; también respeta
movimiento reducido y la pausa de los paneles. El fondo se adapta al marco de PC
y a la pantalla vertical. El menú queda separado del borde derecho.

## El final

Al irse a dormir, `EndingSea.tsx` sustituye al robot y a su mar: el faro encendido, con su haz dando la vuelta por detrás y por delante de la torre, y el barco
alejándose. Durante nueve segundos (`FILM_MS`, igual que en la hoja de estilos) la cámara se abre desde la lámpara y después llega el menú con «Fin»; un toque o
una tecla lo adelantan, y con movimiento reducido no hay viaje. El faro es «lighthouse on a sea rock», de Nikseno (CC BY 4.0), dibujado por
`scripts/last-light-art.mjs … lighthouse`. Lo que comparte con el mar del título está en `seaDrawing.ts`.

## Opciones

`TitleMenu.tsx` reutiliza los paneles y la navegación con teclado del motor. Se
pueden ajustar idioma español/inglés, sonido, nombres de objetos, pantalla
completa, marcos de PC, distancia y los efectos de pantalla de BASS/Queen.
Los marcos se aplican al menú y al juego, adaptando el contenedor que mide
`usePixelStage`. En móvil se mantiene la pantalla entera.

Marcos y efectos se guardan con los demás ajustes (`last-light:settings`), separados de los
ajustes de las otras demos. Las opciones durante la partida pausan el runtime;
cerrarlas lo reanuda. Escape abre las opciones y vuelve atrás en los paneles.

## Puerta

La puerta interior reproduce la forma arqueada, las bandas y la pintura oxidada
de la exterior. Las bisagras se ven a la izquierda desde dentro. Abre hacia la
sala hasta 115°, manteniendo parte de la hoja visible delante de la jamba
izquierda. Solo el estado cerrado se recorta al hueco; los estados abiertos
pueden cubrir la piedra y salir parcialmente del encuadre por la izquierda.
Los seis estados conservan encuadre y alfa binario.

`public/assets/demos/last-light/door-inside/model.glb` es el modelo fuente, con
la textura tomada de la puerta exterior y la animación **Open**. Se puede abrir
directamente en Pixel Character. Los PNG se renderizan mediante el mismo
`PixelStudio`, sin imágenes generadas por IA.

En la sala, la hoja ofrece Abrir/Cerrar y el umbral ofrece Salida solo estando
abierta. Salir devuelve al lado derecho del muelle. Volver a entrar conserva el
puzle. La lubricación de las bisagras se recuerda aunque se cierre de nuevo.
La bandera `door` (0–5) sincroniza ambos lados; `door.oiled` recuerda el aceite.

## Regenerar y comprobar

Con el servidor en marcha, desde la raíz:

```sh
node apps/web-demo/scripts/last-light-menu.mjs http://localhost:3000
node apps/web-demo/scripts/last-light-menu.mjs http://localhost:3000 doors
node e2e/smoke-last-light-menu.mjs http://localhost:3000
node e2e/smoke-last-light.mjs http://localhost:3000
```

El primer comando regenera robot y puerta; el segundo, solo la puerta. Las
capturas de la verificación están en `.playwright-mcp/last-light-menu/`.

## Estilo pixelado del título (29-12-2026)

El robot se dibuja con `MeshToonMaterial` de tres bandas, sin antialiasing ni tone mapping, a una resolución en la que cada píxel mide lo mismo que los del mar
(448 de ancho en la página) y se amplía con `image-rendering: pixelated`. Va ladeado 5° (roll de la cámara), con luz dorada por la izquierda y contraluz azul oscuro por la derecha.
`TitleRain.tsx` pinta la lluvia en esos mismos píxeles: pocas gotas, las lejanas más cortas y más tenues. Se detiene cuando el título está en pausa.

## Kit propio del menú (29-12-2026)

Las piezas pintadas por Codex (`assets-src/generated/raw/last-light-title-ui`, pedido `LL-T01`) pasan por `/lab/pixel-character` con la paleta de las salas y salen ×4 en
`public/assets/demos/last-light/ui/`: `panel`, `button-normal/selected/pressed`, `slider-thumb`, `toggle-off/on` y los rótulos `lettering-es/en`.
`scripts/last-light-title-ui.mjs` las rehace (`node apps/web-demo/scripts/last-light-title-ui.mjs`, con el servidor en marcha). `lastLight.module.css` las usa por las variables `--menu-*`.
Los interruptores y los rótulos pixelados no se usan: los interruptores salen toscos y se mantienen los de BASS, y el título sigue siendo texto con la fuente del juego.
