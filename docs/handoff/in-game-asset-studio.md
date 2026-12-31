# Estudio de assets dentro del juego (30-12-2026)

Petición del owner: un **modo editor/assets** en cada aventura (primero en La última luz) para importar cualquier objeto 3D o imagen dentro de la escena, rotarlo, hacerle zoom, aplicarle efectos y normalizarlo con **el mismo motor de pixelado del taller `/lab/pixel-character`**, con ventanas flotantes. Debe ser una capacidad **del motor** (renderer o paquete aparte), **no cargada por defecto** y disponible al activar el modo (`?debug`, `?editor`, `?assets` o similar). Pensado también para **agentes de IA** (pruebas, rotaciones, construir escenas, pixelar modelos o imágenes) y con **luces apagables** para trabajar más ligero. Este documento es el diseño; no se ha escrito código.

## Decisión de arquitectura

**Un paquete nuevo, `@pointclick-engine/engine-studio`**, importado de forma perezosa (`import()`), y un hueco mínimo en el renderer. No lo metería dentro de `engine-renderer-r3f`:
- Lo que pesa (pixelado, carga de formatos 3D, paneles) no debe entrar en el paquete que usa todo juego.
- El renderer ya tiene subpaths (`./advanced`, `./tools`, `./physics`) y una lista `sideEffects`, pero sigue siendo el paquete que se publica con cada juego; el estudio es una herramienta.
- `three`, `react` y el renderer son dependencias pares (peer) del estudio, igual que del renderer.

```
engine-core            sin cambios de contrato (solo tipos de la sesión del estudio, ver abajo)
engine-renderer-r3f    + un punto de enganche (`studio` en GameViewport) y los «overrides de depuración» (luces, clima, sombras…)
engine-studio  (nuevo) /pixel   pixelado: pixels, sheet, palettes, settings, PixelStudio  (lo que hoy está en app/lab/pixel-character)
                       /panels  ventanas flotantes (React)
                       /agent   API programática para agentes (comandos JSON)
apps/web-demo          el taller `/lab/pixel-character` pasa a importar de `engine-studio/pixel`: una sola copia
```

**Cómo se activa sin cargarlo:**
- El juego no importa `engine-studio`. Si la URL trae `?studio` (o `?debug`, `?assets`), un cargador mínimo hace `import("@pointclick-engine/engine-studio")` y monta `<Studio runtime scene …/>` dentro del `GameViewport`.
- En el renderer solo queda `studio?: ComponentType<StudioProps>` y `useStudioFromUrl()` (unas líneas). Sin el parámetro, el estudio no se descarga: los bundlers lo parten en un trozo aparte.
- En producción puede quedar desactivado por una opción del juego (`studio: false`), aunque la URL lo pida.

## Qué hace (para la persona)

Ventanas flotantes, arrastrables, con posición recordada (se reutiliza `FloatingPanel` y `editorModeStore`):
1. **Importar**: modelo 3D (GLB, GLTF, FBX, OBJ, DAE, STL, PLY, 3MF, USDZ, VOX, ZIP) o imagen (PNG, JPG, WebP, GIF, SVG, hojas de sprites), por arrastre, pegado o URL. Se dibuja como pieza dentro de la sala.
2. **Pieza** (la seleccionada): posición en la sala (suelo/profundidad `baseZ`), rotación (arrastrando, ya existe en el taller), escala y zoom libres, origen (pie, centro), animación y clip.
3. **Pixelado**: los mismos controles del taller (estilo, paleta, bandas, contorno, líneas interiores, Lienzo…). **Por defecto, píxel nativo**: el tamaño en píxeles de la pieza se calcula a partir de lo que mide en pantalla y de la cuadrícula de píxeles del juego (La última luz: 448×252), de modo que cada píxel del 3D coincide con uno del juego. Un interruptor «Ajuste automático» lo apaga y deja el tamaño libre.
4. **Paleta de la escena**: «usar los colores de esta sala», como hace hoy `last-light-art.mjs`.
5. **Luces y atmósfera** (para trabajar liviano, ver abajo).
6. **Escena**: lista de piezas con ojo (ocultar), bloqueo, orden, duplicar y borrar.
7. **Guardar y exportar**: piezas a archivos del proyecto (`demo-content/<juego>`), y capturas a resolución nativa.

## Para agentes de IA (`/agent`)

Los agentes no usan ventanas: usan una **API de comandos JSON** determinista, igual que el motor ya tiene `executeCommand`:
- `window.__studio` (solo con el estudio cargado) y el mismo objeto como módulo (`createStudioApi(runtime)`), para Playwright y para pruebas.
- Comandos: `import({ url | file, kind })`, `place(id, { x, z, rotationY, scale })`, `rotate`, `zoom`, `style(id, settings)`, `pixelate(id)`, `list()`, `remove`, `snapshot({ native: true })` (PNG + metadatos), `export()`, `lights.set(...)`, `time.freeze()`, `reset()`.
- Todo con **resultados serializables** y **errores explícitos** (no «console.log»), y el estado de la sesión guardable/cargable como un `studio.json` (piezas, ajustes, posición). Un agente puede construir una sala, hacer la captura, comparar y volver a empezar sin tocar el ratón.
- Pruebas: la parte pura (ajuste a píxel nativo, transformaciones, serialización de sesión) con `vitest`; el cableado con un smoke de Playwright (`smoke:studio`), siempre con `--mute-audio`.

## Luces y trabajo liviano

Un panel «Vista de trabajo» con **overrides de depuración** que aplica el renderer (en la capa de iluminación, que ya tiene calidad `low/medium/high` en `autoQuality`):
- **Luces**: normales / **apagadas (todo iluminado plano, sin luces ni sombras)** / solo luz seleccionada / solo ambiente.
- **Sombras** (sprites y planos), **atmósfera** (niebla, tinte, noche), **clima** (lluvia, niebla, rayos), **efectos de cámara** (viñeta, grano, aberración) y **partículas**: cada uno con su interruptor.
- **Calidad** forzada a baja para trabajar, y **congelar el tiempo** (lluvia, rayos, olas, parpadeos) para que una captura sea repetible.
- Es solo del estudio: no cambia el contenido ni el guardado del juego.

## Otras funciones que veo pertinentes

- **Cuadrícula de píxeles** y **zoom entero** (×1 a ×8) para trabajar a ojo de píxel; regla y medidas en píxeles.
- **Vista A/B**: original suave ↔ pixelado ↔ en la sala, y «pieza sola sobre fondo neutro».
- **Capas del taller** (albedo, normal, emisivo, profundidad, material) para ver qué entrega al motor.
- **Deshacer/rehacer** y **ajuste al píxel** al arrastrar piezas (se mueve de píxel en píxel).
- **Orden respecto a lo que hay** (delante/detrás de los planos de la sala): usar `baseZ` y las máscaras como hace el taller en su «Escenario».
- **Marcadores de vista** (como las vistas guardadas del taller) para repetir capturas desde el mismo punto.
- **Momentos y banderas**: ir a un punto de la historia, ya existe (`MOMENTS`, `debugGo`), para colocar la pieza en el momento justo.
- **Informe** de la pieza: triángulos, colores finales, «píxeles exactos / bordes limpios» (las marcas del taller).

## Orden de trabajo

1. **Extraer el motor de pixelado** a `engine-studio/pixel` sin cambiar el comportamiento: mover `pixels`, `sheet`, `settings`, `materials`, `studio`, `loadModel`, `picture`/`openPicture`, `spriteSheet`, `kit`; el taller importa del paquete. Pruebas existentes (`pixels.test.ts`, etc.) siguen en verde. **Es lo que desbloquea todo lo demás.**
2. **Hueco en el renderer** (`studio` en GameViewport, `useStudioFromUrl`) y **overrides de depuración** (luces, sombras, clima, atmósfera, efectos, calidad, congelar). Pequeño y útil por sí mismo.
3. **Piezas en la sala**: importar, colocar, rotar, zoom y píxel nativo, en La última luz.
4. **Ventanas flotantes** del estudio (Importar, Pieza, Pixelado, Vista de trabajo, Escena).
5. **API para agentes** (`/agent`, `window.__studio`) y `smoke:studio`.
6. **Guardar y exportar** al contenido del juego.
7. **Otros juegos** (BASS, Queen) cuando el contrato esté estable.

## Riesgos y dudas

- **Dependencia con el taller**: mover el código de `app/lab/pixel-character` a un paquete afecta a quien lo edite en paralelo (otros agentes lo tocan). Hacer la extracción en un solo commit atómico y avisar en `docs/agents/`.
- **Peso**: el estudio debe quedar fuera del bundle del juego (comprobar con el análisis del bundle de Next que no llega al camino por defecto).
- **Píxel nativo**: hace falta una fuente de verdad de «cuántos píxeles tiene la sala» (cuadrícula del juego). Hay que ver cómo la expone cada juego (La última luz tiene `COLUMNS`/`ROWS`/`CELL`; BASS y Queen la tienen en sus propios módulos) y, si hace falta, añadir un dato opcional `pixelGrid` a la escena en el core.
- **Cargadores 3D**: Draco, Meshopt y KTX2 usan decodificadores en `public/assets/lab/decoders`; el paquete necesita saber dónde (opción `decodersUrl`).
- **Guardado en disco**: un navegador no escribe en el proyecto. Para «guardar al contenido del juego» hace falta un endpoint solo de desarrollo (por ejemplo `/api/studio/save`, deshabilitado en producción) o descargar un ZIP; decidir cuál.
- **Seguridad**: cargar archivos arbitrarios y exponer `window.__studio` solo en modo estudio y nunca en producción.
- **Agentes en paralelo**: dejar el estado de la sesión en `studio.json` (no en memoria) para que dos agentes no se pisen.

## Para quien lo coja

Punto de partida: `app/lab/pixel-character` (`studio.ts`, `pixels.ts`, `settings.ts`, `useStage.ts`, `PlayScene.tsx`, `sceneKit.ts`) y `app/components/debug` (`DebugMenu`, `FloatingPanel`, `editorModeStore`). Relacionado: [pixel-lab-camera-and-big-models.md](pixel-lab-camera-and-big-models.md) (cámara libre del taller, que debería pasar al paquete) y [pixel-lab-scene-plan.md](pixel-lab-scene-plan.md).

## Avance (30-12-2026)

- **Hecho, pasos 3 y 4: piezas en la sala y ventanas, en La última luz** (`/demos/last-light?studio`; para ir a un punto, `?debug=power&studio`).
  - Se importa un modelo o una imagen (botón, arrastre o pegado), se arrastra con el ratón, y se gira, se anima, se le cambia el estilo, se oculta, se bloquea o se quita. Ventanas: Escena, Pieza, Pixelado y Vista de trabajo.
  - **Píxel nativo siempre**: la altura se pide en píxeles del juego y la cuadrícula sale de `pixelArt` de la escena (sin él, 640 × 360). No ha hecho falta `pixelGrid` en el core.
  - **Los colores son los de la sala**: salen de su fondo, sus planos y sus capas, no solo del fondo, que puede ser el cielo.
  - Las piezas se pintan con `setPoses`, que ya existía: mismo sitio y mismo orden (`baseZ`) que un `SceneSprite`, así que exportar será escribir ese mismo dato.
  - Código: `stage/native.ts` y `stage/stage.ts` (puros, probados), `stage/drawer.ts` (navegador), `panels/` (React). Todas las órdenes responden `{ ok, value }` o `{ ok: false, error: { code, message, hint } }`, el formato del [plan para agentes](ai-agents-plan.md).
  - Prueba: `npm run smoke:studio`, que también comprueba que quien juega no descarga el estudio.
  - **Límites**: diez piezas abiertas a la vez (cada una tiene su lienzo WebGL). Lo demás que faltaba (deshacer, zoom entero, luz de la sala) se hizo el 31-12-2026; ver abajo.
- **Hecho, paso 5: API para agentes.** Con `?studio`, `window.__studio`: `help`, `observe`, `open({ url })`, `change`, `style`, `remove`, `view`, `snapshot`, `save`, `restore` y `zip`. Todo entra y sale como JSON y responde `{ ok }`. `snapshot` da la imagen a resolución del juego y la caja de cada pieza; con `view({ time: false })`, dos capturas iguales son idénticas byte a byte. El mismo objeto, sin página: `createStudioApi(stage)`.
- **Hecho, paso 6: guardar es descargar un ZIP** (decisión del owner, 31-12-2026). Lleva `art/` (los dibujos), `sprites.ts` (los `SceneSprite` de cada sala, listos para su `sprites`), `studio.json` y `sources/`. El mismo ZIP se vuelve a abrir en el estudio y sigue donde estaba.
- **Siguiente, paso 7 (otros juegos)**: BASS y Queen no se tocan por orden del owner. Los demás solo tienen que pasar `studio` a su viewport.
- **Hechos los sueltos (31-12-2026)**: deshacer y rehacer (botones, Ctrl+Z y `undo`/`redo` en la API; también lo quitado, y un arrastre cuenta como un solo paso); zoom entero con cuadrícula de píxeles; «Teñir con la luz de la sala», con la misma cuenta que los personajes; ventanas en el idioma del juego (español, o inglés en cualquier otro); y `setDecodersUrl`.
  - **Luz viva (31-12-2026, pedida por el owner)**: «Reacciona a la luz de la sala», puesto de entrada en las salas con luces. La pieza se dibuja sin luz y con sus normales, y la iluminan las luces del juego (lámparas que se encienden, llamas, luna, linterna), con contraluz y sombra en el suelo. En el motor es `SceneSprite.receivesLight`, `rimLight`, `castShadow` y `normal` en cada fotograma; el ZIP lo lleva todo. El tinte fijo queda como alternativa.
  - **El tinte queda pintado en el dibujo**, para que lo que se exporta sea lo que se ve. Por eso no sigue a la pieza ni a una luz que se enciende: hay que volver a pulsarlo.
  - **Los ajustes del laboratorio** (`/lab/pixel-character`) siguen solo en español.
- **Hecho, paso 1: el motor de pixelado es un paquete.** `packages/engine-studio`, con las entradas `/pixel` (casi todo puro) y `/pixel/studio` (`PixelStudio`, que trae Three.js y se carga aparte). El taller importa de ahí; hace lo mismo que antes. Ha ido también `compose.ts`, que `studio` necesita. El paquete es `private` hasta que se decida publicarlo. Aviso para los demás en [docs/agents/NOTICES.md](../agents/NOTICES.md). Quedan para más adelante: las etiquetas en español de los ajustes y la ruta fija de los decodificadores (`decodersUrl`).
- **Hecho, paso 2: interruptores de trabajo y hueco del estudio en el renderer** (todo en `/advanced`).
  - `setStudioOverrides({ lights, shadows, atmosphere, sky, weather, particles, cameraEffects, time, quality })`, `getStudioOverrides`, `useStudioOverrides` y, por URL, `?off=lights,shadows,atmosphere,sky,weather,particles,effects,time`. `lights` admite `"ambient"` y una lista de ids («solo la luz seleccionada»). `time: false` congela lluvia, rayos, nubes, parpadeos y dibujos en bucle; lo que espera un guion sigue. `quality` fuerza la calidad.
  - `studio` en `GameViewport`: `{ Scene, Page }`, una parte dentro del lienzo y otra en HTML. `useStudioFromUrl(() => import(…))` lo descarga solo con `?studio` o `?assets`; `?debug` no lo trae, porque se usa para empezar en un momento de la historia.
  - Lo que dibuja cada juego por su cuenta (en La última luz, `Beam`, `Moonlight` y `LookoutLight`) no obedece a los interruptores: queda para el paso 3.
