# Phase 21 — Tracking

> Marca `[x]` solo con Success Criteria validados. Diseño: [ADR-0018](../../decisions/0018-scene-editor.md).
> Antes de empezar: decisiones del owner del [README](README.md) (guardar al repo, mínimo viable, atajos, migración).

## Semana 0 — Base del motor (revisión 2026-12-22)

- [x] [00a-scene-projection](tasks/00a-scene-projection.md) — opus — _escenas idénticas byte a byte; core 868, renderer 288, demo 193; smokes tuner 11, planes 9, lighting 7, flashlight 15, mask-editor 7_ — proyección de cámara única en el core
- [x] [00b-authoring-kit](tasks/00b-authoring-kit.md) — opus — _`sceneAuthoring` en el core; `layout.ts` solo reexporta; escenas idénticas byte a byte; core 872, renderer 288, demo 193_ — conversores de autor en el core
- [x] [00c-pixel-author-space](tasks/00c-pixel-author-space.md) — opus — _`sceneSpace` y ADR-0019: el formato de autor (píxeles) lo usan el JSON y las herramientas; `GameSceneConfig` sigue en mundo. 42 idas y vueltas de la aventura; la escena de ejemplo pasa a la 03. Core 876, renderer 288, demo 235_ — posiciones en píxeles del fondo + fila del suelo
- [ ] [00d-deterministic-clock](tasks/00d-deterministic-clock.md) — opus — _en curso en la rama `wip/21-00d-deterministic-clock` (1557704): paso fijo, física manual, reloj del runtime y congelación funcionan (dos capturas congeladas difieren en 1 px); sin fusionar porque `smoke-flashlight-adventure` baja de 12 a 10 y no se aísla con un solo archivo; las esperas de `smoke-adventure` son en tiempo real y hay que pasarlas a tiempo de juego_ — reloj fijo y semillas para pruebas y capturas

Evaluación del editor y lo que falta: [editor-review.md](editor-review.md).

## Semana 1 — Modelo y datos

- [x] [01-scene-document](tasks/01-scene-document.md) — opus — _`editor-model/sceneDoc.ts`: lógica (`when`, `visibleWhen`, verbos, `blocked`, `dialogueId`, `onEnter`, música) siempre de la escena; paredes y atmósfera con id por posición; ida y vuelta de las seis escenas, también por JSON; demo 245_ — documento de escena puro, ida y vuelta de las seis escenas
- [x] [02-commands-undo](tasks/02-commands-undo.md) — opus — _`commands.ts`, `history.ts`, `selection.ts`: todo comando es «valor de una ruta, antes y después», copia solo la ruta y conserva el orden de las claves al deshacer; 30 movimientos de un arrastre = 1 paso; probado con el documento congelado; demo 264_ — comandos reversibles, selección, deshacer/rehacer
- [x] [03-layout-json](tasks/03-layout-json.md) — opus — _las seis escenas en `layout/<id>.json` + `SceneLogic` por id en `scenes.ts`; escenas idénticas a antes (instantánea canónica); el JSON guarda mundo (nota en ADR-0018); la luz de `lighting/mine.json` va en el JSON de la mina (el archivo queda como preajuste de linterna y superficie); `mine.ts` y `town-v6.ts` retirados; `validateLayout` con `layout-orphan-logic` en el modelo del editor (el core no ve la división). Demo 268; smokes de afinador, publicación, linterna en la aventura (12/12), plaza y capas verdes; `smoke-adventure` falla igual con y sin el cambio (salidas que dependen del ritmo de fotogramas: 19/20 a 21/26)_ — JSON de colocación por escena
- [x] [04-dev-save-route](tasks/04-dev-save-route.md) — opus — _`GET`/`PUT /api/editor/layout/<id>` (`app/api/editor/layoutStore.ts`): 404 fuera de desarrollo, solo escenas conocidas dentro de `layout/`, valida con `validateContent` (la escena puesta en el contenido entero) y `validateLayout`, 409 si el archivo cambió desde su hash, escritura atómica; formato `formatLayout` (orden del documento, no claves ordenadas: así el primer guardado no reordena los archivos). Probado contra `next dev`: leer y guardar sin cambios deja el archivo igual byte a byte_ — guardar en disco solo en desarrollo

## Semana 2 — Interfaz

- [x] [05-editor-shell](tasks/05-editor-shell.md) — opus — _`/editor`: barra (escena, Editar/Jugar, deshacer/rehacer con su etiqueta, calidad, paneles, guardado ●/✓/⚠), jerarquía, vistas (fondo de marcador hasta 21.08), inspector (posición editable en mundo y su píxel del fondo; el resto, datos de solo lectura) y consola; divisores con ratón y flechas, tamaños y escena en `localStorage`; atajos en `editor-model/keymap.ts`; estado en `editorState.ts` (reductor puro). Guardar no recarga la escena (Fast Refresh). `smoke:editor` 10/10 (1440×900 y 1920×1080 sin desbordes, guardado con restauración del JSON); demo 282_ — armazón: barra, paneles, consola
- [x] [06-outliner](tasks/06-outliner.md) — opus — _búsqueda, ojo (oculta en las vistas sin tocar el documento) y candado (no se selecciona ni arrastra en las vistas) por elemento y por grupo, guardados por escena en este navegador_ — jerarquía con visibilidad, bloqueo y búsqueda
- [x] [07-inspector](tasks/07-inspector.md) — opus — _un control por propiedad generado a partir del valor (número con deslizador si tiene rango, color, lista cerrada, casilla, vector, objetos y listas anidados) y de `editor-model/properties.ts`; propiedades opcionales por tipo para añadir y quitar; el id no se edita (une el JSON con su lógica). Sin JSON Schema todavía (BACKLOG L4); los polígonos se ven como resumen hasta la 11_ — inspector generado

## Semana 3 — Vistas

- [x] [08-game-viewport](tasks/08-game-viewport.md) — opus — _la escena del documento pintada por el motor (luz, planos, sombras) con la cámara quieta en el encuadre de autor; marcadores arrastrables de todo lo que tiene posición (cuerpos e ítems por el suelo, salidas y muros por su base, luces a su profundidad); lo seleccionado enseña su caja, alcance, máscara, zona transitable o rectángulo; flags de la historia para ver cada estado. Su propio `Suspense`: sin él la suspensión del canvas remontaba el editor y perdía el contexto WebGL_ — vista de juego con marcadores
- [ ] [09-3d-viewports](tasks/09-3d-viewports.md) — opus — _en curso: vista 3D en perspectiva (fondo sobre suelo y pared, planos como cartones, zona transitable, cámara del juego, todo lo colocable; clic selecciona) junto a la de juego o sola. Faltan planta y alzado y las 4 vistas_ — perspectiva, planta y alzado; 1, 2 o 4 vistas
- [ ] [10-transform-gizmo](tasks/10-transform-gizmo.md) — opus — _en curso: flechas X/Y/Z en la 3D; en la vista de juego, herramientas Seleccionar (Q, recuadro) y Mover (W/G), mover varios en un paso, flechas 1/10 px. Faltan restringir a un eje (X/Y/Z), imán y zoom/paneo (ver [evaluación](editor-review.md))_ — mover con flechas y con teclado; ejes e imán
- [x] [11-polygon-tool](tasks/11-polygon-tool.md) — opus — _vértices de la zona transitable y sus huecos, máscaras y siluetas de planos, máscara y pie de las paredes de sombra: arrastrar, doble clic añade, clic derecho quita; un arrastre, un paso. Las salidas siguen siendo cajas (tiradores de tamaño en la evaluación)_ — zona transitable, máscaras, siluetas, paredes

## Semana 4 — Herramientas

- [ ] [12-play-mode](tasks/12-play-mode.md) — sonnet — Jugar/Parar sin perder la edición
- [ ] [13-story-state](tasks/13-story-state.md) — sonnet — flags e inventario de prueba, preajustes
- [ ] [14-validation-console](tasks/14-validation-console.md) — sonnet — validación en vivo con clic al elemento
- [ ] [15-assets-panel](tasks/15-assets-panel.md) — opus — _en curso: «Añadir» con 13 plantillas (luces, partículas, planos, capas, muros, paredes de sombra, atmósfera, hotspots, salidas, ítems, NPCs), duplicar y borrar (bloqueado con lógica en scenes.ts). Falta el navegador de recursos con miniaturas_ — recursos con arrastrar y soltar
- [ ] [16-save-export](tasks/16-save-export.md) — sonnet — guardar, borrador, vista previa en `/adventure`, exportar

## Semana 5 — Cierre

- [ ] [17-keymap-help](tasks/17-keymap-help.md) — haiku — atajos Blender + Unity y panel de ayuda
- [ ] [18-retire-labs](tasks/18-retire-labs.md) — sonnet — el afinador y el editor de máscaras llevan al editor
- [ ] [19-performance](tasks/19-performance.md) — sonnet — cuatro vistas fluidas; informe de fps
- [ ] [20-smoke-docs](tasks/20-smoke-docs.md) — sonnet — smoke de extremo a extremo y guía de uso
