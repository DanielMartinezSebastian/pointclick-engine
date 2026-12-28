# 1. Escenas, transiciones, hotspots y verbos

Una escena es un objeto `GameSceneConfig` (`packages/engine-core/src/game/runtime/types.ts`). Esta guía cubre lo que añade la 0.6.0: `hotspots`, `npcs` (ver [03](03-dialogues-and-npcs.md)), `initialItems` y `onEnter` (ver [02](02-conditions-and-actions.md) y [04](04-items-and-combining.md)) y las condiciones de las transiciones.

## Coordenadas: escribe en píxeles del fondo

Las posiciones se miden sobre el dibujo (1920×1080), con cualquier programa de imagen. `sceneAuthoring()` las pasa al mundo del motor:

```ts
const at = sceneAuthoring();
const HALL: GameSceneConfig = {
  id: "hall", label: "Hall", background: "/hall.webp",
  playerSpawn: at.standAt(900, 900),                                               // donde van los pies
  ground: at.groundWalk([[60, 780], [1860, 780], [1860, 1040], [60, 1040]]),       // el suelo; un segundo argumento, sus agujeros
  depthScale: at.depthScaleRows({ by: 780, px: 360 }, { by: 1040, px: 470 }),      // lo que mide el personaje al fondo y delante
  hotspots: [{ id: "door", label: "door", ...at.boxOver(1320, 300, 1600, 780, 785), approach: at.standAt(1460, 830) }],
  walls: [], interactions: [],
};
```

| Para | Función |
|---|---|
| Jugador, NPC, `approach`, `walkTo` | `standAt(x, y)`; subido a algo, `standOn(x, y, fila)` |
| Un hotspot | `boxOver(izquierda, arriba, derecha, abajo, fila)`, con la fila del suelo que tiene debajo |
| Una salida, un obstáculo | `floorZone(…)`, `floorBlock(…)` |
| Un ítem en el suelo, una luz | `itemAt(x, y)`, `lightAt(x, y, fila)` y `areaSize(ancho, alto)` |
| Suelo, máscaras y siluetas | `groundWalk`, `walkArea`, `bgPolygon` |

- Las posiciones guardadas son de mundo: los tipos dicen `GameVec3` y los ejemplos sin fondo (la mini-aventura de las pruebas) lo usan a pelo.
  Escribe números de mundo solo en una escena con volumen y cámara propia ([15](15-floor-areas-and-volume.md)).
- **Contenido antiguo en mundo**: `sceneSpace().toPixels(posición, "body" | "item" | "point")` da su píxel, y `toWorld` vuelve
  ([ADR-0019](../decisions/0019-pixel-author-space.md)). `floor` es la fila del suelo y solo sale si el punto no está apoyado ahí.
- Con otra cámara o altura del suelo, `sceneAuthoring({ camera, groundY })`. La cámara es una sola (`sceneProjection`): no copies sus números.

## Hotspots

Un hotspot es una caja clicable con reglas por **verbo**. Tipos reales (`packages/engine-core/src/game/types/index.ts`):

```ts
export type Verb = "look" | "use" | "talk" | (string & {}); // los de fábrica o los del juego

export interface GameSceneHotspot {
  id: string;
  /** Clave de i18n. */
  label: string;
  position: GameVec3;
  halfSize: GameVec3;
  rotationY?: number;
  visibleWhen?: Condition;
  hasCollision?: boolean;
  /** Punto al que camina el jugador antes de actuar. Sin el, actua desde donde esta. */
  approach?: GameVec3;
  verbs?: Partial<Record<Verb, Branch[]>>;
  /** El verbo de un clic, si tiene algo que hacer. */
  defaultVerb?: Verb;
  /** Verbos con un ítem: `{ give: { banana: [...], "*": [...] } }`. */
  withItem?: Partial<Record<Verb, Record<string, Branch[]>>>;
  /** Ramas por itemId al usar un item del inventario sobre el hotspot. */
  useItem?: Record<string, Branch[]>;
  /** Ramas para un item sin regla propia en `useItem`. */
  useItemDefault?: Branch[];
}
```

- Cada verbo (y cada `useItem[itemId]`) es una lista de **ramas** `{ when?, do }`: gana la primera cuyo `when` se cumple (sin `when` se cumple siempre). Ver [02](02-conditions-and-actions.md).
- Un verbo sin rama aplicable no aparece en el menú. Orden de preferencia: el `defaultVerb` del hotspot y luego el de la lista del juego (de fábrica, `talk`, `use`, `look`; `getDefaultVerb`, `packages/engine-core/src/game/narrative/hotspots.ts`).
- Si solo hay un verbo aplicable, el click lo ejecuta; si hay varios, el renderer muestra `VerbMenu`.
- `approach`: el jugador camina ahí antes del guion (se antepone un `walkTo`).
- `walkInto`: puertas y salidas que también se usan andando. Al llegar al umbral con teclado o joystick y empujar hacia
  la puerta corre el mismo verbo que un clic (`use`). `walkInto: true` toma como umbral `approach` y el pie del propio hotspot; con un objeto se
  ajustan `verb`, `at` (umbral), `reach` (alcance en x y en z) y `facing` (hacia dónde hay que andar). Corre una vez por
  empujón: una puerta cerrada no repite su frase y, al llegar a una sala con la tecla pulsada, no se vuelve atrás.
  Para salidas sin guion siguen valiendo las transiciones `collision`; no pongas las dos en la misma puerta.
- `visibleWhen`: oculta el hotspot mientras no se cumpla.
- Soltar un ítem del inventario sobre el hotspot equivale al verbo `useItem` (`hotspot:interact` con `verb: "useItem"`).

Si no hay regla aplicable, el comando emite `hotspot:noAction` (`reason`: `"not-found" | "hidden" | "missing-item" | "no-rule" | "fallback"`) y el renderer dice la frase `engine.hotspot.noAction`, salvo con `fallback`: ahí ya ha respondido el verbo.

### Los verbos del juego

```ts
createGameRuntime({
  // Por preferencia: el primero que tenga algo que hacer es el de un clic, y es el orden del menú.
  verbs: [
    { id: "talk" }, { id: "use" }, { id: "look" },
    { id: "open", label: "verb.open", fallback: [otherwise(act.say("cant-open"))] },
    { id: "give", label: "verb.give", fallback: [otherwise(act.say("not-interested"))] },
  ],
  scenes: [/* hotspots: [{ …, verbs: { open: [...] }, withItem: { give: { banana: [...], "*": [...] } } }] */],
});
```

- Declararlos sustituye a los de fábrica: repite los que quieras conservar. `validateContent` avisa de un verbo que no está en la lista.
- «Dar X a Y» y «usar X con Y» son la misma orden con un ítem: `hotspot:interact` con `verb` e `itemId`. `useItem` es `withItem.use`.
- Sobre lo que se lleva encima, `inventory:interact` con las `verbs` del ítem (mirarlo, abrirlo).
- **Panel de verbos**: `getVerbState().select("give", "banana")` deja la orden a medio decir y el siguiente clic en un hotspot la termina.
  `useVerbStore` dice qué pintar («Dar plátano a…»).

## Ejemplo: el cofre y el mapa de "El faro"

Copiado de `packages/engine-core/src/__tests__/fixtures/miniAdventure.ts` (escena `beach`):

```ts
import { act, branch, cond, otherwise, type GameSceneConfig } from "@pointclick-engine/engine-core";

const zone = [0.5, 1, 0.5] as [number, number, number];

const hotspots: GameSceneConfig["hotspots"] = [
  {
    id: "chest",
    label: "chest.label",
    position: [-3, 0, 2],
    halfSize: zone,
    approach: [-2, 0, 2],
    verbs: {
      look: [otherwise(act.say("chest.look"))],
      use: [
        branch(cond.flag("chest.open"), act.say("chest.empty")),
        otherwise(act.say("chest.locked")),
      ],
    },
    useItem: {
      "rusty-key": [
        branch(cond.flag("chest.open"), act.say("chest.alreadyOpen")),
        otherwise(
          act.say("chest.unlock"),
          act.removeItem("rusty-key"),
          act.setFlag("chest.open"),
          act.giveItem("lens"),
        ),
      ],
    },
    useItemDefault: [otherwise(act.say("chest.nothing"))],
  },
  {
    id: "map",
    label: "map.label",
    position: [0, 0, -3],
    halfSize: zone,
    verbs: { look: [otherwise(act.say("map.look"), act.setFlag("map.seen"))] },
  },
];
```

Lee: mirar el cofre siempre da la misma frase; usarlo dice "cerrado" hasta que `chest.open`; la llave lo abre una vez; cualquier otro ítem cae en `useItemDefault`.

## Transiciones con condición

Todas las transiciones (`collision`, `item-drop`...) aceptan dos campos nuevos (`BaseSceneTransition`, mismo archivo de tipos):

```ts
  /**
   * Condicion para que la transicion ocurra (todos los tipos). Sin ella, siempre ocurre.
   * Si no se cumple no hay cambio de escena y, si existe, corre `blocked`.
   */
  when?: Condition;
  /** Guion que corre al intentar la transicion sin cumplir `when`. */
  blocked?: Script;
```

Del fixture (escena `cove`):

```ts
transitions: [
  {
    id: "to-lighthouse",
    kind: "collision",
    targetSceneId: "lighthouse",
    position: [0, 0, 7],
    halfSize: [2, 1, 0.5],
    when: cond.flag("keeper.lit"),
    blocked: [act.say("lighthouse.locked")],
  },
],
```

El renderer aplica `when`/`blocked` con `evaluateTransitionGate` antes de cambiar de escena. El callback `canLeaveScene` de 0.5.0 sigue existiendo como vía avanzada y se evalúa **después**: solo si `when` deja pasar puede además vetar.

## Elementos de escena declarativos

| Campo | Qué es | Guía |
|-------|--------|------|
| `hotspots` | cajas con verbos | esta |
| `npcs` | personajes con los que hablar | [03](03-dialogues-and-npcs.md) |
| `initialItems` | ítems sembrados una vez por escena, con `when` opcional | [04](04-items-and-combining.md) |
| `onEnter` | ramas que corren en cada entrada | [02](02-conditions-and-actions.md) |
| `overlays` | capas de imagen sobre el fondo, con `when` opcional | esta (abajo) |
| `depthScale` | tamaño de los personajes según la profundidad | esta (abajo) |
| `planes` | planos con profundidad, huecos y orden por los pies | esta (abajo) |

Los hotspots y NPC se conservan al registrar la escena (`registerScene` / `scenes` de `createGameRuntime`).

## Capas de escena (`overlays`)

Una capa es una imagen con el mismo encuadre que el fondo, normalmente un PNG transparente del mismo tamaño que solo contiene lo que cambia: la puerta reparada, la consola en verde. Se pinta encima del fondo y debajo de ítems, NPCs y jugador, en el orden del array. Solo se ven las capas cuyo `when` se cumple (sin `when`, siempre). Se recalcula al cambiar el estado, igual que `visibleWhen`.

```ts
overlays: [
  { id: "door-fixed", image: "/assets/adventure/overlays/room-door-fixed.png", when: cond.flag("door.fixed") },
],
```

Las capas no reciben clicks ni tienen colisión: si algo de la capa debe ser interactivo, declara un hotspot aparte. `validateContent` da error si dos capas de una escena comparten `id` o si `image` está vacía.

Para un recorte pequeño, usa `rect: [x, y, ancho, alto]` en fracciones del fondo,
con origen arriba a la izquierda. La imagen contiene solo esa región. Sin `rect`,
se conserva el comportamiento de pantalla completa.

```ts
{
  id: "drip",
  image: "/drip-0.png", // fallback quieto
  rect: [0.77, 0.38, 0.055, 0.22],
  animation: { frames: ["/drip-0.png", "/drip-1.png", "/drip-2.png", "/drip-3.png"], fps: 8 },
  when: cond.not(cond.flag("leak.fixed")),
}
```

`animation` es un bucle ambiental: precarga los frames y cambia la textura sin
actualizar React cada tick. Todas sus imágenes deben compartir lienzo y encuadre.
`pulse: { min: 0.02, max: 0.10, periodMs: 2600 }` anima suavemente la opacidad
(por ejemplo, una máscara oscura sobre el monitor). Son datos visuales, sin flags
nuevos ni efectos de juego. El reloj se reinicia al cambiar de escena y se pausa
al ocultar la pestaña. Con movimiento reducido se usa `image` y la opacidad media.
No se implementan todavía clips de una sola ejecución ni eventos al terminar.

`validateContent` comprueba región dentro de [0,1], tamaño positivo, frames no
vacíos, fps en (0,60] y opacidades/periodo válidos. Las capas recortadas comparten
las coordenadas de iluminación del fondo. Para regenerar los recortes de la
aventura: `node apps/web-demo/assets-src/build-state-overlays.mjs`.

## Luz y efectos de cámara (`lighting`, `camera`)

Todo es opcional: sin `lighting`, la escena se ve como siempre. Es dato ([ADR-0012](../decisions/0012-layered-lighting-and-camera-effects.md)): el core lo declara y lo valida, y cada renderer decide cómo pintarlo.

```ts
lighting: {
  ambient: { color: "#1a2040", intensity: 0.25 }, // la "oscuridad": 0 es el fondo oscuro, 1 el fondo tal cual
  dark: "/assets/adventure/bg/mine-dark.png",      // versión oscura pintada (opcional)
  emissive: "/assets/adventure/bg/mine-emissive.png", // lo que brilla solo (opcional)
  lights: [
    { id: "lamp", kind: "point", position: [-4, 0, 6], color: "#ffcc88", intensity: 1, radius: 6, when: cond.flag("lamp.on") },
  ],
},
camera: { effects: { vignette: 0.3, focus: { mode: "layers", background: 3 } } },
```

- `point` ilumina en todas direcciones y cae suavemente hasta `radius`. `spot` necesita `direction`, y admite `angle` (apertura total, en radianes, entre 0 y π) y `softness` (0 da un borde duro, 1 lo difumina del todo).
- `area` es un rectángulo vertical, de cara a la cámara, para paneles, pantallas y ventanas: `size: [ancho, alto]` centrado en `position`. Dentro ilumina entero y cae desde el borde a lo largo de `radius × softness` (`softness` por defecto 1; 0 da un borde duro). Ejemplo: `{ id: "screen", kind: "area", position: [0, 1, 2], size: [3, 1.5], color: "#9fd8ff", intensity: 0.8, radius: 4 }`.
- `profile` da carácter a una luz (también a la del jugador). Todo es determinista con el reloj del runtime, y cada luz lleva su propia semilla (un hash de su `id`), así que dos velas no van a la vez:

  | `profile` | Para | Qué hace | `strength` por defecto |
  |---|---|---|---|
  | `steady` | cualquier luz | nada (por defecto) | — |
  | `bulb` | bombillas, farolas | casi estable; caídas de 80–200 ms, raras; zumbido de ±2 % | 0.6 (profundidad de las caídas) |
  | `flame` | fuego, velas, candiles | vaivén de intensidad (±25 %) y radio (±8 %), temblor de posición (`jitter`, 0.05) y color más cálido al bajar | 0.25 |
  | `led` | paneles, pantallas | estable; con `strength` 1, PWM de ±1 % | 0 |

  `profileParams` ajusta `strength`, `speed` (multiplica la velocidad), `jitter` y `seed`. Ejemplo: `{ id: "candle", kind: "point", position: [-3, 0.5, 6], color: "#ffb35c", intensity: 1, radius: 4, profile: "flame", profileParams: { strength: 0.35 } }`. Para probarlos, `/lab/lighting` tiene un selector de tipo y de carácter.
- La luz que lleva el jugador va en `createGameRuntime({ playerLight })`, no en la escena. Ejemplo: `{ id: "torch", kind: "spot", color: "#fff1d0", intensity: 1, radius: 7, angle: 0.9, when: cond.hasItem("flashlight") }`. Apunta hacia donde mira el sprite (`facingToDirection`).
- `evaluateLight(lights, point, ambient)` da la luz que llega a un punto. Sirve en tests y para condiciones de juego.
- `camera.effects`: `vignette`, `grain` y `chromaticAberration` van de 0 a 1. `focus` (`mode: "layers"`) desenfoca cada capa con su radio, en px a 1080p: `background` para el fondo y las capas `overlays`, `foreground` para las capas con `layer: "foreground"`, y `sprites` para el jugador, los NPCs y los ítems. Un guion lo anima con `act.focus` (ver [02](02-conditions-and-actions.md)). Con la calidad `low` del viewport no hay grano ni aberración, y el desenfoque va a media resolución.

## Tamaño de los personajes (`depthScale`)

Cada fondo tiene su perspectiva, así que la escena dice cuánto mide un personaje según lo lejos que pisa. Se dan dos puntos: la altura en mundo del sprite de un personaje de tamaño por defecto con los pies en `far.z` y en `near.z`. Entre ellos la altura es lineal; fuera se extrapola, de modo que el personaje sigue creciendo al acercarse a la cámara, hasta `maxHeight` (por defecto, 0.62 del alto de la vista). Nunca baja de 0.5.

```ts
depthScale: { far: { z: 8, height: 7.5 }, near: { z: 30, height: 11 } },
```

- Calíbrala junto a una puerta: con los pies en su umbral, el personaje debe medir algo menos que ella.
- Un personaje con otro `size` se escala en proporción (`size[1]` frente al tamaño por defecto). El radio de las luces sigue la misma escala.
- Sin `depthScale`, el renderer usa su escala global de siempre.
- `characterHeightAt(depthScale, z)` da la altura en un punto. `validateContent` avisa con `invalid-depth-scale` si una altura no es mayor que 0 o `far.z` no es menor que `near.z`.
- La caja de click por defecto de un NPC cubre un sprite de 5.8 de alto: si con la escala mide otra cosa, dale `clickBox`.
- En la aventura, `depthScaleRows({ by, px }, { by, px })` de `layout.ts` la escribe en píxeles del fondo (la fila de los pies y la altura de David en esa fila), y `npcClickBox` ajusta la caja de click de un NPC.

## Zona transitable (`ground.walkable`)

El rectángulo de `ground` deja pisar todo lo que cae dentro, también lo que el fondo pinta como pared, mueble o roca. `ground.walkable` traza el suelo de verdad: un polígono en (x, z) de mundo, con agujeros opcionales.

```ts
ground: { minX: -17, maxX: 17, minZ: 2, maxZ: 40, y: -2.5, walkable: { outline: [[-8, 10], [8, 10], [8, 30], [-8, 30]] } },
```

- Los pies del jugador no salen de él. `findPath` no se acerca a sus bordes a menos de `walkablePadding` (0.7 por defecto), y el renderer pone un colisionador fino en cada borde, así que el joystick y el teclado tampoco lo cruzan.
- Un clic fuera, sobre lo pintado, lleva al punto de la zona más cercano: al pie de la pared o del mueble (`clampToWalkable`). Con zona, el renderer también recoge los clics detrás del suelo (paredes, casas del fondo).
- Los muros (`walls`) siguen sirviendo para lo que cambia con el estado (`when`) o para objetos sueltos, como la huella de una caja.
- La aparición y las llegadas desde otras escenas deben caer dentro, lejos del borde. `validateContent` avisa con `spawn-outside-walkable` y rechaza contornos de menos de 3 puntos (`invalid-walkable`).
- Funciones puras: `isInsideWalkable`, `distanceToWalkableEdge`, `clampToWalkable` y `walkableEdges`.
- En la aventura, `groundWalk([[bx, by], ...])` de `layout.ts` la traza en píxeles del fondo: el contorno del suelo por donde pueden ir los pies. `bgPolygon` pasa un polígono de píxeles a la máscara normalizada de un plano.
- Lo que debe tapar al jugador cuando pasa por detrás (una valla, una barandilla) es un plano recortado del propio fondo con `baseZ` en su línea de suelo: `{ id: "fence", mask: bgPolygon([...]), depth: 0, baseZ: floorZ(1000) }`.

## Planos con huecos (`planes`) y cámara con seguimiento (`camera.follow`)

Un plano es una imagen del encuadre del fondo, o un recorte del propio fondo si no lleva `image`, a una profundidad ([ADR-0015](../decisions/0015-ambient-lights-and-scene-planes.md)). Sirve para que el jugador pase por una puerta y quede enmarcado, y para que lo de detrás se vea por un hueco con parallax.

```ts
planes: [
  // Lo que se ve por la puerta: la máscara es el hueco del muro y no se mueve.
  { id: "hall", image: "/assets/room-hall.png", mask: [[0.45, 0.17], [0.57, 0.17], [0.57, 0.6], [0.45, 0.6]], depth: -0.6 },
  // El muro, recortado del fondo con una muesca en la puerta: tapa al jugador cuando cruza.
  { id: "wall", mask: muroConMuesca, depth: 0, baseZ: 2.9 },
],
camera: { follow: { x: 1.6, y: 0.8 } },
```

- `depth`: 0 es el fondo; > 0, delante; < 0, detrás (mayor que -1). Respecto al fondo, el plano se desplaza `-depth` veces lo que se mueve la cámara: uno de detrás se mueve menos en pantalla y uno de delante, más.
- `mask`: polígono normalizado (≥ 3 puntos en [0, 1], origen arriba a la izquierda). En un plano de delante es su silueta y se mueve con él; en uno de detrás es el hueco por el que se ve, y queda fijo al muro.
- `baseZ`: la línea de suelo (z de mundo) del plano. El plano se pinta delante del jugador, de los NPCs y de los ítems cuyos pies están detrás de ella, y detrás de los demás. Sin `baseZ`, un plano de detrás queda bajo todo y uno de delante, sobre todo.
- `focus`: corrección del foco automático (px a 1080p). Con el foco por capas activo, cada plano se desenfoca con el radio de su grupo (`foreground` si está delante, `background` si no) más 6 px por unidad de `depth`.
- `when`: como en las capas.
- `rect`: dónde va `image` en el encuadre ([x, y, ancho, alto] normalizados). Sirve para una vista más abierta que el fondo, colocada con margen para el parallax.
- `dark` y `emissive`: las capas oscura y emisiva de `image`, para escenas con `lighting`. Sin `dark`, un plano con imagen a la profundidad del fondo usa la versión oscura del fondo (es un estado recortado del fondo).
- Una puerta que se abre con el estado (la de la habitación, con `door.fixed`): los planos llevan `when` y se ven solo con la puerta abierta. El suelo sigue unos pasos detrás del muro, y unos muros (`floorBlock`) lo cierran a los lados del hueco. El muro del propio hueco lleva `when: cond.not(cond.flag("door.fixed"))`: un muro con `when` solo existe (colisión y caminos) mientras se cumple. La salida pasa al fondo del pasillo.
- Una abertura por la que se ve otra cosa (la cueva del heap) se monta con dos planos: detrás, lo que se ve (`depth` < 0); delante, el primer plano con la abertura transparente (`depth: 0`). El borde es el alfa de la imagen, sin trazar ningún polígono.
- Un hotspot, una zona de transición o un ítem colocado pueden llevar `plane: "hall"`: se desplazan con el plano, así que el clic cae donde se ve.
- `camera.follow`: la cámara se desplaza hacia el jugador, como mucho `x` unidades en horizontal e `y` en vertical, con un suavizado de `smoothing` segundos (0.35 por defecto). La vista se acerca lo justo para no enseñar los bordes del fondo; pinta márgenes donde se pueda descubrir algo. El fondo y el suelo jugable no se descolocan.
- El arte de un hueco necesita el recorte y un fondo limpio detrás (ADR-0014). Para verlo, `/lab/planes`.

### Capas vivas (`living`)

Un plano puede moverse por sí mismo y alumbrar la escena: el río de magma, una corriente de datos, una pantalla. Las rutas (`Polyline`) van en coordenadas normalizadas del plano (origen arriba a la izquierda), con un ancho opcional en cada punto.

```ts
living: {
  flow: { speed: 1.2, path: river, pulse: 0.25 },                   // la imagen fluye por el cauce
  glyphs: { path: river, speed: 0.05, spacing: 0.012, size: 0.03 }, // letras que lo recorren
  emit: { count: 3, color: "#ff9a3c", intensity: 1.4, radius: 15 }, // luces que viajan con ellas
},
// const river = { points: [[0.51, 0.43], [0.5, 0.5], [0.52, 0.56], [0.51, 0.61]], widths: [0.017, 0.03, 0.05, 0.065] };
```

- `flow`: la imagen se desplaza a lo largo de `path` (solo dentro de su ancho) o, sin ruta, en `direction`. `pulse` hace latir el brillo del cauce.
- `glyphs`: caracteres de `charset` (hexadecimal por defecto) que avanzan por `path` a `speed` (unidades normalizadas por segundo), separados `spacing`, cada uno en su carril dentro del ancho. Sin `size`, crecen hacia abajo (perspectiva).
- `emit`: `count` luces puntuales (hasta 8) que recorren la ruta de `glyphs` (o la de `flow`) y laten un poco. Están a la profundidad del plano (`baseZ`, o el fondo del suelo), así que iluminan la pared y tiñen a los personajes que se acercan. Admiten `profile`, como cualquier luz. Solo se ven si la escena tiene `lighting`, y cuentan para el tope de luces de la calidad, justo después de la del jugador.
- Con movimiento reducido (`prefers-reduced-motion`) o con la pestaña oculta, todo queda quieto, luces incluidas.

## Colocación en JSON y lógica en TS

Desde 21.03 ([ADR-0018](../decisions/0018-scene-editor.md)) una escena migrada tiene dos partes, unidas por id:

- **`adventure-content/layout/<id>.json`: lo que se coloca.** Fondo, suelo y zona transitable, muros, planos,
  luces, partículas, paredes de sombra, hotspots y salidas (sus cajas), NPCs, ítems, capas, cámara, escala y
  atmósfera. En mundo, como `GameSceneConfig`, con el formato del editor (`formatLayout`). Lo escribe el editor
  de escenas: no hace falta tocarlo a mano.
- **`scenes.ts`: la lógica** (`SceneLogic`), por id de entidad: `when`, `visibleWhen`, verbos, `useItem`,
  `useItemDefault`, `blocked`, `dialogueId`, `onEnter` y música. Muros y entradas de atmósfera no tienen id: van
  por su posición (`wall-0`, `atmosphere-2`).

`sceneFromLayout(logic, loadLayout(id))` construye la escena. La lógica para un id que no está en el JSON (un id
cambiado en el editor) es el aviso `layout-orphan-logic` de `validateLayout`; lo comprueba
`scene-layouts.test.ts`. Una condición escrita en el JSON no llega a la escena. Están migradas las seis escenas de la aventura. La luz de
la mina revisada por el owner (`lighting/mine.json`) ya está en su JSON; ese archivo sigue siendo el preajuste de
la linterna, la superficie de David y el laboratorio de reiluminación.
