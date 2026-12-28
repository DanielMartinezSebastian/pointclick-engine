# 6. Ambientar una escena

Empieza por una escena jugable y su fondo aprobado. Ajusta una señal cada vez:
escala → fuentes de luz → arte oscuro/emisivo → estados → profundidad → foco.
Los fragmentos siguientes son campos de `GameSceneConfig`, salvo indicación.
Las rutas `/art/...` son ilustrativas: prepara y sustituye los recursos antes
de usarlos. Fusiona los campos del mismo objeto, especialmente `camera`.

Referencia de datos: [escenas y hotspots](01-scenes-and-hotspots.md).
Las condiciones usan `cond` y los guiones `act`, de `@pointclick-engine/engine-core`.

## 1. Calibra a David junto a una puerta

Con los pies en el umbral debe medir algo menos que la puerta. Comprueba después
un punto cercano: una escala que encaja al fondo puede crecer demasiado delante.

```ts
depthScale: {
  far: { z: 8, height: 7.5 },
  near: { z: 30, height: 11 },
},
```

Son alturas y z de mundo, no píxeles. La altura interpola entre los dos puntos
y extrapola fuera, con límites del renderer. En la aventura, `depthScaleRows`
de `adventure-content/layout.ts` permite escribir fila de pies y altura en
píxeles. El [afinador](/lab/scene-tuner) muestra el fondo real, a David y la escala
sin editar la historia ni sus guardados.

## 2. Coloca luz donde el dibujo ya muestra una fuente

Baja el ambiente antes de añadir luces: una vela apenas destaca sobre un fondo
ya claro. Usa el afinador para alinear su posición de mundo con los píxeles.

```ts
lighting: {
  ambient: { color: "#1a2040", intensity: 0.25 },
  lights: [
    { id: "candle", kind: "point", position: [-3, 0.5, 6],
      color: "#ffb35c", intensity: 1, radius: 4, profile: "flame",
      profileParams: { strength: 0.35, speed: 1, jitter: 0.05 } },
    { id: "screen", kind: "area", position: [0, 1, 2], size: [3, 1.5],
      color: "#9fd8ff", intensity: 0.8, radius: 4, profile: "led" },
  ],
},
```

`steady` mantiene la luz; `bulb` introduce caídas breves; `flame`, vaivén cálido;
`led` es estable con PWM opcional. `profileParams.seed` fija una semilla y el
tiempo del runtime hace la variación determinista. `when: cond.flag("lamp.on")`
puede apagar una fuente. No hace falta un timer del juego para animarla.

Para un cono usa `spot`, `direction`, `angle` en radianes y `softness` en [0,1].
La luz del jugador va en la **configuración del runtime**, no en la escena:

```ts
playerLight: { id: "torch", kind: "spot", color: "#fff1d0",
  intensity: 1, radius: 7, angle: 0.9, when: cond.hasItem("flashlight") },
```

El renderer la orienta con el sprite. Compara tipos, perfiles y calidades en
[iluminación](/lab/lighting). Modelo: [ADR-0012](../decisions/0012-layered-lighting-and-camera-effects.md)
y [ADR-0015](../decisions/0015-ambient-lights-and-scene-planes.md).

## 3. Pinta la oscuridad y conserva lo que brilla

Añade estos campos al mismo objeto `lighting` del paso anterior:

```ts
dark: "/art/room-dark.png",
emissive: "/art/room-emissive.png",
```

Las imágenes deben compartir lienzo y encuadre con el fondo. `dark` es su versión
oscura pintada; sin ella se calcula con el ambiente. `emissive` identifica lo
que brilla por sí solo: pantalla, filamento o lava. Una máscara emisiva no
reemplaza una fuente que ilumine a David y su entorno: usa ambas cuando proceda.
Revisa bordes y alineación con las luces apagadas y encendidas. [ADR-0012](../decisions/0012-layered-lighting-and-camera-effects.md).

## 4. Expresa cambios de estado con overlays

Prepara la diferencia sobre el fondo aprobado, con transparencia. Se pinta
sobre el fondo y bajo los actores, en orden del array; no recibe clics ni colisión.

```ts
overlays: [
  { id: "door-fixed", image: "/art/door-fixed.png",
    when: cond.flag("door.fixed") },
  { id: "drip", image: "/art/drip-0.png", rect: [0.77, 0.38, 0.055, 0.22],
    animation: { frames: ["/art/drip-0.png", "/art/drip-1.png"], fps: 8 },
    when: cond.not(cond.flag("leak.fixed")) },
],
```

`rect` es [x,y,ancho,alto] normalizado desde arriba a la izquierda; sin él se
ocupa el fondo entero. Todos los frames comparten encuadre. Para un monitor
puedes usar `pulse: { min: 0.02, max: 0.1, periodMs: 2600 }` sobre una máscara
oscura. El estado lo gobiernan los flags existentes, no la animación.
Con movimiento reducido se usa `image` y la opacidad media; ocultar la pestaña
pausa el reloj. No hay clips de una sola ejecución ni eventos al terminar.
[ADR-0011](../decisions/0011-scene-overlays.md), [ADR-0013](../decisions/0013-ambient-overlay-animation.md).

## 5. Añade huecos y seguimiento con moderación

Necesitas el marco recortado y una vista limpia detrás, con márgenes que la
cámara pueda descubrir. Un recorte sin reparar el fondo deja duplicados.

```ts
planes: [
  { id: "hall", image: "/art/hall-clean.png", depth: -0.6,
    mask: [[0.45, 0.17], [0.57, 0.17], [0.57, 0.6], [0.45, 0.6]] },
  { id: "frame", image: "/art/frame-transparent.png", depth: 0, baseZ: 2.9 },
],
camera: { follow: { x: 1.6, y: 0.8, smoothing: 0.35 } },
```

`depth` debe ser > −1: negativo es detrás, cero el fondo y positivo delante.
Respecto al fondo, el plano se desplaza `−depth × cámara`. La máscara del plano
trasero es un hueco **fijo**; la del delantero, su silueta **móvil**. También
puedes usar directamente el alfa de una imagen. `baseZ` es z de suelo: tapa a
los actores cuyos pies están detrás de esa línea. No crea una pared física.
Si una interacción pertenece al plano, declara `plane: "hall"` en su hotspot,
transición o ítem para que la diana siga la imagen.

Un plano entero se desplaza a la vez, así que el suelo de un pasillo visto por
una puerta se despega del umbral al moverse la cámara. `depthMap` (20.15) lo
arregla: una imagen en grises del mismo encuadre que `image`, con negro = se
queda con el fondo y blanco = el `depth` del plano. Cada píxel se desplaza según
su gris; `dark`, `emissive` y las luces siguen el mismo desplazamiento, y la
máscara de un plano de detrás sigue fija. Pinta el suelo en degradado, negro en
el umbral y blanco al fondo, y la pared del fondo en blanco. Suaviza los bordes
entre zonas para que no se rasguen. El pasillo de la habitación lo genera
`assets-src/generated/hallway-depth.mjs` con la perspectiva de su caja, y
[planos jugables](/lab/planes) tiene el caso con la casilla «Mapa de profundidad
del pasillo».

El [editor de máscaras](/lab/mask-editor) dibuja polígonos y exporta profundidad
y fila base convertida con `floorZ`. Su intercambio actual no conserva `rect`,
`dark` ni `emissive` del plano: añádelos después de exportar, sin reimportarlos
por esa vía. Su vista SVG no simula condiciones, foco, capas vivas ni actores.
Comprueba oclusión, clics y bordes en [planos jugables](/lab/planes).
[ADR-0014](../decisions/0014-layer-depth-laboratory.md) recoge las precauciones
de arte; [ADR-0015](../decisions/0015-ambient-lights-and-scene-planes.md), el modelo integrado.
El [laboratorio de profundidad](/lab/depth) es una maqueta independiente, no otro
formato de escena que se pueda copiar directamente a la aventura.

Una vista trasera puede llevar `living`, con rutas en coordenadas de su imagen:

```ts
import type { Polyline } from "@pointclick-engine/engine-core";
const river: Polyline = {
  points: [[0.51, 0.43], [0.52, 0.61]], widths: [0.02, 0.065],
};
```

En el plano:

```ts
living: {
  flow: { speed: 1.2, path: river, pulse: 0.25 },
  glyphs: { path: river, speed: 0.05, spacing: 0.012, size: 0.03 },
  emit: { count: 3, color: "#ff9a3c", intensity: 1.4, radius: 15 },
},
```

El flujo mueve la textura por el cauce y los glifos lo recorren. `emit` necesita
`lighting` para iluminar la escena; sus luces consumen el mismo presupuesto de
calidad, después de la luz del jugador. Prueba la idea en [magma](/lab/magma)
y la integración real en el heap. Movimiento reducido o pestaña oculta detienen
también las luces vivas. [Referencia completa](01-scenes-and-hotspots.md#capas-vivas-living).

### Exterior por capas: grupos, atmósfera y luces de fuera

Lo que se ve por una ventana o una puerta al exterior va en planos de un grupo
([ADR-0016](../decisions/0016-layered-views-and-atmosphere.md)): `group: "exterior"`.
La escena le da una atmósfera y luces propias:

```ts
planes: [
  { id: "cielo", image: "/art/sky.jpg", nightImage: "/art/sky-night.jpg", group: "exterior", depth: -0.9, mask },
  { id: "montes", image: "/art/hills.png", group: "exterior", depth: -0.6, mask },
],
atmosphere: [
  { group: "exterior", when: cond.flag("night"), night: 1, fog: { color: "#2b3550", density: 0.5 } },
  { group: "exterior", fog: { color: "#c8d2e0", density: 0.4 }, tint: { color: "#ffcf9a", strength: 0.2 } },
],
lighting: { ambient, lights: [{ id: "farola", kind: "point", position, color: "#ffd38a", intensity: 1.2, radius: 5, groups: ["exterior"] }] },
```

- **Atmósfera**: por grupo vale la primera entrada cuyo `when` se cumple. Al cambiar de entrada, el renderer funde en torno a 1 s. En orden: tinte, exposición y saturación; la noche (mezcla con `nightImage`, o sin ella oscurece y enfría), que no toca lo emisivo; y la niebla.
- **Niebla**: lineal con la distancia `-depth`, de `near` (0) a `far` (1), donde llega a `density` (`fogAmount`). El fondo y lo de delante no tienen niebla. Con `depthMap`, cada píxel usa su propia profundidad.
- **Luces por grupo**: sin `groups`, una luz ilumina el interior (el fondo, los planos sin grupo y los sprites), como siempre. Con `groups`, solo esos grupos, y el interior si incluye `"background"`. Los sprites cuentan como interior: una farola de fuera no ilumina a David.
- `validateContent` revisa colores, rangos y `when` (`invalid-atmosphere`), avisa si un grupo no tiene planos (`unknown-atmosphere-group`) y exige `image` para `nightImage`.
- Pruébalo en [planos jugables](/lab/planes), en «Atmósfera del exterior»: niebla, noche y una farola solo de fuera.
- Ejemplo en la aventura: las ventanas de la habitación (20.16). Cada una es un hueco (`mask`) con el cielo, las montañas y el horizonte a tres profundidades; la del escritorio lleva encima el marco recortado con los cristales transparentes (`assets-src/generated/window-layers.mjs`). Hasta que el exterior tenga su emisiva, una emisiva blanca le deja el brillo pintado: no lo tiñe el ambiente de dentro. Ojo con los planos recortados del fondo que van por encima (el muro de la puerta): no deben tapar el hueco.

### Sombras de los planos (`castShadow`)

Una pieza con línea de suelo (`baseZ`) puede proyectar la sombra de las luces de la escena y de la
linterna ([ADR-0017](../decisions/0017-plane-shadows.md)):

```ts
{ id: "poste", image: "/art/post.png", rect, depth: 0, baseZ: floorZ(800), castShadow: { strength: 0.85, softness: 0.01 } },
```

- El rayo de cada punto hacia la luz cruza el plano vertical de la pieza en su `baseZ`; donde la pieza es opaca (el alfa de su imagen, o su recorte si es del propio fondo), la luz no pasa. Los huecos la dejan pasar.
- Reciben la sombra el suelo del fondo (y la pared del fondo, por encima de él), las capas de estado, los planos que no van delante y los sprites (David y los NPCs, con varias muestras del cuerpo: sombra parcial si asoma).
- `castShadow: true` usa los valores por defecto. `lights` la limita a esas luces (por `id`), `strength` (0..1) dice cuánto tapa y `softness` suaviza el borde (en UV de la pieza).
- `silhouette` (polígono en coordenadas del encuadre, como `mask`) sustituye al alfa de la imagen: para piezas cuya imagen trae más de lo que tapa. El marco de la puerta de la habitación es una U (jambas y dintel), aunque su imagen incluye la hoja y un trozo de pared.
- Hasta 4 piezas por escena (`too-many-shadow-casters` avisa de las demás). En calidad `low` no hay sombras. Con render por software la calidad automática es `low`: para verlas, `?lighting=medium`.
- La sombra no tiene en cuenta el parallax de la pieza: ponlas a `depth` 0, como las columnas.
- La pieza no recibe en su cara visible la luz de las fuentes de su `lights` que están detrás de su `baseZ`: mira a la cámara, así que esa luz la deja a contraluz (el marco de la puerta con la luz del pasillo). Las de delante la iluminan como siempre.
- Las piezas con sombra también tapan los halos de las luces de su `lights` que tienen detrás, píxel a píxel: el brillo de la lámpara del pasillo se corta en el dintel en vez de pintarse encima.
- Pruébalo en [planos jugables](/lab/planes), en «Sombra de un poste»: un poste con hueco y una luz que se mueve.

#### Una puerta: luz que entra por el hueco

La habitación (con la puerta arreglada) es el ejemplo. El muro es un plano recortado del fondo con una muesca
en la puerta, y el marco, otro plano. Los dos proyectan sombra **solo de las luces del pasillo**, que están
detrás. `hallway-spill` es una luz de apoyo al fondo del pasillo y sin halo: la puerta la recorta en un
trapecio de luz sobre el suelo.

- **La luz tiene que estar al fondo.** Pegada al hueco, la luz sale casi en todas direcciones y el marco no
  recorta nada. Separada unas unidades, el hueco actúa de diafragma.
- **Declara la pared en `shadowWalls`.** Sin ella, el motor pone la pared del fondo donde acaban los pies.
  Si los pies entran por la puerta, la pared queda detrás de las luces del pasillo y la alumbran a través
  del muro. Pon el pie de la pared unas filas por delante del muro para que quede delante del plano que la tapa.
- **No tapes con el muro las luces de delante.** La pared del fondo coincide con el muro, así que el muro
  la oscurecería a sí misma. Limítalo con `lights`.

#### Sombras sobre las paredes laterales (`shadowWalls`)

Por defecto cada píxel del fondo es suelo o la pared del fondo. En un túnel las sombras de los postes
caen sobre las **paredes laterales**; para que salgan, la escena las declara en `lighting`:

```ts
lighting: {
  ambient, lights,
  shadowWalls: [
    { id: "izquierda", mask: [[0, 0], [0.36, 0.16], [0.36, 0.44], [0, 1]], base: [[0, 1], [0.36, 0.44]] },
  ],
}
```

- `mask` (polígono) es la zona de la pared en la imagen y `base` (polilínea) su línea de pie, donde toca el
  suelo, todo normalizado (origen arriba a la izquierda). Las verticales de una pared pintada son verticales
  en la imagen: el pie de un píxel es el punto de `base` justo debajo; da `x` y `z` como el suelo, y la
  altura sale de cuánto sube el píxel sobre su pie (`frameToWallReceiver`). Por debajo del pie, suelo.
- El renderer hornea al cargar la escena un mapa con el punto del mundo de cada píxel (480×270, ~1 MB,
  ~10 ms) y el shader lo lee en vez de la fórmula del suelo. Sin `shadowWalls` no se hornea nada.
- `validateContent` avisa de una máscara sin área (`degenerate-shadow-wall`), de una línea de pie que no cae
  bajo la máscara (`shadow-wall-base-outside`) y rechaza una mal formada (`invalid-shadow-wall`).
- Pruébalo en [planos jugables](/lab/planes), en «Paredes laterales»: un túnel con dos paredes y un poste.

### Qué hace cada luz, dureza y sombras de personajes ([ADR-0020](../decisions/0020-sprite-shadows-and-light-masks.md))

Cada luz (también la linterna) admite, todo opcional:

- `hardness` (> 0, por defecto 1): dureza de la caída. Más de 1 concentra la luz cerca de la fuente y cae antes
  (más contraste en el fondo y en los personajes); menos de 1 llena más.
- `castShadows: false`: ninguna pieza con `castShadow` la tapa y no hace sombras de personajes. Para luces de
  relleno.
- `affects: { scenery, characters, items }`: a qué ilumina, como la máscara de luces de otros motores. Por
  ejemplo, `{ characters: false }` para una luz que solo pinta el decorado, o `{ scenery: false }` para un
  contraluz que solo recorta a los personajes.

Del lado de la pieza, `receivesLight: false` (planos, ítems y NPCs) hace que no le llegue ninguna luz, solo el
ambiente: para una pieza de primer plano que una luz de detrás no debe alumbrar (la librería del backlog y la
linterna de David). En el editor, «Añadir propiedad → receivesLight».

Las sombras de personajes se activan por escena con `lighting.spriteShadows` (`strength`, `length`,
`softness`, `contact`, `maxLights`): David y los NPCs proyectan su silueta en el suelo lejos de las luces que
más les aportan, con una sombra de contacto bajo los pies. Un NPC se quita con `castShadow: false`; un ítem se
añade con `castShadow: true`. La linterna del propio David no le hace sombra.

En el editor (`/editor`): «Iluminación» en la jerarquía (ambiente, capas y `spriteShadows`), cada luz con
«Añadir propiedad» (`hardness`, `castShadows`, `affects`), y arriba, para toda la aventura, «Linterna» y
«Superficie de David» (normales y contorno), que se guardan en `adventure-content/layout/game.json`. El botón
«Linterna» de la barra la enciende en la vista.

### Una linterna en la mano (`PlayerLight` con objeto)

La luz que lleva el jugador (`GameRuntimeConfig.playerLight`) puede salir de un objeto que lleve en la
mano. Todo es dato, sin código de la escena:

- **Objeto**: `ItemDefinition.use` (ramas, como un verbo) se ejecuta con `inventory:use` (soltar el
  ítem sobre su propio hueco del inventario, o una tecla). La linterna alterna el flag `flashlight.on`,
  que se guarda con la partida. Encendida = tener el ítem Y el flag (el `when` de la luz).
- **En la mano**: `HeldItemConfig` (renderer): una imagen por dirección con su punta, el anclaje de la
  mano por fotograma del personaje (`flashlight-anchors.json`; `adventure-content/prepare-flashlight-anchors.mjs`
  genera los de hablar y enfadarse) y los dedos por encima. De frente el objeto usa la vista sur.
- **Luz**: `from: "held-tip"` la saca de la punta; `fill` añade un rebote cálido junto a la mano (cuenta
  en el límite de luces); `pitch` inclina el haz al suelo solo de frente a la cámara; `foreshorten`
  (~1 / sen de la inclinación de la cámara) hace que el giro describa un arco y que hacia arriba el cono
  apunte arriba; `flare` pinta un destello de lente al apuntar a la cámara. De lado se ve un haz suave y
  un brillo en la lente. La luz no ilumina la espalda ni el brazo del propio jugador cuando apunta al fondo.
- **Postes y sombras**: los postes son planos propios con `castShadow` (`softness: 0` en software) y la
  linterna proyecta su sombra como cualquier luz; pon el `id` de la luz del jugador en `lights`.

### La mina por capas (20.20)

`assets-src/generated/mine-layers.mjs` (las piezas) y `adventure-content/layout/adv-mine.json` (su colocación, 21.03): fondo sin postes (claro y oscuro,
con su emisiva), una pieza de poste por marco (recortada del magenta, con la nota TODO repuesta y las
cajas recortadas de su pie), el tramo lejano como plano trasero con mapa de profundidad y niebla
violeta (grupo `mine-far`, con las luces que le llegan) y las placas de suelo con su versión oscura.

## 6. Termina con efectos suaves y foco por capas

Fusiona `effects` con el `follow` anterior, sin sustituir el objeto `camera`:

```ts
camera: {
  follow: { x: 1.6, y: 0.8 },
  effects: { vignette: 0.2, grain: 0.05, chromaticAberration: 0.02,
    focus: { mode: "layers", background: 3, foreground: 1, sprites: 0 } },
},
```

Los tres efectos van de 0 a 1. Los radios de foco son px a 1080p: deja nítido lo
que se debe leer o tocar. Cada plano suma su foco automático y su corrección
`focus`; `layer: "foreground"` de un overlay solo selecciona su grupo de foco,
no lo coloca delante del jugador. En un guion, `act.focus({ background: 6,
sprites: 0, ms: 400 })` interpola y espera; al cambiar de escena se recupera su
configuración. [Acciones](02-conditions-and-actions.md), [ADR-0012](../decisions/0012-layered-lighting-and-camera-effects.md).

## 7. Clima: bruma, lluvia, nieve, haces y relámpagos

`weather` es una lista; vale la primera entrada cuyo `when` se cumple, y al cambiar se funde en ~1,5 s.
Todo es opcional y se combina:

```ts
weather: [
  { when: { flag: "storm" },
    mist: { color: "#9aa6b4", density: 0.35, height: 0.5 },     // manto a ras de suelo
    precipitation: { kind: "rain", intensity: 0.8 },
    lightning: { strength: 0.7, intervalSec: 8 },
    wind: 0.4, gloom: { color: "#1b2230", strength: 0.25 } },
  { mist: { color: "#d8dde3", density: 0.18 },                   // el resto del tiempo, bruma suave
    shafts: { color: "#ffe9b0", strength: 0.3, angle: 22 } },
],
```

| Campo | Qué hace |
|-------|----------|
| `mist` | Bancos de bruma que derivan. `scale` > 1 los agranda; `height` (0–1) limita hasta dónde suben (0.3 = a ras de suelo). |
| `precipitation` | `rain` (trazos), `snow` (copos que se mecen) o `ash` (motas grises lentas). `intensity` 0–1, `speed` multiplica la caída, `color` sustituye el del tipo. |
| `shafts` | Haces diagonales que nacen arriba; `angle` de -60 a 60 grados. |
| `lightning` | Destellos de pantalla completa deterministas: uno por tramo de `intervalSec` (9 por defecto), con dos réplicas. |
| `wind` | -1 a 1: inclina la lluvia y empuja bruma y copos. |
| `gloom` | Velo plomizo bajo todo lo demás; con `strength` pequeño (0.1–0.3) basta. |

Es un efecto de pantalla: complementa la niebla por grupo (`atmosphere`, distancia) y las luces, no las
sustituye. En `low` baja el detalle (menos octavas y capas). `validateContent` revisa rangos y colores
(`invalid-weather`). Sin `weather` no se monta nada. [ADR-0023](../decisions/0023-screen-weather.md).

La bruma y la lluvia no reciben la luz de la escena: se pintan con su color. De noche usa colores oscuros y
densidades bajas (la bruma del bosque: `#8fa0bd` a 0.28 con `height` 0.35); una bruma clara y densa lava la
imagen como si fuera de día.

## Límites y comprobación final

- El foco es artístico por capas; no es profundidad de campo por píxel. Mapas
  de profundidad/normales, sombras dinámicas, lens flare y neones del
  ADR son posibilidades futuras, no campos que añadir al ejemplo actual.
- Empieza con tres a cinco planos y seguimiento pequeño. Un fondo pintado no
  ofrece vistas laterales 3D; oclusión por baseZ no sustituye colisiones.
- Revisa las calidades: `low` elimina grano/aberración y reduce el desenfoque;
  el número de luces está limitado. Sin calidad del host, el renderer elige
  automáticamente; verifica también niveles explícitos en los laboratorios.
- Comprueba estados, movimiento reducido, extremos de cámara, clics a través
  de huecos y lectura táctil. Usa `validateContent` y el recorrido de tu aventura
  ([guardado y tests](05-saving-and-testing.md)). Mide en el hardware objetivo;
  la [tabla de fps](../perf/README.md) de SwiftShader no representa una GPU móvil.

## Voces de los personajes

```tsx
const settings = createAudioSettingsStore();
// Un archivo por frase, con el nombre de su clave: /voces/guard.hello.mp3. `known` evita pedir las que no existen.
const voice = createSpeechVoice(settings, voiceFiles("/voces", { known: new Set(["guard.hello"]) }));
<GameViewport voice={voice} … />
```

- La frase dura lo que su grabación. Si no la tiene, no llega a sonar o la voz está sin volumen, dura lo que pide su texto. Un clic corta las
  dos, y la pausa las detiene.
- Otro nombre para la grabación: `act.say("hello", "guard", { voice: "G01" })`, `voice` en un nodo de diálogo, o `voices` en una regla con varias
  frases, en su mismo orden. `ms` fija lo que dura sin voz.
- Miles de frases: `packVoices` y `createVoiceBank` las juntan en bloques; `createSpeechVoice(settings, (id) => bank.line(numero(id)))`.
- Un bocadillo propio (`speechBubble`) que enseñe la frase entera usa `useSpokenLine(props, { duration })` y solo tiene que dibujar.
