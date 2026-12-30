# Puntero, cursores personalizados y ratón/táctil (30-12-2026)

Petición del owner: en La última luz, al explorar con el ratón, el nombre del objeto debe **seguir al ratón** (hoy se coloca encima de la caja del hotspot) y se podría reutilizar el cursor flecha de Queen. Antes de hacerlo, saber si los cursores se hicieron con el motor. Solo investigación; no se ha tocado código.

## Qué hay hoy

| Demo | Cursor | Quién detecta el objeto bajo el puntero | Etiqueta |
|---|---|---|---|
| Queen | `QueenCursor` = `<GameCursor className=…/>` de `engine-ui` (PNG `public/assets/demos/queen/ui/cursor.png`, CSS `.cursor`, `cursor:none` con `pointer:fine`) | no hay etiqueta bajo el puntero | — |
| BASS | `BassCursor` (`GameCursor` para el marco) + `BassOverlay`, que pinta el cursor dentro de la escena (`CURSORS`, 22×22 en base64, con punta `hot`) | `hoverAt` en `bassUi.tsx` (cajas de `BASS_HOVER` + NPCs), con estado propio `pointer/touch/magnifier` | junto al puntero, voltea según el lado |
| /adventure | `AdventureCursor`: CSS `cursor:` con `image-set` y rayo de `three` contra las cajas de `useVisibleHotspots` | rayo propio una vez por fotograma | no tiene |
| La última luz | ninguno propio (cursor del sistema, `pointer` sobre el hotspot) | `point()` en `LastLight.tsx:152`: pasa el puntero a celdas y busca en `spots` (cajas proyectadas) | `.pointed`, colocada en el centro **superior** de la caja (`LastLight.tsx:176`) |

## ¿Se hizo con el motor?

**A medias.** Lo agnóstico y reutilizable es poco:
- `GameCursor` (engine-ui) es el único cursor compartido: sigue al ratón por toda la página, se oculta con el dedo y no interfiere. Solo dibuja; **no sabe de hotspots, ni de estados** (normal/mirar/salida), ni de punta (`hot`: usa `margin` negativo en CSS en Queen).
- Queen y BASS usan `GameCursor` bien. No hay nada «raro» en ellos, pero BASS **duplica** el cursor: uno de página (`GameCursor`) y otro pintado dentro de la escena.
- **El hover no está en el core.** Cada demo reimplementa «qué hay bajo el puntero»: BASS (`hoverAt`), /adventure (rayo), La última luz (`spots.find`). El renderer no emite «el puntero pasa sobre el hotspot X» (lo dice el propio comentario de `AdventureCursor`). `SceneGround` tiene `onHoverWorld(x, z)`, pero solo para el suelo.
- Tres estados de puntero (`mouse`, `touch`, mira del táctil) viven en cada demo: BASS `state.touch/magnifier`, La última luz `if (e.pointerType === "touch") return`, `GameCursor` filtra `pointerType !== "mouse"`. En el renderer, `useTouchMouseButtons` y `touchAim` convierten el tacto en eventos de ratón sintéticos (`pointerType:"mouse"`, ver `touchAim.ts:50`, `useTouchMouseButtons.ts:129`), y por eso `GameCursor` descarta los que no son `isTrusted`.

## Propuesta para dejarlo en el core

1. **`pointerTarget` en el core** (agnóstico): dado el punto en coordenadas de escena, devuelve el hotspot, NPC o salida bajo él (reutiliza el cálculo de cajas que ya hace `useVisibleHotspots`). Sin React ni `window`: `(scene, point, context) → { id, label, kind } | null`. Con él, BASS, Last Light y /adventure dejan de tener su propio `hoverAt/spots/rayo`.
2. **Un hook en el renderer** (`usePointerTarget`) que lo alimenta con el puntero ya normalizado (ratón y tacto) y emite el estado: `{ pointer: [x,y] | null, target, mode: "mouse" | "touch" | "aim" }`.
3. **`GameCursor` con estados**: aceptar `state` (`normal | look | exit-left…`) y `hotspot` (punta) en vez de solo CSS, y exponer `pointer` para que las demos coloquen la etiqueta.
4. **Etiqueta que sigue al ratón** (`PointerLabel` en engine-ui): junto al puntero, volteada al borde como la de BASS (`bassUi.tsx:394`), y en táctil sale al tocar y se va sola. Un solo componente para BASS, Queen y Last Light.
5. **Unificar ratón y táctil**: una sola máquina de entrada (`mouse | touch | aim`) en el renderer; los eventos sintéticos de `touchAim` pasan a ser el único camino, y las demos dejan de comprobar `pointerType` a mano.

## Hacer ya, sin esperar al core (para La última luz)

- Cambiar `.pointed` para que siga al puntero: guardar `[clientX, clientY]` en `point()` (ya recibe el evento), colocar la etiqueta a ~12 px a la derecha y encima, y voltear al borde.
- Usar el cursor de Queen: `<GameCursor className={own.cursor} />` con `cursor.png` copiado (o referenciado) y el CSS de `queen.module.css:103-106`, con `@media (pointer: fine) { cursor:none }` y la variante «mirar» sobre `[data-pointing]`.
- Ojo: La última luz tiene el `names` (modo de ver todos los nombres) y el táctil (`PhoneControls`); la etiqueta al puntero solo debe aplicar con ratón.

## Riesgos

- Cambiar el contrato del hover toca BASS (`BassOverlay`), que es el juego con más pruebas: hacerlo después de Last Light y con `smoke-bass-*`.
- La punta del cursor de Queen está definida solo en CSS (`margin: -py 0 0 -px`); al pasar a estados necesita `hot` explícito, como `CURSORS` de BASS.
