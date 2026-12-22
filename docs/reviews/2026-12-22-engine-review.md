# Revisión del motor y el renderer (2026-12-22)

Pregunta del owner: ¿es complejo de usar?, ¿qué refactorizar?, ¿qué arquitectura nos deja hacer aventuras
rápido e iterarlas con agentes de IA (Claude, MCP)?, ¿hay que normalizar las posiciones?, ¿rendimiento?

## Datos

| | Archivos | Líneas |
|---|---|---|
| `engine-core/src` | 89 | 9 558 |
| `engine-renderer-r3f/src` | 103 | 12 026 |
| Contenido de la aventura | 12 | 2 080 (`scenes.ts`: 977) |
| Laboratorios + su lógica | 67 | 4 757 |

- Tipos públicos: `game/types/index.ts`, 890 líneas. El renderer exporta 77 símbolos; `GameViewportView`, 17 props.
- El contenido llama ~200 veces a conversores de la demo (`bgPoint` 35, `floorZ` 34, `townPx` 27, `standAt` 19,
  `lightAt` 19, `areaSize` 12, `pieceAt` 10…).
- La cámara (altura 5,4, inclinación −0,24, alto 19,28) está escrita en **10 archivos** (core, renderer, demo, labs).
- Estado global: 17 stores de zustand de módulo en el core, un runtime único (`getGameRuntime`) y 9 módulos del
  renderer con estado propio (`frameShadows`, cachés de luces, reloj vivo, cámara…).
- `dist/` del core no se puede importar desde Node puro (`ERR_UNSUPPORTED_DIR_IMPORT`): los bundlers sí, un
  script o un servidor MCP en Node no.
- Software (SwiftShader), habitación con la puerta arreglada: 18 fps en `low` y 7,4 fps en `medium`.
  `smoke-adventure` tarda ~135 s y falla por tiempos cuando baja el fps.

## Diagnóstico

**Lo que está bien.** Core agnóstico de verdad, con lógica pura y probada (~1 300 tests). Condiciones y acciones
ya son datos (`cond.flag(...)` → `{ flag }`), y `validateContent` devuelve códigos legibles por máquina. El
renderer tiene capacidades notables para un 2.5D: luz por píxel con capas pintadas, normales, sombras de piezas,
halos, partículas, parallax y atmósfera.

**Es complejo de usar, por cuatro motivos:**

1. **Demasiados sistemas de coordenadas.** Mundo (x, y, z), píxeles del fondo 1920×1080, encuadre normalizado
   (`rect`, `mask`, `silhouette`, `shadowWalls`), UV de la imagen de un plano, filas de suelo (`floorZ(row)`)
   convertidas a `baseZ`, `depth` de parallax sin unidad, y alturas en mundo. Cada entidad tiene su convención
   para la Y (centro del cuerpo para el jugador y los NPCs, `ITEM_Y` para ítems, altura libre para luces). El
   radio de una luz se escala con la profundidad. Para colocar algo hay que conocer la cámara.
2. **La cámara no es un dato de la escena**: está repetida en 10 sitios. Cambiarla (otro encuadre, otra
   inclinación) rompe todo en silencio.
3. **Lo que necesita quien escribe una escena vive en la demo**: `layout.ts`, `pieceAt`, `standOn`,
   `lightAt`… El motor no los ofrece, así que otra aventura tendría que reescribirlos.
4. **Una partida por página.** Los stores globales obligan a `resetGameState()` entre usos y a montajes frágiles
   (el afinador, el editor con varias vistas, los tests en paralelo, un agente que renderiza dos estados).

**Para agentes de IA**, lo que más frena:

- La escena es TypeScript con funciones auxiliares, no datos: un agente tiene que leer y editar código, y no
  puede validar sin ejecutar `tsc` y los tests.
- No hay manera de «ver» una escena en un estado concreto sin montar un navegador y escribir un script.
- El renderizado no es determinista (reloj real, perfiles de luz, partículas, cámara con inercia), así que las
  capturas no se pueden comparar y los smokes dependen del fps.

## Propuestas (por impacto/esfuerzo)

### 1. Un espacio de autor único: píxel del fondo + fila del suelo (alto impacto, esfuerzo medio)

Toda posición que escribe un autor (humano o IA) se da en **píxeles del fondo de referencia** y, si tiene
profundidad, con la **fila del suelo** donde apoya:

```ts
type ScenePoint = { px: [x: number, y: number]; floor?: number };   // floor = fila de los pies/base
{ id: "desk-lamp", kind: "point", at: { px: [470, 410], floor: 700 } }
{ id: "post-left", image: "...", rect: { px: [120, 40, 210, 760] }, floor: 790 }
```

- El core convierte a mundo con la cámara de la escena (punto 2). Los tipos en mundo siguen existiendo por
  debajo y como formato de compatibilidad (`position` sigue valiendo).
- Una sola convención de Y: el punto es lo que se ve en el píxel; los pies, en la fila `floor`.
- Radios y tamaños en píxeles a la profundidad de la entidad (lo que el ojo mide sobre el fondo).
- **Por qué importa para la IA:** un modelo con visión da coordenadas de píxel al mirar el fondo («la lámpara
  está en 470, 410») y las puede usar tal cual, sin saber nada de la cámara.

### 2. La cámara como dato de la escena (alto impacto, esfuerzo bajo)

`scene.camera = { frame: [1920, 1080], viewHeight: 19.28, position, tilt }`, con valores por defecto iguales a
los de hoy. Un único módulo del core (`sceneProjection`) con `pixelToWorld`, `worldToPixel`, `floorZ`,
`heightAt` y la vista de sombras. Borra las 10 copias y deja hacer escenas con otro encuadre.

### 3. Kit de autor en el core (impacto medio, esfuerzo bajo)

Mover `layout.ts`, `pieceAt`, `walkArea`, `standOn`, `areaSize` y compañía al core, sobre la proyección del punto 2.
Con el punto 1 casi desaparecen: quedan como conversores para importar contenido antiguo.

### 4. Escena entera como datos con JSON Schema (alto impacto para IA, esfuerzo medio)

Como condiciones y acciones ya son datos, la escena entera puede ser JSON. Propuesta: **ajustar ADR-0018** para
que el JSON de cada escena lleve también hotspots, verbos, condiciones y acciones, y dejar TS solo para lo que
no sea serializable (si lo hay). Generar **JSON Schema** desde los tipos del core (`ts-json-schema-generator` o
definir los tipos con zod) y publicarlo: editores, agentes y validadores usan la misma fuente, con
autocompletado y validación sin compilar.

### 5. Instancias en vez de singletons (impacto alto a medio plazo, esfuerzo alto)

`createGame()` devuelve una instancia con sus stores (zustand *vanilla*) y el renderer la recibe por contexto.
Se mantiene una instancia por defecto para no romper la API pública (issue + migración, según CLAUDE.md).
Desbloquea el editor con varias vistas, tests en paralelo y renderizar varios estados a la vez. Los cachés del
renderer (`frameShadows`, luces del frame) pasan a vivir en el viewport.

### 6. Modo determinista y renderizado sin cabeza (alto impacto para IA y CI, esfuerzo medio)

- `?clock=fixed` (o prop): reloj de paso fijo, perfiles y partículas con semilla, cámara sin inercia. Las capturas
  son repetibles y la lógica (salidas, llegadas) deja de depender del fps. Arregla la fragilidad de `smoke-adventure`.
- `renderScene({ sceneId, state, camera, quality }) → PNG` como script de Node con Playwright y una ruta del
  laboratorio sin interfaz.

### 7. Servidor MCP del motor (alto impacto para iterar con Claude, esfuerzo medio, tras 1–6)

Herramientas: `list_scenes`, `get_scene` (JSON), `set_entity` / `patch_scene` (con validación),
`validate_scene`, `render_scene` (PNG en un estado dado), `pixel_to_world` / `what_is_at(px)` y `play_path`
(recorrer y devolver eventos). Con eso un agente cambia una escena, la mira, la valida y la prueba sin tocar
código. Requisito previo: arreglar el `dist` para Node ESM (extensiones `.js` en las importaciones, o empaquetar
con tsup).

### 8. Rendimiento (impacto alto en móvil, esfuerzo medio)

- **Sombras**: hoy cada píxel de cada capa hace luces × oclusores × 5 muestras (con `softness`). Con 10 luces y 4
  piezas son 200 lecturas de textura por píxel. Hornear a media resolución una máscara de sombra por luz
  **estática** al cargar la escena (casi todas lo son; los perfiles cambian la intensidad, no la posición) y
  calcular en vivo solo las luces móviles (linterna, motas).
- **Luz una vez**: el fondo y los planos a `depth` 0 comparten receptores; acumular la luz en un búfer de
  pantalla a media resolución y que las capas lo lean, en vez de repetir el bucle por capa.
- Medir en GPU real (móvil de gama media) antes de decidir; las cifras de software sirven de tendencia.

## Orden propuesto

1. **2 → 3 → 1** (proyección única, kit en el core, espacio de autor): base de todo lo demás y del editor.
2. **6** (determinismo) en paralelo: estabiliza los smokes ya.
3. **4** (escena como datos + schema) y ajustar ADR-0018 antes de la tarea 21.03.
4. **5** (instancias) antes de las vistas múltiples del editor (21.08–21.09).
5. **7** (MCP) cuando 1, 4 y 6 estén; **8** (rendimiento) con mediciones en GPU.

Cada punto sería una tarea de la fase 21 o una fase corta propia; ninguno rompe la API sin migración.
