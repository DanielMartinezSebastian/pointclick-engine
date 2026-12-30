# Control del color general y el robot de The Last Light (29-12-2026)

Dos consultas del owner. Solo investigación: no se ha cambiado código ni arte del repositorio.

## 1. ¿Tiene el core un controlador del color general del juego?

**A medias.** Hay piezas sueltas, pero ningún controlador único de «aspecto del juego».

| Qué existe | Dónde | Alcance | Qué controla |
|---|---|---|---|
| `SceneAtmosphere` | `engine-core/src/game/types/weather.ts`; se aplica en `lighting/lightingMaterial.ts` y `scene/ScenePlanes.tsx` | por **escena** y por **grupo de planos**, con `when` | niebla, `tint`, `exposure`, `saturation`, `night` |
| `SceneCameraEffects` | `lighting/cameraEffects.ts` | por escena | viñeta, grano, aberración cromática (en `low` se quitan grano y aberración) |
| Pantalla antigua (`ScreenEffect`) | `engine-ui/src/screens.ts` + `app/components/screen-effect` | filtro CSS sobre todo el juego, elegido por el jugador | `contrast`, `brightness` (`light`), `saturate` (`colour`), desenfoque, líneas, etc., pero **solo con los siete presets** (`off`, monitor, tv, vhs, film, lcd…), sin deslizadores propios |
| Mapa de tonos | `engine-core/.../toneMap.ts` (`SceneToneMap`, `toneAt`) | por escena | el tono según el punto de la sala |
| Tone mapping de R3F | por defecto ACES, que sube contraste y saturación | global y **oculto** | `BassRef.tsx:43` lo desactiva para que cada píxel salga con su color de la paleta |

**Lo que falta:**
- **Contraste, tono (hue), gamma y balance de color** no existen en la atmósfera (solo `exposure`, `saturation` y `tint`).
- **Nada global**: no hay un ajuste de todo el juego que no sea una pantalla antigua. Los de `SceneAtmosphere` son por escena y por grupo de planos, y se escribe uno por cada escena.
- **Los sprites no lo reciben claramente**: la atmósfera va en los materiales de planos (`ScenePlanes`); no he comprobado si el personaje la recibe. Hay que verlo antes de prometerlo.
- **El jugador no tiene control propio** de brillo y contraste (los ajustes de `createGameSettings` son de audio, texto y accesibilidad, no de imagen).
- El tone mapping de R3F cambia el color sin avisar: conviene decidirlo en un solo sitio y documentarlo.

**Propuesta (para decidir):** un `GameLook` en el core, con `exposure`, `contrast`, `saturation`, `hue`, `gamma`, `tint`, `vignette` y un `lut` opcional; con valor por defecto de **juego** y sobrescribible por escena (la atmósfera actual quedaría como la parte por grupo de planos). El renderer lo aplica en **una sola pasada final** sobre el lienzo (así afecta por igual a planos, sprites y UI del juego si se quiere), y el jugador puede tener `brightness`/`contrast` en sus ajustes. Pasar la paleta pixelada por un filtro final obliga a pensar si se quiere conservar la paleta exacta: añadir un interruptor «respetar la paleta» (sin grading) para los juegos de píxel contado, como BASS.

## 2. El robot de The Last Light

Cómo se hizo: `scripts/last-light-art.mjs`, bloque `robot`. Abre `/lab/pixel-character` con el modelo de prueba RobotExpressive (CC0), 4 direcciones, lienzo 96, `span` 5.2, `targetY` 1.9, elevación 12°, **contorno «none»**, **líneas interiores 20 %**, y la paleta del juego (colores de las tres salas, máximo 64) con `gameStyle()`. Exporta el kit, recorta con las mismas medidas todos los clips y deja `robot/<clip>-<dirección>-<n>.png` con su normal (432 archivos). El sprite mide 68×66.

**De dónde sale el negro:** no es un contorno (está en «none»). Son los materiales oscuros del modelo (visor, articulaciones, manos) que la paleta del juego lleva a sus colores más oscuros, más las líneas interiores al 20 %.

Pruebas hechas (fuera del repositorio, en el scratchpad de la sesión), todas con contorno «none»:

| Prueba | Resultado |
|---|---|
| A actual (aprox.) | negro en visor, uniones y manos |
| B toon 4 bandas, sin líneas | casi igual, el visor sigue negro |
| C toon 3 bandas, luz alta | **menos negro**, aún se lee volumen |
| D sin luz (plano) | **el más plano y sin borde negro**; el visor queda gris azulado |
| E arcilla | gris, pierde el color del robot |
| F pastel, G sweetie | muy distinto del juego; sweetie tiene demasiado contraste |
| H pico8 a 48 px | demasiado pequeño y con ruido |
| I VGA 32 colores | parecido al actual |
| J trama a la luz | ruido; no ayuda |

**Recomendación:** si se quiere menos «3D realista», **D (plano)** o **C (toon 3, luz alta)**, con las líneas interiores a 0 y la paleta del juego; para que desaparezca el negro del todo, cambiar el color del material del visor/uniones en el modelo (o subir el «Brillo» de la paleta). Los otros modelos del laboratorio (zorro, pato, rata, caballo, busto, calavera) en plano o en toon 3: el **pato** y el **zorro** son los que mejor leen en pixel art plano; el busto, el caballo y la calavera son estatuas y no encajan como personaje.
Nota: «Este fotograma» exporta una sola vista; para sustituir el robot habría que rehacer los 432 fotogramas con `last-light-art.mjs robot` tras fijar el estilo.

## 3. Idea para el título: la cabeza del robot asomando del mar (maqueta, 29-12-2026)

Petición del owner: el robot protagonista en un plano dinámico, mostrando su cabeza, con el mar, las rocas y la lluvia de fondo y el menú a un lado. Decisión mía («lo que veas»):
- **Cabeza asomando del agua**: ola dibujada por delante del cuello, así no hace falta cuerpo y el robot parece recién despertado o a la deriva.
- **Estilo**: toon de 3 bandas a tres cuartos (28°), sin contorno ni líneas interiores, paleta del juego, lienzo 160 y ampliado ×4 a píxeles enteros; la versión plana de frente también lee bien y es más «de dibujo».
- **Plano dinámico**: la cabeza se balancea con el oleaje (subida y bajada de 2 a 4 px en saltos enteros), parpadeo de los ojos cada pocos segundos, y el mar y las rocas se mueven en paralaje.
- **Lluvia**: la del motor (`weather` con `layers`), por delante y por detrás de la cabeza.
- **Menú**: a la derecha, en un panel oscuro semitransparente (el actual `TitleMenu`).

Maquetas hechas con renders del laboratorio, fuera del repositorio, en la carpeta temporal de la sesión: `title2-toon-three-quarter.png`, `title2-flat-front.png` y `title2-flat-three-quarter.png`. Es solo una composición de prueba: las rocas quedan bajas y poco visibles, y
el mar es un degradado plano. En el juego irían las de `public/assets/demos/last-light` (`rocks`, `sea.png`, `waves.png`).
Ojo: `TitleMenu.tsx`, `RobotTitle.tsx` y `presentation.ts` los está editando ahora otro agente (`investigacion`); no se han tocado.
