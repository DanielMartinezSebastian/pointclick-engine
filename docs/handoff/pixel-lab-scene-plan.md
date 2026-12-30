# Taller de sprites: encajar el personaje en un escenario (plan, 29-12-2026)

Petición del owner: ampliar `/lab/pixel-character` para **meter lo que se renderiza dentro de un escenario** que también se pueda ajustar y pixelar por separado; colocar
y orientar los assets con precisión; **escenarios preset** para probar tipos de escena; y vistas para comparar el original, el sprite y el motor.
**Hecho el 29-12-2026** (ver el README del laboratorio): dos pasadas, seis escenarios 3D, fondos y decorados desde archivo, colocación al píxel, oclusión por profundidad, varias piezas, jugar la
escena en el motor y guardar/reabrir. **Queda**: modo «una sola pasada», silueta del original superpuesta, y volver a dibujar una pieza ya dejada en la escena.
Lo que sigue es el plan original. Era solo investigación: no se había escrito código. Otro agente (`pointclick-engine-dc`) tiene el laboratorio en su lista y `settings.ts` aparece modificado
ahora mismo, así que **antes de empezar, preguntar quién lo está editando**.

## Lo que hay hoy (leído, no probado)

- `studio.ts` (`PixelStudio`): una `THREE.Scene` con un `pivot`, un modelo, una luz clave y una hemisférica; cámara **ortográfica** (`span`, `elevation`, `targetY`, `angle`).
  Renderiza cada capa (`final, albedo, normal, emissive, depth, material, id`) `samples` veces más grande y `pixels.ts` la baja a la rejilla (`finish`). Es **un solo objeto, sin suelo ni decorado**.
- `PixelCharacterLab.tsx`: mesa a la izquierda con dos paneles (`Modelo` | `Sprite`; el primero se alterna con `En el motor` = `EngineLight`), tira de fotogramas y auditoría;
  a la derecha, secciones plegables (Modelo, Movimiento, Cuadrícula, Vista, Luz, Forma, Paleta, Trama, Línea, Exportar).
- `EngineLight.tsx`: el sprite exportado dentro del motor real (`CharacterSprite` + normales + lámpara). Es lo más parecido a un escenario, pero sobre fondo vacío.
- Ya hay escenarios que se pueden reutilizar: `/lab/stage-3d` (`lab-content/stage-3d/scene.ts`: muelle, escalera, rampa, verja, con `GroundArea`) y `/lab/scene-tuner`
  (las seis escenas de la aventura con fondo pintado, planos y proyección `PROJECTION` en `lab-content/scene-tuner/model.ts`, 1920×1080).

## Cómo encajarlo: tres capas independientes

La idea es no mezclar tres cosas que hoy van juntas: **el decorado**, **el actor** y **la composición**.

1. **Decorado (`Backdrop`)**: o una imagen pintada (como las escenas del motor) o un conjunto 3D (`SetPreset`: suelo, paredes, props). Se renderiza con **su propio** pixelado:
   el mismo `finish()` pero con ajustes propios (`size`, `samples`, paleta, trama, línea). Así el fondo puede ser 320×180 y el personaje 64 px, o los dos a la misma rejilla.
2. **Actor**: lo que ya hace `PixelStudio`. Se añade una **colocación** (`Placement`): `x, z` en el suelo, `y` (altura), `yaw` (orientación respecto al decorado, aparte del `angle` de la cámara),
   `scale` y un modo `snap` (a píxel entero, a medio píxel, libre). Es lo que permite ajustar «con más precisión».
3. **Composición**: dos modos.
   - **Una pasada** (`mode: "joint"`): decorado y actor en la misma escena 3D y pixelados juntos. Lo más fiel a un juego 3D→pixel (sombras y luz compartidas, oclusión correcta).
   - **Dos pasadas** (`mode: "layered"`): el actor se pixela con su rejilla y se pega sobre el fondo ya pixelado, como hace el motor con sprites sobre un fondo pintado. Aquí se ve
     si el sprite «encaja» de verdad (escala de píxel, luz, sombra proyectada). Es la comparación que interesa para el kit exportado.

Recomendación: empezar por **dos pasadas** (más barata y es lo que consume el motor) y añadir «una pasada» después.

## Piezas nuevas (propuesta de archivos, junto a las actuales)

| Archivo | Qué hace |
|---|---|
| `scenes.ts` | catálogo de presets y el tipo `ScenePreset` (decorado, cámara, luces, suelo, escala de píxel, sitios para el actor) |
| `placement.ts` | `Placement`, ajustes con límites y paso (como `view.ts` con `VIEW_LIMITS`), redondeo a píxel y funciones puras con prueba |
| `compose.ts` | puras: pega el sprite sobre el fondo, calcula pies/ancla, sombra de contacto; tests como `pixels.test.ts` |
| `SceneStage.tsx` | el panel: canvas del decorado + capa del actor + guías |
| `PlacementPanel.tsx` | sección «Escenario» de la columna derecha |

`studio.ts` ya expone `foot(settings)` (dónde cae el punto entre los pies, en píxeles) y `fit()`: son la base para anclar al suelo. Falta que el estudio acepte
un `Group` de decorado en la misma `scene` (modo «una pasada») y una cámara que se pueda compartir con el decorado.

## Escenarios preset (para probar)

Cada uno es un `ScenePreset` con una cámara y una escala de píxel fijas. Lista inicial, pensada para cubrir lo que el motor distingue:

1. **Habitación interior (3/4)**: suelo de baldosas, dos paredes, luz de ventana y lámpara. Prueba luz cálida y sombras suaves.
2. **Pasillo en perspectiva lateral**: cámara baja, personaje que cruza de lado. Prueba orientación a 4 y 8 direcciones.
3. **Plataforma o muelle con desnivel** (reutiliza `stage-3d`): escalera y rampa. Prueba pies sobre alturas.
4. **Exterior de día**: suelo y cielo planos, sol fuerte. Prueba la sombra proyectada y el contraste.
5. **Noche con una farola**: casi todo oscuro, una luz puntual. Prueba normales y el borde iluminado.
6. **Fondo liso de referencia** (gris medio y cuadrícula de píxeles): para medir tamaño y alineación sin distracciones.
7. **Escena del juego** (las de `ADVENTURE_CONTENT` por `scene-tuner`, y las de BASS o Queen como imagen): el sprite sobre un fondo pintado real, la prueba definitiva de escala.

Los cuatro primeros pueden ser conjuntos 3D sencillos hechos con cajas (como `makeExplorer`); el 7 es solo una imagen con una línea de suelo marcada. Los presets serían editables,
guardables en `localStorage` (con try/catch) y exportables en JSON, como hace «Copiar valores» en `/lab/monitors`.

## Vistas (lo que el owner pidió: original, motor y cómo encaja)

Un selector de vista encima de los paneles, de **uno, dos o tres paneles** a elegir:

- **Original**: el modelo 3D liso, sin pixelar, ya en el decorado (cámara orbitable). Hoy es «Modelo».
- **Sprite**: el resultado pixelado, a su resolución nativa y ampliable en saltos enteros (×1…×8). Hoy es «Sprite».
- **Motor**: el sprite exportado dentro del motor real, con sus normales y luces (hoy `EngineLight`), ahora **sobre el decorado elegido**.
- **Encaje**: decorado y actor compuestos (dos pasadas), con **guías**: línea de suelo, ancla de los pies, cuadrícula de píxeles del decorado y del actor, y la silueta del original superpuesta
  (semitransparente) para ver la diferencia. Con un **control de diferencia** (original menos sprite) para ver qué se ha perdido al pixelar.
- **Comparar** (vista partida con deslizador): original | sprite, o sprite | motor, sobre el mismo punto.

Distribución propuesta: la mesa mantiene su sitio; la fila de paneles pasa de 2 fijos a **1, 2 o 3** según el selector. En móvil, un panel cada vez con pestañas (ya hay `@media` en `studio.module.css`).

## Interfaz: sección nueva «Escenario» (columna derecha, bajo «Vista»)

- **Escenario**: desplegable con los presets, «Subir fondo…» (imagen) y «Sin escenario».
- **Pixelado del escenario**: lienzo, aumento, paleta, trama y línea **propios** (los mismos controles que «Cuadrícula», «Paleta», «Trama» y «Línea», pero para el decorado) y casilla «misma rejilla que el actor».
- **Colocación del actor**: X, Z, altura, giro (yaw) y escala, con cajas numéricas **además** de deslizadores, flechas del teclado para mover de píxel en píxel (Mayús = 8 px) y «Pegar a píxel».
  Arrastrar el actor sobre el panel también debe valer.
- **Cámara del escenario** (separada de la del actor): ángulo, elevación y encuadre.
- **Luz del escenario**: reutilizar la sección «Luz», con un conmutador «la luz es la del escenario / la del actor».
- **Guardar y cargar escenario**, y que el kit exportado incluya `placement` (para que el motor sepa dónde iba el sprite en la prueba).

## Escenario 3D de prueba y escenarios cargados de archivo (añadido, 29-12-2026)

El owner pide además un **escenario 3D para probar el concepto** y poder **cargar el decorado de un archivo**, tanto una imagen como un modelo 3D. Se resuelve con un único tipo de decorado, `Backdrop`, con tres orígenes:

| Origen | Qué es | Cómo se carga |
|---|---|---|
| `preset` | escenarios incluidos (la lista de arriba); **el primero a hacer es un conjunto 3D de prueba** | desplegable |
| `picture` | una imagen (PNG, JPG, WebP, GIF…) que se usa de fondo | «Abrir fondo…», arrastrar o pegar; reutiliza `openPicture.ts` |
| `model` | un archivo 3D como decorado (GLB, GLTF, FBX, OBJ… los mismos formatos que el actor) | el mismo `loadModel.ts`/`unpack`, con ZIP y texturas al lado |

**Escenario 3D de prueba (el primero).** Un conjunto sencillo hecho con cajas, como `makeExplorer`: suelo de baldosas con marcas de cuadrícula, dos paredes, una escalera de tres peldaños, una columna (para
probar pasar por detrás), una mesa y una ventana con luz. Sin texturas externas, así no hay licencias y siempre carga. Con una **cámara de juego** ortográfica en 3/4 (la de `PROJECTION` en
`lab-content/scene-tuner/model.ts`) y otra **libre** para orbitar. Sirve para probar de una vez altura, desnivel, oclusión, sombra proyectada y luz.

**Un decorado cargado de archivo** necesita, además de lo del actor (centrar y escalar con `Box3`), que el usuario diga **cuál es el suelo**: casilla «el suelo está en y = …» con botón «detectar»
(el plano más bajo y ancho) y ajuste fino. Con eso se calcula dónde se pisa y las alturas para colocar al actor. Opciones de escala y orientación del decorado (giro y escala, también por separado de la cámara).

**Una imagen como fondo, con dos usos** (conmutador «Fondo»: *Tal cual* | *Pixelado*):
- **Tal cual**: la imagen se ve como llegará al motor, sin tocarla. Sirve para ver cómo queda **el sprite sobre la imagen final** (el caso real: un fondo que ya está hecho).
- **Pixelado**: se pasa por el pixelado propio del decorado (lienzo, paleta, trama, línea) y se **edita** hasta que guste; luego se puede **descargar** el fondo resultante (PNG) para usarlo en el motor.
  Para una imagen grande hay que subir el lienzo (la guía actual dice 320 px para un fondo completo).
- En los dos casos se marca la **línea de suelo** y la **escala** (cuánto mide un personaje de pie en ese fondo) con dos puntos arrastrables, para que el sprite quede a la medida correcta.

**Qué se guarda.** Un archivo JSON de escenario (`origen`, ajustes de pixelado, suelo, cámara, luz, colocación del actor) que se puede exportar y volver a cargar; la imagen o el modelo se
guardan al lado (ZIP). Lo cargado nunca sale del navegador, como el resto del taller.

**Cambios en las piezas de arriba.** `scenes.ts` define `Backdrop` (los tres orígenes); `compose.ts` recibe `groundLine` y `unit` (píxeles por metro) del decorado para poner al actor a escala; `studio.ts`
admite un segundo `Group` (decorado) en la misma `scene` para el modo «una pasada», y un `loadBackdrop` que reutiliza `loadModel` pero **sin** ajustar el modelo a `TALL`.

## Orden de trabajo sugerido

1. `placement.ts` y `compose.ts` con pruebas (sin tocar React): pegar un sprite en un fondo y calcular pies y ancla.
2. `scenes.ts` con dos presets (el fondo liso y la habitación) y vista «Encaje» de dos pasadas.
3. Sección «Escenario» y pixelado propio del decorado.
4. Vistas partidas y comparación con deslizador; guías y silueta del original.
5. Más presets (muelle de `stage-3d`, exterior, noche, escenas del juego) y modo «una pasada».
6. Exportar el `placement` en el kit y ampliar `npm run smoke:pixel-character`.

## Riesgos y dudas

- **Rendimiento**: el estudio ya renderiza cada capa a `samples`× por fotograma. Con un decorado 3D, hay que cachear su render (solo cambia si se toca la cámara, la luz o el decorado).
- **Dos rejillas distintas** pueden hacer que el actor «nade» al mover el decorado; por eso el redondeo a píxel en `placement.ts` es parte del diseño, no un extra.
- **Decorado pintado**: no tiene profundidad, así que la oclusión (pasar detrás de una columna) necesitaría una máscara; el motor ya tiene `lab/mask-editor` y planos para eso.
- **Licencias**: si un preset usa imágenes o modelos de terceros, anotarlas en `public/assets/lab/pixel-character/README.md`.

## Preguntas para el owner

1. ¿Empezamos por **dos pasadas** (lo que consume el motor) o prefieres ver primero la de **una sola pasada**?
2. ¿Los presets de arriba son los que quieres, o falta algún tipo (cueva, espacio, ciudad de noche…)?
3. ~~¿Fondos: solo imágenes, o también conjuntos 3D?~~ Respondido: las dos cosas, y los dos cargables desde archivo. Queda por decidir si el escenario 3D de prueba va **primero** (recomendado,
   porque no necesita archivos) o después de la vista «Encaje» con la imagen.
