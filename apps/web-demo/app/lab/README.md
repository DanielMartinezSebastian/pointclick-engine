# Laboratorios

El índice `/lab` reúne las diecisiete rutas existentes, incluida `/lab/foreground/masks`.
`catalog.ts` mantiene título, tema, descripción y ruta; las miniaturas son capturas
reales en `public/assets/lab/index`, sin ejecutar escenas WebGL en el índice.
`thumbnails.ts` importa las imágenes estáticamente: Next genera URLs con huella de
contenido para invalidar la caché cuando cambian. `e2e/smoke-lab-index.mjs` compara el catálogo con
las páginas existentes y comprueba recursos, filtros y scroll móvil.

## De 3D a píxeles

`/lab/pixel-character` compara un personaje 3D con su sprite a resolución nativa.
Abre GLB, FBX, OBJ y otros siete formatos, y también imágenes, GIF y hojas de sprites; dibuja con diez estilos y guarda un kit con hojas,
normales, fotogramas y código para el motor. Trae doce modelos libres.
Véase [su guía](./pixel-character/README.md). Prueba: `npm run smoke:pixel-character`.

## Escena con volumen

`/lab/stage-3d`: un muelle sin fondo pintado, con cámara en perspectiva, escalera, rampa, verja, verbo propio («tirar»), placa con
guion y personaje de mallas o sprite. «Barriles con peso» descarga Rapier en ese momento. Contenido en
`lab-content/stage-3d/scene.ts`; prueba, `npm run smoke:stage-3d`.

## Dos juegos en una página

`/lab/several-games`: dos aventuras mínimas a la vez, con los mismos nombres a propósito ([guía](../../../../docs/authoring/17-several-games.md)).
Prueba, `npm run smoke:several-games`.

## Monitores antiguos

`/lab/monitors` enseña los diez monitores de `app/components/monitor` (cuatro generales y tres con el tema de cada juego) con una captura de cada juego
(`public/assets/lab/monitors`). «Jugar con este monitor» lo deja elegido en los ajustes de ese juego. La pantalla antigua (tipo, color e
intensidad) es `app/components/screen-effect`, la misma de los juegos; la curvatura solo existe en esta muestra. «Dentro de la pantalla»
ajusta el tamaño y el sitio de la imagen en pasos de 0,1 %, uno por monitor y juego, y «Copiar valores» da el JSON. La curvatura
(`tube.ts`) se calcula sobre la captura.

## Iluminación integrada

`/lab/relighting` usa `GameViewportView` y el mismo sistema de luces, sombras y
personaje de la aventura. Permite recorrer seis escenarios, editar fuentes,
comparar normales y ajustar el rebote de la linterna. El inicio de la mina usa
`adventure-content/lighting/mine.json`, el ajuste revisado por el usuario y el mismo
que usa la aventura.
«Luz combinada» recupera las fuentes guardadas de la mina y sus valores de linterna.
Las otras escenas usan sus fuentes originales atenuadas. No se modifican partidas.

En «Opciones extendidas · Partículas» se puede añadir polvo, brasas o luciérnagas,
cambiar su volumen, color, cantidad, velocidad, brillo y emisión. `Velocidad = 0`
congela su movimiento y pulso para comparar iluminación. La exportación JSON incluye
el emisor bajo `lighting.particles`, además de luces, normales, planos y linterna.

El renderer admite hasta cuatro emisores de 128 motas, dibujadas juntas en una
llamada. Hasta dos motas por emisor actúan también como luces puntuales reales:
su posición y pulso coinciden con la partícula visible. Se añaden después de las
luces del jugador, las emitidas por planos y las fuentes de escena. Respetan el
límite global de luces por calidad (`QUALITY_LIGHT_COUNT`: 8/10/12); si no quedan plazas, se ven pero no iluminan.
La calidad baja reduce las motas visibles a la mitad y omite halos y sombras.
El reloj vivo pausa movimiento y pulsos en pestañas ocultas y con movimiento reducido.
Los puntos usan profundidad del renderer; los halos seleccionados añaden oclusión
por la silueta de David y los planos que proyectan sombra. No son un sistema de
colisiones de partículas: las motas recorren su volumen y pueden atravesar objetos.

## Iluminación en la aventura

`/adventure` usa ya este sistema. `adventure-content/lighting.ts` aplica a las seis escenas
el ajuste aprobado (mina) y halos a las fuentes existentes, y configura a David con normales y
ribete (`adventureCharacter`). La linterna saca intensidad, color, alcance y rebote del mismo
JSON, lleva halo y flare, y cada vista del objeto en la mano tiene su mapa de normales
(`assets-src/generated/flashlight-normals.mjs`, con `--check` para verificarlos). Las
condiciones narrativas (tener la linterna, encenderla, luces de la historia) no cambian.

Para ajustar una escena con el sistema completo, usar `/lab/scene-tuner` y «Aplicar a la
aventura» (véase su README). Lo que se ve en `/lab/relighting` se traslada copiando su JSON
en el importador del afinador.

## Fotograma y oclusión

`FRAME_PHASE` establece física → movimiento → animación → pose de la mano → luz
portátil → fondo → sprite. Esto evita que, mientras camina, la linterna use la
pose del fotograma anterior respecto al cuerpo. La física de Rapier usa prioridad
`-10`, antes de los consumidores. Las prioridades negativas mantienen el render
automático de R3F. Al norte, la luz queda detrás; al sur y a los lados, delante.

## Comprobaciones

Con el servidor en `http://localhost:3000`:

```sh
node e2e/smoke-lab-index.mjs
node e2e/smoke-relighting.mjs
node e2e/smoke-particles.mjs
node e2e/smoke-scene-tuner.mjs
node e2e/smoke-lighting-publish.mjs
```

La prueba de iluminación audita la posición durante movimiento y en `onBeforeRender`,
comprueba el rebote en píxeles, sombras, exportación y scroll. La de partículas
apaga la emisión sin ocultar las motas y la compara con la emisión activa sobre
superficies, además de probar las variantes y el JSON exportado.
