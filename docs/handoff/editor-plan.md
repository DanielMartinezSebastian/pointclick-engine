# Plan: el editor del motor (`?editor`)

Pedido por el owner el 31-12-2026: convertir el estudio en parte del motor, poco a poco. Barra superior, herramientas de dibujo al estilo de Aseprite o LibreSprite que cambien los assets en tiempo real, historial propio de cada objeto, y piezas que se agrupen y dupliquen como en Photoshop. **Para personas y para agentes de IA.**

## Avance

- **E0, hecho**: `/demos/last-light?editor` (o `?editor=power`, para empezar en ese momento). Barra con Archivo, Edición, Assets, Vista, Juego y Ventanas; el debug es una ventana más; duplicar; cada orden tiene nombre, atajo y motivo cuando no se puede. `window.__editor` da las mismas órdenes a un agente. Prueba: `npm run smoke:studio-editor`.
- **Rendimiento, hecho**: una ventana con fotogramas por segundo, milisegundos de gráfica y procesador, llamadas de dibujo, texturas y lo que cuesta cada capa del juego; por orden, `perf.measure` y `perf.layers`. Solo mide mientras está abierta. Se miró lo que se usa en R3F: `r3f-perf` (sin versión nueva desde 2024), `stats-gl`, `stats.js` y `PerformanceMonitor` de Drei. Miden lo mismo que esto (`renderer.info` y `EXT_disjoint_timer_query_webgl2`), pero pintan su propio recuadro y no dan datos a un agente. El inspector nuevo de Three.js es para WebGPU.
- **Girar con el botón central, hecho**: mientras gira se dibuja más basto, y fino al soltar. Va a unos 26 dibujos por segundo en desarrollo; el tope lo pone hacer un PNG cada vez, que quita la textura viva de E3.
- **Todo el juego se puede tocar en marcha, hecho** (pedido por el owner el 31-12-2026). Cada valor del contenido tiene una ruta (`scenes/pier/lighting/lights/moon/intensity`, `texts/es/door.look`): se busca, se cambia en vivo, se deshace, y lo que rompería el juego se rechaza con el validador del motor. `editor/content.ts` (puro) y `editor/live.ts`.
- **Paneles acoplados, hecho**: `panels/Workspace.tsx`, con pestañas a los dos lados y el juego libre en el centro; cualquiera se suelta como ventana. Escena, Capas, Contenido, Diálogos, Reproducir, Debug · Pieza, Asset, Pixelado, Rendimiento, Vista.
- **Asset, primera versión de E3 y E5**: visor con cada capa y su mapa de entorno, animaciones con su tira de fotogramas, y lápiz, goma, cubo, cuentagotas, línea y rectángulos. Las hojas de sprites se cortan solas al abrirlas. Lo que ya está en la sala se abre como pieza con ✎, en su sitio.
- **Pixelado**: todos los controles del taller, en desplegables, sacados de una sola lista (`editor/fields.ts`).
- **Fuera del navegador, hecho**: `pointclick edit <dirección>` y `pointclick mcp <dirección>` (`engine-cli`) dan las mismas órdenes. Adelanta la pieza 8 del [plan de agentes](ai-agents-plan.md).
- **El taller `/lab/pixel-character`, hecho**: es una aplicación con la misma barra y los mismos paneles; se pinta sobre lo que dibuja el modelo, se deshace, y acepta órdenes por su nombre, también por CLI y MCP. Los muebles están en `@pointclick-engine/engine-studio/panels`.
- **E1, hecho en lo que hacía falta**: un solo lienzo 3D dibuja todas las piezas y las copias comparten el modelo (se acabó el tope de 10); `batch` hace varias órdenes o ninguna; lo que se hace se guarda solo en el navegador (`editor/keeper.ts`, `editor/drafts.ts`).
- **E2, hecho**: selección múltiple, grupos (de un nivel), alinear, delante y detrás, copiar y pegar entre salas, renombrar. Falta: grupos dentro de grupos y opacidad.
- **Historial por pieza (de E4), hecho**: ventana Historial, volver a cualquier paso sin tocar las demás, nombres y variantes (`stage/history.ts`). Se guarda con la pieza. Falta: capas pintadas con ojo y opacidad.
- **Guardar en el proyecto (de E8), hecho**: Ctrl+S con `next dev`. Escribe `public/assets/studio/last-light/` (`game.json` y dibujos: lo que carga el juego) y `studio/last-light/` (para seguir otro día). **El código no se toca**: el juego lee `game.json` encima de su contenido (`withWork`). Los modelos de origen (`sources/`) y los historiales están en `.gitignore`: en otro ordenador, sin ellos, el editor se niega a guardar para no perder piezas. Prueba: `npm run smoke:studio-save`.
- **E3, hecho**: selección (rectángulo, lazo, varita; con Mayús se añade y con Alt se quita), mover, voltear, girar, copiar entre fotogramas y piezas, elipse y «recuperar lo de debajo». Lo que se mueve flota: no se lleva lo que pisa (`paint/easel.ts`, puro, con `paint/select.ts`). El editor y el taller usan el mismo.
- **E4, hecho**: capas pintadas con ojo, candado, opacidad y orden (`paint/layers.ts`). `Piece.paint` es ahora una lista de capas; lo guardado antes se abre como una sola. La opacidad mezcla colores donde hay algo debajo; donde no lo hay, un píxel nunca queda a medias.
- **E5, hecho en lo que hacía falta**: fotogramas repetidos, movidos, quitados o que duran más (`paint/timeline.ts`), papel cebolla, y archivos `.aseprite` que se abren y se guardan (`pixel/aseprite.ts`, `stage/toAseprite.ts`). Uno que no se ha redimensionado ni reordenado vuelve con sus capas y sus etiquetas, byte por byte si no se ha pintado nada. Falta: crear etiquetas en el editor, y leer capas de mosaicos. El formato se comprobó con otro lector (`ase-parser`), no con el propio Aseprite. Prueba: `npm run smoke:studio-pixels`.
- **E6, hecho** (1-1-2027): simetría, trazo sin escalones, pincel con trama, degradado de dos colores, contorno, cambiar un color por otro, y **capas de relieve**: se pinta hacia dónde mira cada parte y la luz de la sala la encuentra así (`paint/fine.ts`, puro). Falta: brillo propio y pinceles sacados de una selección.
- **E7, hecho** (1-1-2027): la sala entera se edita con el ratón (`editor/room.ts`, puro; `panels/RoomLayer.tsx`), y además **se crea**: salas, cosas, personajes, salidas, objetos, conversaciones y lo que pasa con cada cosa, sin escribir código (`editor/making.ts`, `editor/story.ts`, `editor/adventureCommands.ts`). El editor antiguo se quitó; `/editor` es ahora una aventura en blanco, y la de Backlog Town se abre en `/adventure?editor`. Su vista en 3D volvió con E9. Pruebas: `npm run smoke:studio-adventure`.
- **E8, hecho salvo publicar** (1-1-2027): las dos plantillas de `create-pointclick-game` traen el editor, que guarda en sus archivos con `pointclickStudio()` (`engine-studio/vite`) y no va en lo que se construye. Prueba: `npm run smoke:studio-template`. `engine-studio` ya no es privado: **hay que publicarlo en npm con los demás**, o la plantilla no se instala.
- **E9, hecho** (1-1-2027): vista 3D de cualquier sala (`editor/space.ts`, puro; `panels/spaceViewer.ts`, otro lienzo sobre la misma escena de three), modelos y cámara como contenido ([ADR-0029](../decisions/0029-volume-as-content.md)) y comprobaciones que andan la sala (`editor/reach.ts`). Prueba: `npm run smoke:studio-space`. Falta: que lo que se toca siga a su modelo, y convertir en contenido un decorado hecho con código.
- **E10, hecho** (1-1-2027): personajes 3D traídos desde el editor (`editor/cast.ts` y `castCommands.ts`, puros; `stage/gait.ts`; `panels/PeopleWindow.tsx`), como contenido ([ADR-0030](../decisions/0030-characters-as-content.md)). Prueba: `npm run smoke:studio-people`, con las figuras de `e2e/fixtures` (`make-figure.mjs`).
- **E11, hecho** (1-1-2027): lo que se toca sigue a su modelo (`GameSceneHotspot.model`, `editor/touches.ts`, puro). Solo lo usa el editor: al jugar no cambia nada.
- **E12, hecho** (1-1-2027): el editor juega la aventura solo y dice si se puede terminar (`explore/look.ts`, puro; `explore/worker.ts`, aparte de la página, con su propio motor; `editor/exploreCommands.ts`; `panels/EndingSection.tsx`). Prueba: `npm run smoke:studio-ending`, y en un juego de Vite, `smoke:studio-template`.
- **E13, hecho** (1-1-2027): el botón central gira también modelos, piezas y escena en 3D (`stage/turning.ts`), esquina para el tamaño, «Encoger al alejar», ventana «Vista previa» (`panels/PreviewPanel.tsx`) y modelos sueltos visibles en salas pintadas. Prueba: `smoke:studio-turn`.
- **E14, hecho** (2-1-2027): mesas de trabajo y mesa de dibujo (`editor/tables.ts`, `panels/TableBar.tsx`, `panels/DrawTable.tsx`, `Piece.paper` para los sprites en blanco). Lo que sigue está en [editor-workspaces.md](editor-workspaces.md). Prueba: `smoke:studio-tables`; las que miran todos los paneles empiezan en la mesa «Todo» (`e2e/every-panel.mjs`).
- **Queda**: grupos dentro de grupos, crear etiquetas de animación, capas de mosaicos de Aseprite, hacer personajes que andan desde el editor.

## La idea que lo sostiene

**Una sola lista de órdenes.** `packages/engine-studio/src/editor/commands.ts` dice todo lo que se puede hacer; el menú, los atajos y los agentes salen de ahí. Una función nueva se escribe una vez y la tienen los tres. Regla del plan: **nada se puede hacer con el ratón que no sea también una orden con nombre y datos JSON**.

## Lo que hay que cambiar por dentro

| Hoy | Problema | Pasa a ser |
|---|---|---|
| Una pieza es el dibujo y su sitio a la vez (`Piece`) | Duplicar abre el modelo otra vez, con su propio lienzo WebGL: el navegador aguanta unas 10 piezas | **Asset** (qué es y cómo se dibuja) y **pieza** (dónde está). Varias piezas usan el mismo asset; un solo lienzo dibuja todos |
| El dibujo sale de la receta y no se puede tocar | No hay dónde pintar | **Capas**: la receta debajo y lo pintado encima, por fotograma |
| Un único historial, con copias de toda la lista | No sirve para píxeles ni por objeto | **Operaciones** pequeñas y con nombre, que se guardan y se deshacen por asset |
| Cada cambio hace un PNG y un `blob:` nuevo | Al pintar, tarde y a tirones | **Textura viva**: solo se sube el trozo que cambia |
| Las piezas son una lista | Sin grupos | **Árbol** de la sala: grupos y piezas |

```
Proyecto
├─ Assets                         ├─ Salas
│  └─ butaca                      │  └─ sala de máquinas
│     ├─ origen (GLB, imagen…)    │     ├─ Grupo «salón»
│     ├─ receta (pixelado)        │     │  ├─ butaca  (→ asset butaca)
│     ├─ capas pintadas           │     │  └─ butaca 2 (→ asset butaca)
│     └─ historial                │     └─ farol
```

## Cómo se pinta sin perder el modelo

El asset se calcula siempre en este orden: **origen → receta → capas pintadas → ajustes → resultado** (color, normales y brillo propio). Así, cambiar la paleta no borra lo pintado.

El caso difícil: pintas la butaca y luego la giras. Lo pintado ya no cae en su sitio. Propuesta: lo pintado pertenece al ángulo, tamaño y fotograma en que se hizo; al cambiarlos, el editor avisa y ofrece **volver**, **llevarlo tal cual** o **convertir en dibujo** (se suelta del modelo y ya es solo píxeles).

Al pintar sobre algo que reacciona a la luz, el píxel nuevo toma la normal de sus vecinos. También se podrán pintar las normales a mano, viendo la luz cambiar.

## Fases

| # | Fase | Qué trae | Tamaño | Hecho cuando |
|---|---|---|---|---|
| **E0** | Barra y debug | Lo de arriba | Hecho | — |
| **E1** | **Cimientos** | Separar asset y pieza; operaciones con nombre; un solo lienzo para dibujar; guardado automático en el navegador. No cambia nada a la vista | Grande | 60 piezas en una sala sin perder fluidez; al recargar, todo sigue ahí; los ZIP de hoy se abren igual |
| **E2** | **Árbol de la sala** | Grupos, selección múltiple, duplicar, orden, alinear, renombrar, opacidad, copiar y pegar entre salas | Mediano | Se agrupa, se mueve, se duplica y se deshace un grupo, con ratón y con órdenes |
| **E3** | **Editor de píxeles, base** | Se abre un asset en su lienzo ampliado, con la sala al lado cambiando en vivo. Lápiz, goma, cubo, cuentagotas, línea, rectángulo, elipse, selección (rectángulo, lazo, varita), mover; paleta de la sala y propia | Grande | Se pinta un parche en la butaca y se ve en la sala mientras se dibuja, sin saltos |
| **E4** | **Capas e historial por asset** | Capas pintadas con ojo, bloqueo y opacidad; ventana Historial de cada asset: volver a cualquier punto, ponerle nombre y sacar una variante | Mediano | Dos assets se deshacen por separado; una variante no toca al original |
| **E5** | **Animación** | Línea de tiempo, fotogramas, papel cebolla, etiquetas de animación, duración por fotograma; abrir y guardar `.aseprite` | Grande | Una hoja de Aseprite va y vuelve sin perder capas ni etiquetas |
| **E6** | **Herramientas finas** | Simetría, trazo sin escalones, pinceles, degradado con trama, sustituir color, contorno, pintar normales y brillo propio | Mediano | Cada una con su orden y su prueba |
| **E7** | **La sala entera** | Lo que ya tiene el juego entra en el árbol: planos, luces, zonas que se tocan, suelo, salidas. Aquí se junta con el editor de escenas de `/editor` (fase 21), en vez de tener dos | Grande | Se mueve una luz de La última luz y se guarda en su contenido |
| **E8** | **Parte del motor** | Guardar en el proyecto (servidor de desarrollo), incluirlo en `create-pointclick-game`, documentación y publicar el paquete | Mediano | Un juego nuevo abre `?editor` recién creado y guarda en sus archivos |

Orden recomendado: **E1 → E2 → E3 → E4**, y ahí parar a probarlo. E1 no se ve, pero sin ella E2 y E4 habría que hacerlas dos veces. `ply2d` (BACKLOG, M6) entraría como otro tipo de origen de un asset, después de E1.

## Para los agentes de IA

Lo que necesita alguien que no ve la pantalla ni mueve un ratón:

| Necesidad | Cómo |
|---|---|
| Saber qué puede hacer | `commands()`: cada orden, qué datos lleva y si se puede ahora (hecho). En E1, con su JSON Schema |
| Ver | `snapshot()` con dónde está todo, y `compare()` (hecho) |
| **Leer píxeles sin imagen** | Hecho: `assets.read { id, frame }` devuelve la zona como texto, un carácter por píxel y su paleta. Un modelo de lenguaje la entiende y la puede devolver corregida |
| **Pintar sin ratón** | Hecho: `assets.paint` con ese mismo texto, o con una lista de píxeles |
| Probar sin miedo | E1: `batch([...])`, todo o nada y un solo paso al deshacer; `{ dry: true }` dice qué pasaría |
| Trabajar a la vez que una persona | E4: cada operación lleva su autor. Se ve en el historial y se puede deshacer solo lo del agente |
| Sin navegador | El dibujo es puro (sin DOM): con E3, `engine-cli` podrá pintar y exportar imágenes y hojas. Los modelos 3D siguen necesitando WebGL |

## Dónde va cada cosa

- `engine-studio/src/document/` (E1): proyecto, assets, árbol y operaciones. **Puro**: ni React ni Three.js.
- `engine-studio/src/paint/` (E3): herramientas y selección sobre matrices de píxeles. Puro.
- `engine-studio/src/editor/`: órdenes, atajos y la API. `src/panels/`: ventanas, que solo presentan.
- `engine-renderer-r3f`: textura viva para `setPoses`. Nada más: el renderer no sabe qué es un editor, y quien juega no descarga nada.
- El núcleo no cambia.

## Riesgos

| Riesgo | Qué se hace |
|---|---|
| **Rehacer Aseprite entero** | No es el objetivo. E3 trae lo justo para retocar; quien quiera más, abre el `.aseprite` y lo trae de vuelta (E5) |
| **Lo pintado y el modelo se pelean** | La regla de arriba, con prueba propia, antes de escribir la primera herramienta |
| **La memoria del historial** | Se guardan trozos de 16 × 16 que cambian, no imágenes enteras, con tope por asset |
| **Atajos que chocan con el navegador o con el juego** | El editor los coge antes que el juego; una prueba impide que dos órdenes compartan tecla (hecho) |
| **Dos editores a la vez** (`?editor` y `/editor`) | Se congela `/editor` hasta E7, que los une |
| **Pantallas pequeñas** | El editor es para ordenador. En el móvil, solo ver |
| **Licencias** | Aseprite no es software libre: se copia la forma de trabajar, nunca su código ni sus iconos. El formato `.aseprite` está documentado y se puede leer |

## Lo que decide el owner

1. ~~Empezar por los cimientos~~: hecho el 31-12-2026.
2. ~~Guardar en el proyecto~~: hecho el 31-12-2026, con guardado automático en el navegador, servidor de desarrollo y ZIP.
3. ~~Color de los assets que reaccionan a la luz~~: decidido el 31-12-2026. Los de la sala de entrada, y se pueden quitar por pieza («Colores de la sala»).
4. ~~`?studio`~~: quitado el 31-12-2026. Esa dirección abre el editor.
