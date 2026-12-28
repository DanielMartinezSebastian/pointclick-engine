# Fase 26: lo que comparten las aventuras, al motor

**Estado**: active (pedido del owner, 28-12-2026); hechas las tareas 01 y 02
**Objetivo**: que una tercera aventura clásica se haga con contenido y aspecto propios, sin volver a escribir pantalla, zoom, menús, guardado ni textos.
**Owner**: Daniel Martínez Sebastián
**Duración estimada**: por entregas, cada una útil y publicable por separado

## Por qué

*Beneath a Steel Sky* y *Flight of the Amazon Queen* son dos juegos distintos sobre el mismo motor. Lo que los dos han tenido que escribir es
trabajo del motor. Y sale caro: el salto de imagen al hacer zoom con dos dedos se arregló en BASS y **volvió a aparecer en Queen**, porque
cada uno coloca el lienzo a su manera (`05018c12`).

La regla para decidir: **dos juegos lo necesitan, al motor; uno solo, se queda en su demo**. El motor pone el comportamiento y el juego, el
aspecto.

## Qué se repite

| # | Qué | En BASS | En Queen | Destino |
|---|---|---|---|---|
| 1 | **Ventana de pixel art**: lienzo fijo ampliado de una pieza, zoom, arrastre, rueda, seguir a quien habla | `BassRef.tsx` | `GameScreen.tsx` | **hecho**: `usePixelStage` |
| 2 | **Paso entre salas**: corte seco o fundido, tapando también los textos | `holdFrame` | `veils()`, propio | **hecho**: `act.changeScene` con `transition`; el telón es estado del core |
| 3 | **La letra del juego**: glifos, partir líneas, borde, no salirse de la vista, píxeles enteros | `bassText.ts`, `BassLabel.tsx` | `GameText.tsx`, `PanelText.tsx` | renderer: `<BitmapText>`; el formato, core |
| 4 | **Guardado**: ranuras, automático, partida rota o de otra versión | `createSaveSlots` | `saves.ts`, propio | core: que `createSaveSlots` sirva también a Queen |
| 5 | **Preferencias**: leer, validar, guardar y avisar | `bassSettings.ts` | `preferences.ts` | core: `createPreferences(esquema, almacén)` |
| 6 | **Menús**: capas, foco, teclado, ranuras, apartarse para ver el fondo | `components/game-menu` | el mismo | paquete nuevo, `engine-ui` |
| 7 | **Marcos y pantallas antiguas** | `components/monitor`, `screen-effect` | los mismos | `engine-ui` |
| 8 | **Puntero del juego**, que se esconde con el dedo | `BassCursor.tsx` | `QueenCursor.tsx` | `engine-ui` |
| 9 | **Pantalla completa** | dentro de `BassRef.tsx` | `fullscreen.ts` | renderer: `useFullscreen` |
| 10 | **Vista entera o llena**, y cuál toca en cada pantalla | `fillView`, `mobile` | `useFill` | renderer: junto a `usePixelStage` |
| 11 | **Escenas dirigidas**: varias figuras a la vez, saltar sin perder el resultado | `sky/runtime.ts` | `director.ts`, `troupe.ts` | core, **al final** (ver riesgos) |
| 12 | **Portada viva**: alguien pasea y hace cosas sin partida | `bass-opening/title.ts` | `queen/title.ts` | core la rutina; renderer el dibujo |

Solo en Queen por ahora, así que esperan a un segundo caso: colores que rotan (agua, fuego) y listas de melodías.

Ya compartido y en uso: `createPixelCamera`, `useTouchMouseButtons`, voces, volúmenes, paquetes de imágenes y guiones.

## Orden

Primero lo que más fallos ha dado y menos API nueva pide.

| Entrega | Contenido | Por qué aquí |
|---|---|---|
| **A** | 1, 2, 9, 10: la ventana del juego | Ahí han salido los fallos repetidos: cierra la familia entera de errores de zoom y de cortes |
| **B** | 3: `<BitmapText>` | Cambia cómo se lee cada letra; partir, centrar y ajustar al píxel es lo mismo |
| **C** | 4, 5: guardado y preferencias | Solo core: se prueba sin navegador |
| **D** | 6, 7, 8: `engine-ui` | Paquete nuevo; el aspecto sigue entrando por variables CSS, como hoy |
| **E** | 12 | Pequeña y suelta |
| **F** | 11 | La más valiosa y la más arriesgada |

## Resultado esperado

- Las dos demos usan las piezas nuevas y se borra la copia de cada una: menos líneas en `app/demos`, no más.
- Cada pieza llega con la prueba del fallo que la motivó. La primera: pellizco sin fotogramas oscuros ni descuadres, en los dos juegos.
- Una demo mínima (una sala, un personaje, menú y guardado) en menos de 150 líneas, como prueba de que el reparto es bueno.

## Riesgos

- **Generalizar de más.** Cada pieza se saca de las dos demos y se prueba en las dos antes de darla por buena.
- **La 11 no es la misma idea dos veces.** BASS da a cada personaje su propio programa y Queen dirige las escenas paso a paso. Primero, una
  comparación por escrito; quizá solo compartan el reloj, los avisos y el saltar.
- **API pública.** Es añadir, no rompe nada; pero lo que se publique en npm hay que mantenerlo.
- **Estado global** (L1 del [BACKLOG](../../BACKLOG.md)): las piezas nuevas reciben el motor por parámetro, sin tomarlo de un global.

## Tareas

Se escriben al activar cada entrega; el orden, en [tracking.md](tracking.md). La primera, [01 — la ventana del juego](tasks/01-pixel-stage.md), está hecha.
