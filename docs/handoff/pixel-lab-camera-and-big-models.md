# Taller de sprites: cámara libre y modelos grandes (30-12-2026)

Petición del owner: el laboratorio `/lab/pixel-character` es ya base para crear y homogeneizar los assets del motor, pero solo renderiza sprites de una proporción, no deja hacer zoom ni reposicionar el 3D en el previsualizador, y no sirve para construir varias escenas desde un 3D grande. Quiere que sea más útil: renderizar **por secciones**, **navegar por modelos 3D** y renderizar en el punto que más guste, no solo modelos pequeños. Hecho entero el 31-12-2026.

## Avance

- **Pasos 1 a 6 hechos**, en `packages/engine-studio/src/pixel` (`camera.ts`, `views.ts`, `studio.ts`) y `app/lab/pixel-character` (`OrbitViewer.tsx`, `BigModel.tsx`). Lo que hacía el taller sigue igual: los campos nuevos valen 0.
- **Secciones**: dos seguidas son idénticas, píxel a píxel, a una imagen del doble de ancho (lo comprueba `npm run smoke:pixel-camera`). Se dibujan con 4 píxeles de margen que se recortan, y la trama sigue de una a otra. Con sombras propias cambia cerca del 1 % de los píxeles, repartidos y no en la junta: el mapa de sombras sigue a lo que se ve.
- **No encaja entre piezas** la trama «Floyd», que arrastra el error de un píxel al siguiente; el taller avisa.
- **Añadido después**: tumbar el modelo a cualquier ángulo, y acercar y mover con dos dedos.
- **Quedó fuera**: un gizmo para mover el modelo, y las luces y cámaras propias de los archivos.
- El estudio dentro del juego (`?studio`) no enseña aún nada de esto; el motor de dibujo ya lo tiene.

## Qué hay hoy (lo que limita)

Todo pasa por `studio.ts` (`PixelStudio`), una cámara ortográfica y un único `pivot`:

| Límite | Dónde | Efecto |
|---|---|---|
| **El modelo se normaliza al abrirlo**: escala a 2,6 de alto (o a `hypot(x,z)·.85` si es ancho), se centra en su caja y se apoya en y=0 | `load()` | Una calle o un edificio se encogen a 2,6 unidades. El tamaño real y el origen se pierden y el usuario no puede cambiarlos. |
| **La cámara solo tiene `angle`, `elevation`, `span` y `targetY`**, siempre mirando a `(0, targetY, 0)` | `pose()` | **No hay desplazamiento (pan) en X/Z**: no se puede llevar el encuadre a otra parte del modelo. |
| **`span` entre 1,8 y 8** (`view.ts`), `targetY` entre −1 y 4 | `VIEW_LIMITS`, `PixelCharacterLab.tsx:346` | El zoom no llega a un detalle de un modelo grande: con la calle a 2,6 unidades, 1,8 sigue siendo casi toda la calle. |
| **Planos de corte fijos**: cámara a 20 de distancia con `near 14`, `far 26` | `studio.ts:50` | Solo se ve una losa de ~12 unidades alrededor del objetivo. No hay control para cortar un tejado o una pared. |
| **Proporción**: `ratio` solo la fija la escena (`useStage`); en un sprite suelto es 1 | `studio.ts` `ratio` | Lienzo siempre cuadrado (`size × size`). No hay ancho × alto libres ni formatos (16:9, retrato, tira). |
| **Sombras con alcance fijo** (`reach` 3,4, o más en la escena) | constructor | Al acercarse a una zona de un modelo grande, la sombra solo cubre el centro. |
| **Visor de arrastre** (`OrbitViewer`): arrastrar gira el modelo y cambia la elevación; la rueda cambia `span`; flechas y `+`/`-` | `OrbitViewer.tsx` | Sin pan, sin zoom hacia el cursor, sin «enfocar aquí», sin caminar. |
| **Sin árbol del modelo**: no se puede ocultar, aislar ni ver las mallas | — | No se pueden quitar techos, cielos ni piezas que estorban en un modelo grande. |
| **Un solo encuadre por render**: `fit` calcula el encuadre mínimo del modelo entero | `fit()` | No hay vistas guardadas, ni varias vistas del mismo modelo con la misma paleta, ni render por secciones. |

Lo que ya existe y sirve de base: «Escenario» (`useStage.ts`, `compose.ts`) ya sabe dibujar un modelo grande de fondo, y `space()` convierte el encuadre en una proyección para ordenar capas. El plan anterior (`pixel-lab-scene-plan.md`) cubre componer un personaje dentro de un escenario; **esto es otra cosa**: la cámara del propio modelo.

## Propuesta

### 1. Cámara libre (base de todo lo demás)
- Añadir a los ajustes `targetX` y `targetZ` (pan) y relajar `span` hasta ~0,05 (zoom a detalle) y `targetY` sin tope razonable. `pose()` pasa a mirar a `(targetX, targetY, targetZ)`.
- **Planos near/far según el modelo**: calcular distancia y `near/far` desde la caja del modelo y el `span`, con un deslizador de «Corte» (por delante y por detrás, para quitar un techo o una pared).
- Visor: **arrastre = orbitar la cámara** (hoy gira el modelo), **Mayús+arrastre o botón central = pan**, rueda = zoom **hacia el cursor**, doble clic = «centrar aquí» (rayo al modelo y ese punto pasa a ser el objetivo), y teclas `WASD` para moverse.
- Comportamiento actual por defecto: los sprites de personajes no cambian; los valores nuevos empiezan en 0 y `fit()` los respeta.

### 2. Modelo con su propio tamaño y origen
- Opción «Tamaño del modelo»: **Ajustar (hoy)**, **Real** (la escala del archivo, con unidades) y **Valor propio**. Para un modelo grande, el zoom se calcula contra el tamaño real, no contra 2,6.
- Mover, girar y escalar el modelo dentro del taller (campos numéricos o gizmo) y **elegir el origen** (suelo, centro, o un punto picado).
- Mostrar la medida del modelo (caja, triángulos) y avisar si es enorme.

### 3. Formato libre del lienzo
- `ancho × alto` independientes, con atajos (cuadrado, 16:9, 4:3, retrato, tira). `ratio` deja de depender de «Escenario».
- Un marco visible sobre el visor que muestra exactamente lo que se va a renderizar, con las medidas en píxeles finales.

### 4. Navegar y renderizar por secciones
- **Vistas guardadas** (marcadores de cámara con nombre): añadir la actual, renombrar, volver, borrar.
- **Cuadrícula de secciones**: elegir un área del modelo (o «todo») y un tamaño de pieza (p. ej. 320×180); el taller renderiza **N × M piezas contiguas** con la misma paleta, escala y luz (la cámara se mueve exactamente un ancho/alto de pieza en píxeles, sin costuras) y las baja como `pieza-x-y.png` más un `sections.json` con su posición. Sirve para fondos largos, calles y mapas.
- **Render de todas las vistas guardadas** de una vez, con la paleta y los ajustes del taller, para homogeneizar un conjunto de escenarios.
- Recorte arrastrable sobre la vista del modelo (ya existe «Modelo | Sprite»).

### 5. Modelos grandes
- **Árbol de mallas/objetos**: lista con ojo para ocultar, «solo este» y buscador.
- **Sombras y luz con alcance dinámico**: `reach` y el mapa de sombra siguen al encuadre, no al modelo entero.
- **Rendimiento**: triángulos y texturas a la vista y, en modelos de millones de triángulos, un modo «calidad de navegación» (sin sombras ni capas extra mientras se mueve la cámara, y render fino al soltar).

## Orden sugerido

1. **Cámara libre**: pan + zoom ampliado + near/far + visor (1). Es pequeño, no cambia los resultados actuales y desbloquea todo.
2. **Formato libre** (3), también pequeño: `ancho × alto` y marco visible.
3. **Tamaño real y origen del modelo** (2).
4. **Vistas guardadas y render de todas** (4, primera mitad).
5. **Secciones contiguas** (4, segunda): se apoya en 1–3.
6. **Árbol de mallas y sombras con alcance** (5).

Cada paso con pruebas (`vitest`; la lógica de cámara pura en archivos nuevos `camera.ts` y `sections.ts`, ya que el taller separa lo puro de lo de Three.js) y con `smoke:pixel-character`.

## Riesgos y dudas

- **Compatibilidad**: los kits guardados y los `scene.lab.json` guardan `span`, `size` y `targetY`; los campos nuevos deben valer 0 por defecto y no cambiar nada si no se tocan.
- **Costuras entre secciones**: exigen el mismo `span/size` en todas las piezas (píxel de mundo constante) y no usar `fit()` por pieza. Un contorno que cruza dos piezas puede quedar cortado: renderizar un margen de 1–2 píxeles y recortarlo.
- **Paleta homogénea**: debe fijarse **antes** (la del modelo entero o una dada), no por pieza; si no, cada pieza saldría con colores distintos.
- **Memoria**: secciones con `samples` altos y lienzo grande pueden superar la memoria de WebGL; renderizar por piezas y liberar entre una y otra.
- **Modelos con luces o cámaras propias** (FBX, glTF con luces): hoy se ignoran; decidir si el taller las muestra.
- **Decidido por el owner (30-12-2026)**: las secciones **no** necesitan repetir el mismo encuadre con otro estilo por ahora; basta con una por modelo. Se puede revisar más adelante.

## Para quien lo coja

Archivos: `studio.ts` (`pose`, `load`, `fit`, `whole`), `view.ts` (`VIEW_LIMITS`), `OrbitViewer.tsx`, `settings.ts` (campos de cámara), `PixelCharacterLab.tsx:346` (controles), `useStage.ts` (donde ya se fija `ratio`), `kit.ts` y `sceneKit.ts` (salida). El README del taller lista los archivos y las pruebas.
