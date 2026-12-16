# Cola de generación — Claude escribe, Codex ejecuta

Canal de trabajo entre Claude (orquesta y revisa) y Codex (genera imágenes con `imagegen`). Reglas de Codex en [CODEX.md](CODEX.md), estilo en [style.md](style.md).

## Cómo funciona

1. **Claude** añade pedidos al final de "Pedidos" con estado `[ ]` y no edita los informes de Codex.
2. **Codex** ejecuta en orden **todos** los pedidos en `[ ]`, de uno en uno. Por cada uno:
   - lo pasa a `[~]` antes de empezar;
   - genera y guarda las imágenes;
   - rellena su bloque **Informe de Codex**;
   - lo pasa a `[x]`, o a `[!]` si falla, explicando por qué en el informe.
   
   Se salta los pedidos que no estén en `[ ]`. Cuando no quedan pendientes, se para.
3. **Claude** revisa las imágenes, rellena **Revisión de Claude** y pasa el pedido a `[✓]` (aprobado) o `[↻]` (repetir). Si hay que repetir, añade un pedido nuevo con lo que cambia; nunca reabre el antiguo.

| Estado | Significa | Quién lo pone |
|---|---|---|
| `[ ]` | Pendiente: Codex debe ejecutarlo | Claude |
| `[-]` | Bloqueado: no ejecutar todavía | Claude |
| `[~]` | En curso | Codex |
| `[x]` | Generado, pendiente de revisión | Codex |
| `[!]` | Falló | Codex |
| `[✓]` | Aprobado | Claude |
| `[↻]` | Rechazado, hay un pedido nuevo que lo sustituye | Claude |

## Estado del piloto (tarea 06)

- [x] `bg-room` aprobado (v2) → desbloquea Q-002, Q-003 y Q-004
- [x] `bg-town` aprobado (v3)
- [x] hoja de ítems aprobada (v2)
- [x] NPC importado aprobado (v4, Q-005)
- [x] hoja de contacto del piloto aprobada por el owner (2026-12-14) → desbloquea las tareas 07 y 08

## Producción (tareas 07 y 08)

Calidad de "primera versión jugable": el pulido final se hará tras probar la demo. Dos variantes por fondo.

---

## Pedidos

### Q-001 · bg-room · [✓]

- **Prompt**: [prompts/bg-room.md](prompts/bg-room.md)
- **Variantes**: 3
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png`
- **Salida**: `raw/bg-room/vN.png`
- **Notas**: primera pieza del juego; marca el estilo de todo lo demás. Prioriza que el pixel art sea limpio y regular.

**Informe de Codex**
- Archivos: `raw/bg-room/v1.png`, `raw/bg-room/v2.png`, `raw/bg-room/v3.png`. Tres llamadas independientes con image_gen integrado, sin transparencia; imágenes inspeccionadas antes de copiarlas.
- Prompt final: idéntico en las tres llamadas; bloque de estilo seguido de la sección Prompt, sustituyendo su marcador por el bloque real. Referencia david_idle.png usada solo para estilo y escala.
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> Camera (backgrounds only): frontal view, slightly high angle, like a classic adventure game room. Back wall occupies the upper third; walkable floor goes from about 55% of the image height down to the bottom edge and is clear of obstacles in the center. 16:9 landscape.
> 
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> Scene: the bedroom of a teenage gamer, the tutorial level of the demo — the first level ever made and the most polished one... almost. Accent: teal walls and warm wood. Cozy, evening light from a desk lamp and a window.
> 
> Must be clearly visible:
> - LEFT: a wooden desk with a retro beige computer. Its screen shows a red error log (a few red lines, no readable text needed except a tiny "42").
> - RIGHT: a single bed with a pillow; a large stone semicolon peeks out from under the pillow.
> - BACK WALL, CENTER: the door. It is NOT a real door: a flat painted texture on the wall, no knob, no frame depth, slightly blurry and low-resolution compared with everything else, as if someone forgot to model it.
> - Broken-demo details (2, subtle): one upper corner of the ceiling rendered as green wireframe; a sticky note "TODO: DOOR" next to the door.
> - Floor: wooden planks, a rug in the center, open walkable space in the middle and foreground.
> 
> Avoid: characters, extra doors, clutter in the center of the floor.
- Desviaciones: sin reformulaciones ni requisitos añadidos al prompt. v1 y v3 incluyen además un elemento magenta/negro de textura ausente (tres detalles de demo en lugar de los dos concretos del pedido). v2 conserva los dos detalles pedidos. En las tres imágenes la pared trasera ocupa más del tercio superior indicado por el bloque de estilo; el suelo comienza aproximadamente al 60 % de altura. La puerta pintada tiene un borde visual marcado, aunque difuminado y sin pomo. No aparecen personas, no faltan los elementos obligatorios y los textos visibles "42" y "TODO: DOOR" son correctos. No se han aplicado correcciones ni reescalado; la coincidencia exacta de tamaño de píxel con David queda pendiente de revisión de Claude.

**Revisión de Claude**
- **Aprobada v2** → `raw/bg-room/v2.png` es la segunda ancla de estilo. Motivos: la puerta se lee como textura plana sin terminar (bordes borrosos, sin pomo), el punto y coma de piedra se ve claro bajo la almohada, el "42" y la nota "TODO: DOOR" se leen bien y no hay más detalles de demo rota de la cuenta. El suelo libre en el centro y el píxel son limpios a tamaño real.
- v1 y v3 son igual de buenas de estilo, pero el magenta de más y la silla en mitad del suelo (v1) restan.
- La cámara está más cerca que en la habitación antigua y el suelo empieza al ~60 %. Se acepta, y desde ahora es la cámara de referencia para todas las escenas.
- Probado `--pixel 3` en el postproceso: emborrona. Se usa la imagen tal cual.

### Q-002 · bg-town · [✓]

- **Prompt**: [prompts/bg-town.md](prompts/bg-town.md)
- **Variantes**: 3
- **Referencias**: `david_idle.png` + `apps/web-demo/assets-src/generated/raw/bg-room/v2.png` (bg-room aprobado: misma cámara, misma línea de suelo al ~60 %, misma escala de mobiliario)
- **Salida**: `raw/bg-town/vN.png`
- **Notas**: misma cámara que la habitación.

**Informe de Codex**
- Archivos: `raw/bg-town/v1.png`, `raw/bg-town/v2.png`, `raw/bg-town/v3.png`. Tres llamadas independientes con image_gen integrado; sin transparencia ni postproceso; inspeccionadas antes de guardar.
- Prompt final: idéntico en las tres variantes. Bloque de estilo + sección Prompt de prompts/bg-town.md; las dos imágenes adjuntas son referencias de estilo, no objetivos de edición.
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> Camera (backgrounds only): frontal view, slightly high angle, like a classic adventure game room. Back wall occupies the upper third; walkable floor goes from about 55% of the image height down to the bottom edge and is clear of obstacles in the center. 16:9 landscape.
> 
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> Scene: "test_town", a small village square built by copy-pasting the same asset. Must look like the same game and same camera as the attached room background. Accent: amber late-afternoon light.
> 
> Must be clearly visible:
> - BACKGROUND: three IDENTICAL little houses in a row (exact copies, same windows, same chimney smoke).
> - BOTTOM LEFT: the front door of David's house (exit back to the room).
> - LEFT: a mine entrance in a stone arch with wooden beams, closed by a heavy door; above it a sign reading "403 FORBIDDEN"; beside it a small numeric keypad.
> - RIGHT: a wooden gate crossed with yellow-and-black tape reading "WIP" (exit to the engine room).
> - CENTER-RIGHT: an open cobblestone area with a worn circular path of footprints on the ground, as if someone walked in the same circle forever.
> - Broken-demo details (2–3): one tree with a magenta-and-black checkerboard "missing texture" canopy; a painted "SPAWN" marker on the ground; one floating grey PLACEHOLDER crate.
> 
> Avoid: characters, a watermark, any signage other than "403 FORBIDDEN", "WIP" and "SPAWN".
- Desviaciones: sin reformulaciones ni requisitos añadidos. v1: añade wireframe verde en la esquina superior derecha (cuarto detalle de demo); la caja lleva PLACEHOLDER pese a la restricción final de rótulos del prompt. Suelo desde ~48 %, cámara más abierta que la habitación. Casas muy similares, con pequeñas diferencias de vegetación y humo. v2: wireframe verde adicional (cuarto detalle); PLACEHOLDER visible; suelo desde ~47 %, cámara más abierta que la referencia. Casas casi idénticas, pequeñas diferencias de textura. v3: solo los tres detalles pedidos; PLACEHOLDER visible pese a la restricción final de rótulos. Suelo desde ~43 %, cámara más abierta que la referencia. Casas casi idénticas con variaciones menores de textura. No hay personajes; se ven la mina y su teclado, puerta inferior izquierda, barrera WIP, árbol, SPAWN, caja flotante y círculo de huellas; los textos son legibles. El prompt contiene la tensión entre la caja PLACEHOLDER y la exclusión de rótulos distintos de 403 FORBIDDEN/WIP/SPAWN; se ha enviado tal cual.

**Revisión de Claude**
- **Aprobada v3** → `raw/bg-town/v3.png` pasa a ser referencia de estilo para los fondos siguientes. Motivos: solo los detalles pedidos, las tres casas son copias exactas (el chiste se lee), la mina con "403 FORBIDDEN" y el teclado, el portón WIP y la casa de David se reconocen sin explicación, y el círculo de huellas deja un sitio claro para el glitch.
- v1 y v2 repiten el wireframe verde en la misma esquina que la habitación, y ya parece un sello. El SPAWN cian de v2 era mejor idea: se probará en otra escena.
- La cámara es más abierta que en la habitación (suelo desde ~43 %). Se acepta: un exterior pide más profundidad, y David está a buena escala respecto a las casas.
- La contradicción del prompt (PLACEHOLDER frente a "no other signage") era mía; se corrige en los prompts siguientes. La caja flotante está en el suelo transitable: la geometría le pondrá un muro.

### Q-003 · items-sheet · [✓]

- **Prompt**: [prompts/items-sheet.md](prompts/items-sheet.md)
- **Variantes**: 2
- **Referencias**: `david_idle.png` + `apps/web-demo/assets-src/generated/raw/bg-room/v2.png` (bg-room aprobado)
- **Salida**: `raw/items-sheet/vN.png` (fondo transparente)
- **Notas**: rejilla estricta 5×2; los textos deben salir bien escritos.

**Informe de Codex**
- Archivos: `raw/items-sheet/v1.png`, `raw/items-sheet/v2.png`. Dos llamadas independientes con image_gen integrado; transparencia solicitada y conservada (PNG ARGB, alfa 0 en esquina); 1774×887 ambas. Inspeccionadas antes de guardar, sin postproceso.
- Prompt final: idéntico en ambas variantes; bloque de estilo sin párrafo de cámara, conforme al marcador del pedido, seguido de la sección Prompt. Referencias David y habitación v2 solo de estilo.
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> An inventory icon sheet: 10 game items on a transparent background, arranged in a strict 5-column × 2-row grid, each item centered in its cell with generous padding, same top-left light, same dark outline, same pixel size. Each item must stay readable when downscaled to 64×64 pixels: bold shapes, few details.
> 
> Row 1, left to right:
> 1. duck-beak — only the orange beak of a rubber duck, with a visible mold seam.
> 2. semicolon — a polished stone semicolon ";" the size of a hand.
> 3. sticky-note — a crumpled yellow sticky note with "0xC0FFEE" handwritten.
> 4. empty-mug — a white mug with a dried coffee ring inside.
> 5. coffee-beans — a small burlap sack of coffee beans with a label "JAVA".
> 
> Row 2, left to right:
> 6. coffee — the same white mug, full of dark cold coffee, no steam.
> 7. null-pointer — a grey, dull mouse-cursor arrow with "NULL" engraved.
> 8. valid-pointer — the same mouse-cursor arrow, bright white and glowing.
> 9. break — a keyboard key labeled "BREAK" fixed on a short handle, half key, half pickaxe.
> 10. bucket — a dented metal bucket with a label "GC".
> 
> Avoid: shadows on the ground, background, text other than the labels given.
- Desviaciones: sin reformulaciones ni requisitos añadidos. Ambas hojas son horizontales 2:1, no cuadradas como pide la cabecera de salida (la sección Prompt no especifica formato cuadrado). Contienen diez ítems en 5×2 y en el orden indicado; etiquetas 0xC0FFEE, JAVA, NULL, BREAK y GC legibles, sin sombras de suelo. El puntero válido tiene halo suave amplio y tamaño distinto al puntero NULL; el halo se acerca al borde inferior y reduce el padding, contrario al píxel estricto y al margen generoso. Los márgenes por celda no son uniformes. La costura del pico es poco inequívoca. No se han recortado ni reducido a 64×64: se conservan las hojas raw para el postproceso posterior.

**Revisión de Claude**
- **Aprobada v2** → `raw/items-sheet/v2.png`. Recortada con `postprocess.mjs items --names duck-beak,semicolon,sticky-note,empty-mug,coffee-beans,coffee,null-pointer,valid-pointer,break,bucket`: los 10 se leen a 64 px y comparten luz y contorno con los fondos.
- v2 frente a v1: la tecla BREAK en diagonal se lee a la vez como tecla y como piqueta; en v1 el brillo del cursor válido invade la celda de BREAK y deja un resto al recortar.
- Ambas escriben "OxCOFFEE" (letra O) en lugar de "0xC0FFEE" (ceros). A 64 px no se distingue: se acepta. Si se rehace el pósit, pedir "digit zero" explícitamente.
- La hoja 2:1 en lugar de cuadrada no es problema: el recorte es por rejilla.

### Q-004 · npc-imported · [↻]

- **Prompt**: [prompts/npc-imported.md](prompts/npc-imported.md)
- **Variantes**: 3
- **Referencias**: `david_idle.png` + `apps/web-demo/assets-src/generated/raw/bg-room/v2.png` (bg-room aprobado)
- **Salida**: `raw/npc-imported/vN.png` (fondo transparente)
- **Notas**: más tosco que David a propósito, pero con su misma altura y encuadre.

**Informe de Codex**
- Archivos: `raw/npc-imported/v1.png`, `raw/npc-imported/v2.png`, `raw/npc-imported/v3.png`. Tres llamadas independientes con image_gen integrado y transparent_background=true; inspeccionadas antes de guardar. PNG ARGB: v1 y v2 1672×941, v3 1671×941. Sin recorte ni corrección.
- Prompt final: idéntico en las tres variantes; bloque de estilo completo de style.md + sección Prompt de prompts/npc-imported.md, conforme a CODEX.md. Las dos imágenes se adjuntaron como referencias; no se solicitó edición.
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> Camera (backgrounds only): frontal view, slightly high angle, like a classic adventure game room. Back wall occupies the upper third; walkable floor goes from about 55% of the image height down to the bottom edge and is clear of obstacles in the center. 16:9 landscape.
> 
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> A full-body character sprite, front-facing idle pose, transparent background, same framing as the attached reference sprite (whole body, feet at the bottom, centered).
> 
> Character: the hero of an old 8-bit fantasy RPG, imported into this game by mistake and forgotten. Short tunic, tiny cape, a wooden sword on his back, a confused but polite expression. He is drawn on purpose in a CHUNKIER, lower-resolution pixel art than the reference (pixels about three times bigger, limited 16-color palette), so he looks like he belongs to another game. Floating above his head: a small green health bar and a tiny name tag "HERO_01".
> 
> Same height as the reference character. No ground shadow, no background, no other text.
- Desviaciones: las tres variantes incumplen el sprite aislado y el formato vertical: reproducen una habitación de fondo. v1 y v2 muestran la habitación a la izquierda y el héroe a la derecha, con transparencia exterior (alfa 0 en esquina), pero no está centrado en el lienzo ni ocupa la misma altura relativa que David. v1 añade un signo de interrogación. v3 coloca el héroe dentro de la habitación, con suelo y sombra; no tiene fondo transparente utilizable (esquina alfa 242 y habitación visible). Las tres incluyen textos extra del decorado (TODO/DOOR, 42 y PLACEHOLDER), y elementos de demo adicionales. HERO_01 y la barra verde son legibles y se ven túnica, capa y espada; la paleta limitada a 16 colores y el píxel exactamente triple no quedan acreditados visualmente. El bloque común solicita cámara y detalles de mundo, mientras el prompt de personaje pide sin fondo: se envió sin reformular según CODEX.md, sin intentar corregir por cuenta propia. Estado [x] indica generación realizada y pendiente de revisión; ninguna variante cumple el entregable de sprite aislado.

**Revisión de Claude**
- **Rechazadas las tres** (`[↻]`, sustituido por Q-005). El fallo era del pedido, no de Codex: el bloque de estilo de fondos (cámara y mundo) y la habitación como referencia hacen que el modelo pinte la habitación. Codex lo señaló bien en sus desviaciones.
- Diseño: v2 (gorro verde puntiagudo, túnica verde) y en parte v1 recuerdan a un héroe conocido de otra saga. El NPC tiene que ser original: el prompt nuevo fija un diseño propio y prohíbe ese aspecto.
- Lo aprovechable: la barra de vida y la etiqueta HERO_01 se leen bien, y el píxel más grueso funciona como chiste de "otro juego".

### Q-005 · npc-imported (repetición de Q-004) · [✓]

- **Prompt**: [prompts/npc-imported.md](prompts/npc-imported.md) (reescrito: usa el **bloque de sprite**)
- **Variantes**: 3
- **Referencias**: solo `apps/web-demo/public/assets/sprites/david/david_idle.png`. **No adjuntar ningún fondo.**
- **Salida**: `raw/npc-imported/vN.png` (fondo transparente; siguiente N libre: v4, v5, v6)
- **Notas**: sprite aislado de cuerpo entero, de frente y centrado. Diseño original: si se parece a un héroe conocido de otro juego, anótalo en "Desviaciones".

**Informe de Codex**
- Archivos: `raw/npc-imported/v4.png` (757×2076), `raw/npc-imported/v5.png` (758×2076), `raw/npc-imported/v6.png` (757×2076). Tres llamadas independientes con image_gen integrado; transparent_background=true. PNG ARGB con alfa 0 en esquina, transparencia conservada. Inspeccionadas antes de guardar; sin postproceso ni sobrescrituras.
- Prompt final: idéntico en las tres llamadas; bloque de sprite actualizado + sección Prompt de prompts/npc-imported.md. Única referencia de estilo y proporción: apps/web-demo/public/assets/sprites/david/david_idle.png; ningún fondo adjunto, no es edición.
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, matching the attached reference character sprite in outline and banded (cel) shading. Crisp, regular pixels; no blur, no anti-aliased smudges. ISOLATED ASSET ONLY: a single subject on a fully transparent background. No room, no floor, no environment, no ground shadow, no frame, no UI, no text except what is explicitly requested. The design must be ORIGINAL and must not resemble any character from an existing video game.
> 
> A full-body character sprite, front-facing idle pose, centered, whole body visible with the feet at the bottom of the canvas, same framing and same height proportion as the attached reference sprite. Portrait canvas.
> 
> Character: the hero of an old 8-bit fantasy RPG, imported into this game by mistake and forgotten. Original design: a short, stocky young knight wearing a dented steel helmet that is clearly a size too big (it tilts over one eye), a plum-purple padded tunic, a long orange scarf, mismatched boots, and a small round wooden shield painted with a yellow star. He holds a wooden practice sword lowered at his side. Polite, slightly lost expression.
> 
> He is drawn on purpose in a CHUNKIER, lower-resolution pixel art than the reference (pixels about three times bigger, limited 16-color palette), so he looks like he comes from another, older game.
> 
> Floating just above his helmet: a small green health bar and a tiny dark name tag reading exactly "HERO_01".
> 
> Avoid: green tunic, green pointed cap, red cape, any look borrowed from a famous game hero; background of any kind; floor; shadow; other text.
- Desviaciones: sin reformulaciones ni requisitos añadidos. Las tres son retratos aislados, sin habitación, suelo ni sombra; cuerpo entero, pies abajo, casco grande ladeado, túnica ciruela, bufanda naranja, botas distintas, espada de madera y escudo con estrella amarilla visibles; HERO_01 correcto y barra verde. El encuadre es más estrecho que David, el casco domina la proporción y la etiqueta/barra son grandes en lugar de diminutas. La espada llega muy cerca del borde izquierdo (v4 y v6 prácticamente lo tocan). v5 añade una hombrera y v6 dos; v6 presenta una anomalía anatómica en el brazo de la espada: dos formas de mano superpuestas/duplicadas. Los píxeles son gruesos, pero no se ha verificado el factor exacto ×3 ni una paleta estricta de 16 colores; hay variaciones tonales y algo de suavizado en bordes. No identifico un parecido evidente con un héroe concreto conocido. No se han aplicado correcciones; quedan para revisión de Claude.

**Revisión de Claude**
- **Aprobada v4** → `raw/npc-imported/v4.png`, base de los frames de habla de la tarea 08. Motivos: el diseño es original y no recuerda a ningún héroe conocido, el píxel grueso lo separa de David a simple vista (el chiste de "otro juego" se lee) y la cara queda despejada para editar la boca.
- v5 y v6 añaden hombreras que no se pidieron; v6 tiene además una mano duplicada en el brazo de la espada.
- Con `postprocess.mjs sprite --height 255` el conjunto (etiqueta y barra incluidas) mide lo mismo que David, así que el cuerpo queda más bajo. Se acepta: es "bajito y robusto". La etiqueta y la barra más grandes de lo pedido se leen mejor en el juego.

### Q-006 · bg-backlog · [✓]

- **Prompt**: [prompts/bg-backlog.md](prompts/bg-backlog.md) · bloque de estilo (fondos)
- **Variantes**: 2
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/bg-room/v2.png` + `raw/bg-town/v3.png` (aprobados)
- **Salida**: `raw/bg-backlog/vN.png`

**Informe de Codex**
- Archivos: `raw/bg-backlog/v1.png`, `raw/bg-backlog/v2.png`. image_gen integrado, dos llamadas, sin transparencia ni postproceso; inspeccionadas antes de guardar. Referencias: David, habitación v2 y pueblo v3, solo estilo/cámara.
- Prompt final (idéntico para ambas):
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> Camera (backgrounds only): frontal view, slightly high angle, like a classic adventure game room. Back wall occupies the upper third; walkable floor goes from about 55% of the image height down to the bottom edge and is clear of obstacles in the center. 16:9 landscape.
> 
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> Same game, same pixel size and same camera as the attached room and town backgrounds (interior camera like the room: back wall in the upper part, floor from about 60% of the height down). Accent: violet, dust and dim light from a single hanging bulb.
> 
> Scene: "the backlog", a cellar-storage room where everything nobody ever finished ends up.
> 
> Must be clearly visible:
> - BACK WALL: shelves crammed with sealed cardboard boxes stamped "TODO", "FIXME" and "WONTFIX" (each word at least once, spelled exactly).
> - BACK WALL, LEFT: a dusty banner reading "v2.0", covered in cobwebs.
> - RIGHT WALL: a wooden sign reading "MULTIPLAYER", crossed out with a red painted X.
> - CENTER-LEFT, middle depth: an empty low stone pedestal with a paper tag hanging from it reading "imported_asset_FINAL_v3". The space in front of it is clear (a character will stand there).
> - LEFT EDGE: a narrow wooden staircase going up (exit back to the town).
> - FLOOR: open and walkable in the center and foreground; a little dust and a few discarded crumpled papers only near the walls.
> 
> Broken-demo details, exactly these two and no others: one stack of boxes on the right whose side faces are flat grey untextured polygons; one translucent cyan collision box floating slightly off a crate. No green wireframe, no magenta checkerboard in this scene.
> 
> Avoid: characters, extra text, a bucket or a coffee sack (they are placed later as items).
- Desviaciones: sin reformulaciones. Todos los elementos obligatorios visibles, textos legibles y sin personajes. El rótulo v2.0 y la etiqueta imported_asset_FINAL_v3 conservan las minúsculas explícitas pese a la regla general de mayúsculas. El suelo aparece hacia el 60 % como la habitación. v1 usa suelo de piedra y v2 madera (material no fijado). En v2 hay trazos que parecen escritura sobre papeles junto a las paredes, sin texto legible. No se verificó igualdad exacta del tamaño de píxel con David.

**Revisión de Claude**
- **Aprobada v1** → `public/assets/adventure/background/bg-backlog.jpg`. El suelo de piedra violeta la distingue de la madera de la habitación, y el pedestal con su etiqueta deja sitio delante para el NPC. v2 tenía rótulos algo más limpios, pero otro suelo de madera.

### Q-007 · bg-engine · [✓]

- **Prompt**: [prompts/bg-engine.md](prompts/bg-engine.md) · bloque de estilo (fondos)
- **Variantes**: 2
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/bg-room/v2.png` + `raw/bg-town/v3.png` (aprobados)
- **Salida**: `raw/bg-engine/vN.png`

**Informe de Codex**
- Archivos: `raw/bg-engine/v1.png`, `raw/bg-engine/v2.png`. Dos llamadas image_gen integrado; sin transparencia ni postproceso; inspección previa. Referencias de estilo: David, habitación v2 y pueblo v3.
- Prompt final (idéntico para ambas):
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> Camera (backgrounds only): frontal view, slightly high angle, like a classic adventure game room. Back wall occupies the upper third; walkable floor goes from about 55% of the image height down to the bottom edge and is clear of obstacles in the center. 16:9 landscape.
> 
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> Same game, same pixel size and same interior camera as the attached room (floor from about 60% of the height down). Accent: cyan glow from screens and pipes, dark steel, warm brass.
> 
> Scene: the engine room of the game engine, the game loop seen from the inside.
> 
> Must be clearly visible:
> - BACK WALL, CENTER: a big build console: a desk-sized machine with a large screen showing red text "2 ERRORS", and a big lever on its right labeled "BUILD". It is the visual focus of the room.
> - RIGHT WALL, at chest height: an intercom box with a speaker grille, one round button and a small brass plate reading "PROGRAMADOR".
> - LEFT EDGE: an open doorway with daylight (exit back to the town).
> - RIGHT SIDE OF THE FLOOR, near the right wall: a round metal hatch in the floor with a stencil "HEAP" and an arrow pointing down (exit to the heap).
> - Atmosphere: large slowly turning gears on the back wall, transparent pipes along the ceiling with glowing data packets inside, a wall clock reading "60 FPS".
> - FLOOR: metal plates with a faint glowing square grid painted on them (the pathfinding grid). Clear and walkable in the center.
> 
> Broken-demo details, exactly one: a single gear on the back wall drawn as a flat grey placeholder circle with the word "GEAR". No green wireframe, no magenta checkerboard.
> 
> Avoid: characters, other text, clutter on the floor.
- Desviaciones: sin reformulaciones. Todos los elementos y rótulos obligatorios visibles, sin personajes ni detalles de demo extra. En ambas GEAR es una silueta dentada gris plana, no un círculo simple. Suelo desde ~65 %, algo por debajo del ~60 % pedido. Los engranajes y paquetes se representan estáticos por ser imágenes. No se verificó igualdad exacta del tamaño de píxel con David.

**Revisión de Claude**
- **Aprobada v1** → `bg-engine.jpg`. La consola queda de frente con "2 ERRORS" y la palanca BUILD; el interfono "PROGRAMADOR" está en la pared derecha y la trampilla HEAP es grande. El suelo empieza al ~65 %: hay menos espacio para caminar, pero vale.

### Q-008 · bg-heap · [✓]

- **Prompt**: [prompts/bg-heap.md](prompts/bg-heap.md) · bloque de estilo (fondos)
- **Variantes**: 2
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/bg-room/v2.png` + `raw/bg-town/v3.png` (aprobados)
- **Salida**: `raw/bg-heap/vN.png`

**Informe de Codex**
- Archivos: `raw/bg-heap/v1.png`, `raw/bg-heap/v2.png`. Dos llamadas image_gen integrado; sin transparencia ni postproceso; inspección previa. Referencias de estilo: David, habitación v2 y pueblo v3.
- Prompt final (idéntico para ambas):
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> Camera (backgrounds only): frontal view, slightly high angle, like a classic adventure game room. Back wall occupies the upper third; walkable floor goes from about 55% of the image height down to the bottom edge and is clear of obstacles in the center. 16:9 landscape.
> 
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> Same game, same pixel size and same camera as the attached backgrounds. This is an open cavern, so the camera may be as open as the town (floor from about 45% of the height down). Accent: glowing orange and deep red, purple shadows.
> 
> Scene: "the heap", the game's memory shown as a volcanic cavern.
> 
> Must be clearly visible:
> - BACKGROUND: rivers of lava whose glow is made of tiny bright hexadecimal digits (like "0xFF", "3A", "C0") floating in the flow; readable as a pattern, not as words.
> - MIDDLE GROUND: rock columns built from stacked rectangular memory blocks, some labeled with tiny addresses.
> - FLOATING in the air, far away: a few lost everyday objects (a chair, a lamp, a single shoe) drifting slowly: unreferenced objects.
> - CENTER-RIGHT, at mid height on a rock wall: a cracked metal pipe with a label "malloc()" that drips glowing lava onto the floor; under it a small sizzling puddle with a clear empty spot where a bucket could stand.
> - LEFT EDGE: a metal ladder going up through the ceiling (exit back to the engine room).
> - FLOOR: dark cracked basalt, safe and walkable in the center and foreground, lava kept to the edges and the background.
> 
> Broken-demo details, exactly one: one rock in the foreground corner rendered with the magenta-and-black "missing texture" checkerboard.
> 
> Avoid: characters, skulls or bones, other text.
- Desviaciones: sin reformulaciones. Todos los elementos obligatorios visibles, sin personajes ni huesos. Dígitos hexadecimales y direcciones mayores que los diminutos pedidos, legibles como cadenas. Suelo despejado empieza aproximadamente al 55–60 %, más abajo del ~45 % pedido. v1 la grieta de la tubería se abre en una boca rota; v2 la tubería gotea por su extremo y la grieta lateral es poco clara. La zona vacía del futuro cubo se representa como un óvalo oscuro con lava alrededor. Solo una roca magenta por variante; sin wireframe.

**Revisión de Claude**
- **Aprobada v1** → `bg-heap.jpg`. La tubería `malloc()` gotea sobre un charco con sitio para el cubo, y la roca magenta queda en la esquina, fuera del paso. En v2 el goteo queda en el borde.

### Q-009 · bg-ending · [✓]

- **Prompt**: [prompts/bg-ending.md](prompts/bg-ending.md) · bloque de estilo **sin** el párrafo "World"
- **Variantes**: 2
- **Referencias**: `david_idle.png` + `raw/bg-room/v2.png`
- **Salida**: `raw/bg-ending/vN.png`

**Informe de Codex**
- Archivos: `raw/bg-ending/v1.png`, `raw/bg-ending/v2.png`. Dos llamadas image_gen integrado; sin transparencia ni postproceso; inspección previa. Referencias de estilo: David y habitación v2.
- Prompt final (idéntico para ambas): bloque de estilo sin párrafo World, seguido del pedido.
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> Camera (backgrounds only): frontal view, slightly high angle, like a classic adventure game room. Back wall occupies the upper third; walkable floor goes from about 55% of the image height down to the bottom edge and is clear of obstacles in the center. 16:9 landscape.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> Same game, same pixel size as the attached room. This is the only scene outside the game: the real world, late at night. Accent: cold blue moonlight from a window and the warm glow of a monitor.
> 
> Scene: the Programmer's desk at 4 a.m.
> 
> Must be clearly visible:
> - CENTER: a tired programmer (adult, messy hair, hoodie, original design) asleep with his head on the keyboard, one arm hanging. He is drawn in the same style and scale family as the reference character, seen from the side and slightly from behind.
> - On the desk: a mug of cold coffee, empty energy-drink cans, a rubber duck missing its beak, scattered sticky notes.
> - The main monitor shows, in big green letters, "BUILD OK". A second smaller monitor shows a tiny pixel-art room (the attached room) as if the game were running.
> - A window behind with a city at night and the first hint of dawn.
> 
> Calm, tender, a little funny. No broken-demo details in this scene. No other text.
- Desviaciones: sin reformulaciones. En ambas el pato conserva un pico visible: falta el requisito de pato sin pico. BUILD OK correcto; programador dormido, brazo colgante, café, latas, notas, segundo monitor y amanecer visibles. En v2 la cabeza descansa más sobre la mesa delante del teclado que encima de las teclas. La regla común de no personas contradice al programador explícito; se envió tal cual y se cumple el sujeto específico. En el monitor pequeño se reproduce la habitación con su wireframe y nota; fuera del monitor no hay demo rota. Notas con trazos minúsculos en v1, sin palabras legibles.

**Revisión de Claude**
- **Aprobada v1** → `bg-ending.jpg`. El Programador está claramente dormido sobre el teclado y "BUILD OK" es lo primero que se lee. El pato aún tiene pico (para el pulido: debería faltarle, lo lleva David).

### Q-010 · bg-room-door (edición) · [✓]

- **Prompt**: [prompts/state-variants.md](prompts/state-variants.md), sección bg-room-door
- **Tipo**: edición de `raw/bg-room/v2.png`
- **Variantes**: 2
- **Salida**: `raw/bg-room-door/vN.png`
- **Notas**: solo cambia la puerta; compara con el original antes de guardar.

**Informe de Codex**
- Archivos: `raw/bg-room-door/v1.png` (1672×941), `raw/bg-room-door/v2.png` (1671×941). Dos ediciones independientes de raw/bg-room/v2.png mediante image_gen integrado; original cargado con view_image y comparado visualmente antes de guardar. Sin transparencia ni postproceso.
- Prompt final (idéntico para ambas; sin bloque nuevo, conforme a state-variants.md):
> Edit the attached background. Change ONLY the door on the back wall: it becomes a real, fully detailed wooden door, crisp and in focus like the rest of the room, with a frame with depth, a brass knob and hinges, and slightly ajar with warm light coming through the gap. Remove the "TODO: DOOR" sticky note. Everything else stays pixel-identical.
- Desviaciones: sin reformulaciones. Puerta de madera nítida con marco profundo, bisagras, pomo de latón y luz por la rendija; nota eliminada en ambas. v1 abre con bisagras a la izquierda; v2 a la derecha (lado no fijado). La composición exterior parece conservada, pero NO es pixel-idéntica: muestreo cada 10 px de la región izquierda x<650, fuera de la edición, detecta diferencias ARGB en 6139/6175 muestras de v1 y 6109/6175 de v2. v2 además pierde un píxel de ancho frente al original 1672×941. No se han corregido estas desviaciones; deben valorarse antes de extraer overlays.

**Revisión de Claude**
- **Aprobada v1** → capa `bg-room-door.png` (`postprocess.mjs overlay --rect 0.42,0.11,0.27,0.56`). Como avisó Codex, la edición no es idéntica píxel a píxel, así que la capa se recorta por rectángulo difuminado en vez de por diferencia. Revisada sobre el fondo: sin costura visible.

### Q-011 · npc-imported-speaking (edición) · [✓]

- **Prompt**: [prompts/npc-imported-speaking.md](prompts/npc-imported-speaking.md) · bloque de sprite
- **Tipo**: edición de `raw/npc-imported/v4.png`, una llamada por frame
- **Frames**: 4 → `raw/npc-imported-speaking/v1.png`…`v4.png` (vN = frame N)
- **Notas**: transparente; pies y lienzo idénticos al original.

**Informe de Codex**
- Archivos: `raw/npc-imported-speaking/v1.png`…`v4.png`, frame N = vN. Cuatro llamadas image_gen integrado en edición, cada una desde raw/npc-imported/v4.png cargado con view_image. PNG transparentes (alfa 0 en esquina), todos 757×2078. Inspeccionados antes de guardar, sin postproceso.
- Prompt final: bloque de sprite + instrucción de edición; se sustituyó la lista Frame por la única línea correspondiente, conforme al pedido. Base exacta enviada para v1:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, matching the attached reference character sprite in outline and banded (cel) shading. Crisp, regular pixels; no blur, no anti-aliased smudges. ISOLATED ASSET ONLY: a single subject on a fully transparent background. No room, no floor, no environment, no ground shadow, no frame, no UI, no text except what is explicitly requested. The design must be ORIGINAL and must not resemble any character from an existing video game.
> 
> Edit the attached character sprite. Keep EVERYTHING identical: same canvas size, same position of the feet, same pose, same helmet, scarf, shield, sword, colors, pixel size, health bar and "HERO_01" tag. Change ONLY the mouth and, at most, a small eyebrow movement, to make one frame of a talking animation.
> 
> Frame: mouth half open, neutral eyebrows.
> 
> Transparent background. No other changes.
- Prompt final de v2: misma base, con Frame: mouth wide open (saying "ah"), eyebrows slightly raised.
- Prompt final de v3: misma base, con Frame: mouth closed in a small polite smile.
- Prompt final de v4: misma base, con Frame: mouth small and round (saying "oh"), eyebrows raised in surprise.
- Desviaciones: las cuatro expresiones de boca se distinguen, HERO_01 correcto y equipo conservado visualmente. El original es 757×2076: todos los frames ganan 2 píxeles de alto; no cumplen lienzo idéntico. Los cuatro tienen la fila inferior opaca de pies en y=2029 frente a y=2055 del original (muestreo de x=100…649, alfa>128), y hay pequeños reajustes del contorno, tonos y posiciones frente al original; no son ediciones pixel-idénticas fuera de la boca. En v4 la cara muestra dos ojos completos, cambiando también su forma/visibilidad y cabello junto al casco, más allá de boca y cejas. No se corrigió ni reescaló.

**Revisión de Claude**
- **Aprobados los 4 frames** → `public/assets/adventure/sprites/imported/imported_speaking_000N.png`, exportados junto con `imported_idle.png` en un solo `postprocess.mjs sprite` (misma escala, pies alineados), así que la diferencia de lienzo y de la línea de los pies que señaló Codex desaparece. El frame 4 enseña los dos ojos; dentro de la animación no salta.

### Q-012 · npc-glitch (edición) · [✓]

- **Prompt**: [prompts/npc-glitch.md](prompts/npc-glitch.md) · bloque de sprite
- **Tipo**: edición de 5 frames de David (lista en el prompt), una llamada por frame
- **Salida**: `raw/npc-glitch/v1.png` (idle) … `v5.png`
- **Notas**: transparente; el mismo glitch en los cinco frames.

**Informe de Codex**
- Archivos: `raw/npc-glitch/v1.png`…`v5.png`, en el orden de frames del pedido. Cinco ediciones image_gen integrado, cada fuente cargada con view_image antes de generar. Todas 757×2076, PNG ARGB; transparencia solicitada y conservada sin postproceso.
- Fuentes: v1 ← david_idle.png; v2 ← david_speaking_0001.png; v3 ← david_speaking_0003.png; v4 ← david_speaking_0005.png; v5 ← david_speaking_0007.png. Solo la fuente correspondiente adjunta por llamada.
- Prompt final (idéntico para los cinco):
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, matching the attached reference character sprite in outline and banded (cel) shading. Crisp, regular pixels; no blur, no anti-aliased smudges. ISOLATED ASSET ONLY: a single subject on a fully transparent background. No room, no floor, no environment, no ground shadow, no frame, no UI, no text except what is explicitly requested. The design must be ORIGINAL and must not resemble any character from an existing video game.
> 
> Edit the attached character sprite into his glitched copy, stuck in an infinite loop. Keep the same canvas size, same pose, same outline and same position of the feet: he must still be clearly recognizable as the same character.
> 
> Apply this glitch, identically on every frame:
> - RGB split: a thin cyan ghost offset 3 pixels to the left and a thin magenta ghost offset 3 pixels to the right, both semi-transparent.
> - Three horizontal bands of the body (at the cap, the chest and the knees) shifted sideways by a few pixels, like a corrupted video frame.
> - Colors slightly desaturated and shifted towards teal.
> - A faint, semi-transparent duplicate of the whole character offset upwards by 6 pixels (the previous loop iteration).
> 
> Transparent background. Do not change the face expression or the mouth: the mouth must stay exactly as in the source frame.
- Desviaciones: sin reformulaciones. No se mantiene el lienzo original 93×255 ni las coordenadas de pies/contorno: salida ampliada a 757×2076. Se reconocen David, separación cian/magenta, desaturación y cortes horizontales, pero no se cumplen desplazamientos exactos de 3/6 px ni el mismo glitch idéntico entre frames; bandas e intensidad cambian. v1–v4 presentan halo irregular y suavizado/ruido en bordes y duplicación que toca el borde superior. v5 añade un halo lechoso gris/cian/magenta sobre casi todo el fondo y más de tres rayas, por lo que no es un recorte limpio. Alfa de esquina v1=0, v2=1, v3=0, v4=1, v5=6; el fondo de v5 no queda plenamente transparente. Las bocas conservan en general la categoría de expresión fuente (cerradas v1/v2/v5, abiertas v3/v4), pero no sus píxeles exactos. No se corrigió ni reescaló.

**Revisión de Claude**
- **Aprobados v1–v4; v5 descartado** (halo lechoso sobre el fondo). Exportados con un solo `postprocess.mjs sprite` a `public/assets/adventure/sprites/glitch/`: `glitch_idle` ← v1 y `glitch_speaking_0001..4` ← v2, v3, v4, v3. Se reconoce como David roto. El efecto es más suave de lo pedido: reforzarlo en el pulido.

### Q-013 · ui-backpack · [✓]

- **Prompt**: [prompts/ui-set.md](prompts/ui-set.md), sección ui-backpack · bloque de sprite
- **Variantes**: 2
- **Referencias**: solo `david_idle.png`
- **Salida**: `raw/ui-backpack/vN.png` (transparente)

**Informe de Codex**
- Archivos: `raw/ui-backpack/v1.png`, `raw/ui-backpack/v2.png`. Dos llamadas image_gen integrado; transparencia solicitada y conservada, inspección previa; sin postproceso. Única referencia de estilo: David.
- Prompt final (idéntico para ambas):
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, matching the attached reference character sprite in outline and banded (cel) shading. Crisp, regular pixels; no blur, no anti-aliased smudges. ISOLATED ASSET ONLY: a single subject on a fully transparent background. No room, no floor, no environment, no ground shadow, no frame, no UI, no text except what is explicitly requested. The design must be ORIGINAL and must not resemble any character from an existing video game.
> 
> A single inventory-button icon: the teal backpack the reference character wears, seen from the front, slightly open with a rubber duck peeking out. Bold, readable at 64×64 pixels. Transparent background.
- Desviaciones: sin reformulaciones. Mochila frontal verde azulada y pato asomando presentes, sin texto ni entorno. Hay suavizado y variación tonal dentro de las superficies, pese al píxel estricto. La abertura es amplia en lugar de solo ligeramente abierta. No se ha reducido a 64×64 para evaluar lectura final; se guarda raw conforme al flujo.

**Revisión de Claude**
- **Aprobada v1** → `public/assets/adventure/ui/backpack.png` (128×128). Con el pato asomando se lee bien a tamaño de botón.

### Q-014 · ui-cursors · [✓]

- **Prompt**: [prompts/ui-set.md](prompts/ui-set.md), sección ui-cursors · bloque de sprite
- **Variantes**: 2
- **Referencias**: solo `david_idle.png`
- **Salida**: `raw/ui-cursors/vN.png` (transparente)

**Informe de Codex**
- Archivos: `raw/ui-cursors/v1.png`, `raw/ui-cursors/v2.png`. Dos llamadas image_gen integrado; transparencia solicitada y conservada; inspección previa. Única referencia de estilo: David. Sin recorte ni reducción.
- Prompt final (idéntico para ambas):
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, matching the attached reference character sprite in outline and banded (cel) shading. Crisp, regular pixels; no blur, no anti-aliased smudges. ISOLATED ASSET ONLY: a single subject on a fully transparent background. No room, no floor, no environment, no ground shadow, no frame, no UI, no text except what is explicitly requested. The design must be ORIGINAL and must not resemble any character from an existing video game.
> 
> A sheet with exactly two mouse cursors side by side in a 2-column × 1-row grid, each centered in its cell: (1) a pointing white hand with a dark outline, (2) a magnifying glass with a brass rim. Bold shapes that stay readable at 32×32 pixels. Transparent background.
- Desviaciones: sin reformulaciones. Dos elementos por hoja, mano a la izquierda y lupa de latón a la derecha, sin texto ni entorno. v1 la mano apunta en diagonal; v2 añade puño verde azulado y deja otros dedos erguidos, menos claro como cursor de señalar con índice. Hay variaciones suaves de tono y suavizado dentro del píxel. No se verificó la legibilidad reduciendo a 32×32; se conserva raw. La regla común de sujeto único se interpreta por cada celda según la hoja de dos elementos explícita.

**Revisión de Claude**
- **Aprobada v1** → `ui/cursor-hand.png`, `ui/cursor-look.png` (32 px) y sus `@2x` (64 px). La mano en diagonal es la clásica de aventura; en v2 los dedos erguidos se leen peor como puntero.

### Q-015 · ui-title · [✓]

- **Prompt**: [prompts/ui-set.md](prompts/ui-set.md), sección ui-title · bloque de estilo (fondos)
- **Variantes**: 2
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/bg-room/v2.png` + `raw/bg-town/v3.png` (aprobados)
- **Salida**: `raw/ui-title/vN.png`

**Informe de Codex**
- Archivos: `raw/ui-title/v1.png`, `raw/ui-title/v2.png`. Dos llamadas image_gen integrado; sin transparencia ni postproceso; inspección previa. Referencias cargadas con view_image: David, habitación v2 y pueblo v3, solo estilo/composición, no edición.
- Prompt final (idéntico para ambas):
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> Camera (backgrounds only): frontal view, slightly high angle, like a classic adventure game room. Back wall occupies the upper third; walkable floor goes from about 55% of the image height down to the bottom edge and is clear of obstacles in the center. 16:9 landscape.
> 
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> Key art for the title screen, same game style. The reference character, seen from behind, stands in the middle of the attached room, facing the flat painted door with the "TODO: DOOR" note. Through a crack in reality around the door frame we glimpse green wireframe and magenta checkerboard. Leave the upper third calm and darker: a title will be overlaid there by HTML. No text at all in the image.
- Desviaciones: sin reformulaciones. David aparece de espaldas centrado, con habitación reconocible, grieta alrededor de puerta y wireframe/magenta; tercio superior oscuro y despejado en ambas. TODO: DOOR es legible pese a la frase final No text at all; ambas instrucciones contradictorias se enviaron tal cual. También el bloque común dice no personajes, mientras la sección específica pide David. La puerta queda más nítida y con marco más definido que la textura plana del original; v2 añade escombros bajo la grieta. No se han aplicado correcciones.

**Revisión de Claude**
- **Aprobada v1** → `ui/title.jpg` (1920×1080). El tercio superior queda libre para el título HTML. La puerta sale más nítida que la textura plana del juego, y la nota TODO es legible: se aceptan para la tarjeta.

### Q-016 · bg-heap-bucket (edición) · [✓]

- **Prompt**: [prompts/state-variants.md](prompts/state-variants.md), sección bg-heap-bucket
- **Tipo**: edición de `raw/bg-heap/v1.png` (aprobado)
- **Variantes**: 2
- **Salida**: `raw/bg-heap-bucket/vN.png`

**Informe de Codex**
- Archivos: `raw/bg-heap-bucket/v1.png`, `raw/bg-heap-bucket/v2.png`, ambas 1672×941. Dos ediciones image_gen integrado de raw/bg-heap/v1.png aprobado; original cargado con view_image. Sin bloque nuevo ni transparencia, inspección previa, sin postproceso.
- Prompt final (idéntico para ambas):
> Edit the attached background. Change ONLY the spot under the dripping "malloc()" pipe: place a dented metal bucket with a "GC" label there, catching the glowing drip; the puddle is gone. Everything else stays pixel-identical.
- Desviaciones: sin reformulaciones. Cubo metálico GC recoge el chorro y desaparece el charco en ambas; las abolladuras se leen mejor en v2. Composición y lienzo conservados visualmente, pero no es pixel-idéntico fuera de la zona editada: muestreo cada 10 px en x<1000 detecta diferencias ARGB en 9497/9500 muestras de v1 y 9480/9500 de v2. Se conservan sin corregir para revisión/extracción posterior de overlays.

**Revisión de Claude**
- **Aprobada v1** → capa `bg-heap-bucket.png` (`overlay --rect 0.70,0.42,0.24,0.30`). Se recorta por rectángulo difuminado porque la edición no es idéntica píxel a píxel; revisada sobre el fondo.

### Q-017 · bg-engine-ok (edición) · [✓]

- **Prompt**: [prompts/state-variants.md](prompts/state-variants.md), sección bg-engine-ok
- **Tipo**: edición de `raw/bg-engine/v1.png` (aprobado)
- **Variantes**: 2
- **Salida**: `raw/bg-engine-ok/vN.png`

**Informe de Codex**
- Archivos: `raw/bg-engine-ok/v1.png`, `raw/bg-engine-ok/v2.png`, ambas 1672×941. Dos ediciones image_gen integrado de raw/bg-engine/v1.png aprobado, cargado con view_image. Sin bloque nuevo ni transparencia, inspección previa; sin postproceso.
- Prompt final (idéntico para ambas):
> Edit the attached background. Change ONLY the build console screen: it now glows green and reads "0 ERRORS". The lever is pulled down. Everything else stays pixel-identical.
- Desviaciones: sin reformulaciones. Pantalla verde con 0 ERRORS correcto y palanca bajada en ambas. Encuadre/lienzo conservados visualmente, pero no es pixel-idéntico en el resto: muestreo cada 10 px de suelo y>=700 (fuera de pantalla/palanca) detecta diferencias ARGB en 4125/4175 muestras de v1 y 4117/4175 de v2. No se corrigió; considerar al extraer overlays.

**Revisión de Claude**
- **Aprobada v1** → capa `bg-engine-ok.png` (`overlay --rect 0.35,0.24,0.40,0.34`): pantalla "0 ERRORS" y palanca bajada. Revisada sobre el fondo.

## Fase 20: capas de luz y fondos vivos

Pedidos de la Fase 20 (docs/phases/phase-20-ambience). Las ediciones deben conservar el encuadre: el motor superpone las tres capas (iluminado, oscuro y emisivo) píxel a píxel.

### Q-018 · room-dark (edición) · [✓]

- **Prompt**: [prompts/light-layers.md](prompts/light-layers.md), sección dark y fila room
- **Tipo**: edición de `raw/bg-room/v2.png`
- **Variantes**: 2
- **Salida**: `raw/room-dark/vN.png`

**Informe de Codex**
- Archivos: `raw/room-dark/v1.png`, `raw/room-dark/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas, sin postproceso.
- Prompt final: sección dark de `prompts/light-layers.md`, literal, editando `raw/bg-room/v2.png` como único objetivo. Sin bloque de estilo adicional: el pedido es una edición y remite directamente a esa sección.
> Edit the attached background. Same image, same framing, same pixel art, every object in exactly the same place: it is now night and every light source is OFF. Paint it as a dark, moody version, not a simple darkening: cool blue-violet shadows, low contrast, silhouettes and main shapes still readable, a faint cool ambient bounce on the floor. Light sources (lamps, screens, windows, lanterns, lava) are switched off or dim and do not cast light. No new objects, no text changes.
- Desviaciones: composición conservada a simple vista; pendiente comprobar registro píxel a píxel. Monitor apagado: desaparecen el log rojo y 42 por el apagado solicitado. Persisten tonos azules débiles en ventana y wireframe. Sin personas ni objetos nuevos.

**Revisión de Claude**
- **Aprobada v1** → `bg-room-dark.jpg`. Alineada (mejor desplazamiento de bordes (0, 0)); noche pintada con siluetas legibles.

### Q-019 · room-emissive (edición) · [✓]

- **Prompt**: [prompts/light-layers.md](prompts/light-layers.md), sección emissive y fila room
- **Tipo**: edición de `raw/bg-room/v2.png`
- **Variantes**: 1
- **Salida**: `raw/room-emissive/vN.png`

**Informe de Codex**
- Archivos: `raw/room-emissive/v1.png`. image_gen integrado, sin transparencia ni postproceso; inspeccionada.
- Prompt final: sección emissive literal más traducción de fuentes de la fila room. Única imagen editada: `raw/bg-room/v2.png`.
> Edit the attached background into an emissive mask: pure black everywhere EXCEPT the light sources listed for this background, which keep their own colours at full brightness, with a soft glow halo around them. Nothing else visible: no walls, no floor, no outlines. Same framing and canvas size, each source exactly where it is in the original.

Light sources for this background: desk lamp, monitor with the red log, sunset window.
- Desviaciones: negro fuera de las tres zonas con halo; ventana conserva siluetas del exterior y lámpara parte de la pantalla roja. Log y 42 legibles; registro exacto pendiente de revisión.

**Revisión de Claude**
- **Aprobada** → `bg-room-emissive.jpg`. Alineada; ventana, monitor y lámpara.

### Q-020 · town-dark (edición) · [✓]

- **Prompt**: [prompts/light-layers.md](prompts/light-layers.md), sección dark y fila town
- **Tipo**: edición de `raw/bg-town/v3.png`
- **Variantes**: 2
- **Salida**: `raw/town-dark/vN.png`

**Informe de Codex**
- Archivos: `raw/town-dark/v1.png`, `raw/town-dark/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas, sin postproceso.
- Prompt final: sección dark literal, edición de `raw/bg-town/v3.png` como único objetivo; sin bloque adicional por ser edición.
> Edit the attached background. Same image, same framing, same pixel art, every object in exactly the same place: it is now night and every light source is OFF. Paint it as a dark, moody version, not a simple darkening: cool blue-violet shadows, low contrast, silhouettes and main shapes still readable, a faint cool ambient bounce on the floor. Light sources (lamps, screens, windows, lanterns, lava) are switched off or dim and do not cast light. No new objects, no text changes.
- Desviaciones: v2 convierte el sol en una luna azul visible, contra la prohibición de nuevos objetos; v1 retira el disco solar. Faroles y ventanas apagados, rótulos conservados, sin personas. Cielo y nubes repintados; alineación exacta pendiente de revisión.

**Revisión de Claude**
- **Aprobada v1** → `bg-town-dark.jpg`. La v2 añade una luna que no se pidió.

### Q-021 · town-emissive (edición) · [✓]

- **Prompt**: [prompts/light-layers.md](prompts/light-layers.md), sección emissive y fila town
- **Tipo**: edición de `raw/bg-town/v3.png`
- **Variantes**: 1
- **Salida**: `raw/town-emissive/vN.png`

**Informe de Codex**
- Archivos: `raw/town-emissive/v1.png`. image_gen integrado; inspeccionada, sin postproceso.
- Prompt final: sección emissive literal más traducción de fuentes de la fila town; única imagen editada `raw/bg-town/v3.png`.
> Edit the attached background into an emissive mask: pure black everywhere EXCEPT the light sources listed for this background, which keep their own colours at full brightness, with a soft glow halo around them. Nothing else visible: no walls, no floor, no outlines. Same framing and canvas size, each source exactly where it is in the original.

Light sources for this background: house lanterns, lantern beside the mine, lantern beside the house on the left, setting sun and sky.
- Desviaciones: cinco faroles, sol y cielo visibles sobre negro con halo. El cielo no mantiene exactamente las oclusiones originales de vegetación/chimeneas; comprobar alineación y máscara superior. Ventanas omitidas conforme a la lista de fuentes. Sin personas.

**Revisión de Claude**
- **Aprobada** → `bg-town-emissive.jpg`. Cielo del atardecer y faroles; el cielo emisivo es intencionado.

### Q-022 · backlog-dark (edición) · [✓]

- **Prompt**: [prompts/light-layers.md](prompts/light-layers.md), sección dark y fila backlog
- **Tipo**: edición de `raw/bg-backlog/v1.png`
- **Variantes**: 2
- **Salida**: `raw/backlog-dark/vN.png`

**Informe de Codex**
- Archivos: `raw/backlog-dark/v1.png`, `raw/backlog-dark/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas, sin postproceso.
- Prompt final: sección dark literal, edición de `raw/bg-backlog/v1.png` como único objetivo; sin bloque adicional por ser edición.
> Edit the attached background. Same image, same framing, same pixel art, every object in exactly the same place: it is now night and every light source is OFF. Paint it as a dark, moody version, not a simple darkening: cool blue-violet shadows, low contrast, silhouettes and main shapes still readable, a faint cool ambient bounce on the floor. Light sources (lamps, screens, windows, lanterns, lava) are switched off or dim and do not cast light. No new objects, no text changes.
- Desviaciones: bombilla apagada y rebote frío en suelo; caja de colisión cian todavía visible pero atenuada. Rótulos principales conservados, sin personas ni objetos nuevos. Registro píxel a píxel pendiente de revisión.

**Revisión de Claude**
- **Aprobada v1** → `bg-backlog-dark.jpg`.

### Q-023 · backlog-emissive (edición) · [✓]

- **Prompt**: [prompts/light-layers.md](prompts/light-layers.md), sección emissive y fila backlog
- **Tipo**: edición de `raw/bg-backlog/v1.png`
- **Variantes**: 1
- **Salida**: `raw/backlog-emissive/vN.png`

**Informe de Codex**
- Archivos: `raw/backlog-emissive/v1.png`. image_gen integrado; inspeccionada, sin postproceso.
- Prompt final: sección emissive literal más traducción de fuentes de la fila backlog; única imagen editada `raw/bg-backlog/v1.png`.
> Edit the attached background into an emissive mask: pure black everywhere EXCEPT the light sources listed for this background, which keep their own colours at full brightness, with a soft glow halo around them. Nothing else visible: no walls, no floor, no outlines. Same framing and canvas size, each source exactly where it is in the original.

Light sources for this background: central hanging light bulb.
- Desviaciones: negro fuera de lámpara y halo; conserva también pantalla metálica y cadena, que no emiten luz por sí mismas. Sin resto de paredes o suelo visible; alineación exacta pendiente de revisión.

**Revisión de Claude**
- **Aprobada** → `bg-backlog-emissive.jpg`. La cadena y la tulipa que conserva no molestan.

### Q-024 · engine-dark (edición) · [✓]

- **Prompt**: [prompts/light-layers.md](prompts/light-layers.md), sección dark y fila engine
- **Tipo**: edición de `raw/bg-engine/v1.png`
- **Variantes**: 2
- **Salida**: `raw/engine-dark/vN.png`

**Informe de Codex**
- Archivos: `raw/engine-dark/v1.png`, `raw/engine-dark/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas, sin postproceso.
- Prompt final: sección dark literal, edición de `raw/bg-engine/v1.png` como único objetivo; sin bloque adicional por ser edición.
> Edit the attached background. Same image, same framing, same pixel art, every object in exactly the same place: it is now night and every light source is OFF. Paint it as a dark, moody version, not a simple darkening: cool blue-violet shadows, low contrast, silhouettes and main shapes still readable, a faint cool ambient bounce on the floor. Light sources (lamps, screens, windows, lanterns, lava) are switched off or dim and do not cast light. No new objects, no text changes.
- Desviaciones: en ambas permanece 2 ERRORS en rojo tenue, sin halo, y tuberías e indicadores cian muy atenuados. v2 añade luna creciente visible en el exterior, contra no añadir objetos. Rótulos principales conservados y sin personas. Verificación PNG: v1 1672×941, igual al original; v2 1671×941, incumple mismo tamaño de lienzo por un píxel de ancho. Alineación exacta pendiente de revisión; no se ha reescalado.

**Revisión de Claude**
- **Aprobada v1** → `bg-engine-dark.jpg`. La v2 añade una luna y pierde un píxel de ancho.

### Q-025 · engine-emissive (edición) · [✓]

- **Prompt**: [prompts/light-layers.md](prompts/light-layers.md), sección emissive y fila engine
- **Tipo**: edición de `raw/bg-engine/v1.png`
- **Variantes**: 1
- **Salida**: `raw/engine-emissive/vN.png`

**Informe de Codex**
- Archivos: `raw/engine-emissive/v1.png`. image_gen integrado; inspeccionada, sin postproceso.
- Prompt final: sección emissive literal más traducción de fuentes de la fila engine; única imagen editada `raw/bg-engine/v1.png`.
> Edit the attached background into an emissive mask: pure black everywhere EXCEPT the light sources listed for this background, which keep their own colours at full brightness, with a soft glow halo around them. Nothing else visible: no walls, no floor, no outlines. Same framing and canvas size, each source exactly where it is in the original.

Light sources for this background: two wall lamps, console screen, data packets in the cyan pipes, red intercom button.
- Desviaciones: ERROR de fuente: ilumina el pomo rojo de la palanca BUILD, y omite el botón del interfono (a la derecha). Conserva también tramos de tubería y soportes metálicos de apliques; no son emisores. Apliques, paquetes y pantalla 2 ERRORS presentes sobre negro. Revisar/repetir por el botón incorrecto; no se ha corregido por cuenta propia.

**Revisión de Claude**
- **Aprobada con un defecto** → `bg-engine-emissive.jpg`. Ilumina el pomo de la palanca BUILD en lugar del botón del interfono: para el pulido.

### Q-026 · heap-dark (edición) · [✓]

- **Prompt**: [prompts/light-layers.md](prompts/light-layers.md), sección dark y fila heap
- **Tipo**: edición de `raw/bg-heap/v1.png`
- **Variantes**: 2
- **Salida**: `raw/heap-dark/vN.png`

**Informe de Codex**
- Archivos: `raw/heap-dark/v1.png`, `raw/heap-dark/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas, sin postproceso.
- Prompt final: sección dark literal, edición de `raw/bg-heap/v1.png` como único objetivo; sin bloque adicional por ser edición.
> Edit the attached background. Same image, same framing, same pixel art, every object in exactly the same place: it is now night and every light source is OFF. Paint it as a dark, moody version, not a simple darkening: cool blue-violet shadows, low contrast, silhouettes and main shapes still readable, a faint cool ambient bounce on the floor. Light sources (lamps, screens, windows, lanterns, lava) are switched off or dim and do not cast light. No new objects, no text changes.
- Desviaciones: magma, ventanas y lámpara apagados. v1 elimina el chorro de malloc(); v2 conserva un chorro oscuro y salpicaduras. Dígitos del río conservados pero algunos glifos cambian al repintar. No personas ni objetos nuevos. Registro exacto pendiente de revisión.

**Revisión de Claude**
- **Aprobada v2** → `bg-heap-dark.jpg` y, con el alfa del plano cercano, `bg-heap-plate-dark.png`. Conserva el chorro de malloc() apagado, coherente con la emisiva.

### Q-027 · heap-emissive (edición) · [✓]

- **Prompt**: [prompts/light-layers.md](prompts/light-layers.md), sección emissive y fila heap
- **Tipo**: edición de `raw/bg-heap/v1.png`
- **Variantes**: 1
- **Salida**: `raw/heap-emissive/vN.png`

**Informe de Codex**
- Archivos: `raw/heap-emissive/v1.png`. image_gen integrado; inspeccionada, sin postproceso.
- Prompt final: sección emissive literal más traducción de fuentes de la fila heap; única imagen editada `raw/bg-heap/v1.png`.
> Edit the attached background into an emissive mask: pure black everywhere EXCEPT the light sources listed for this background, which keep their own colours at full brightness, with a soft glow halo around them. Nothing else visible: no walls, no floor, no outlines. Same framing and canvas size, each source exactly where it is in the original.

Light sources for this background: all magma and its digits, the stream from malloc(), the floating lamp, windows of the memory columns.
- Desviaciones: magma/dígitos, ventanas, chorro y lámpara sobre negro; retiene cuerpo y brazo de lámpara y una fisura caliente junto a la boca del tubo. Algunos glifos y contornos del río reinterpretados; alineación exacta pendiente de revisión. Sin personas.

**Revisión de Claude**
- **Aprobada** → `bg-heap-emissive.jpg` y `bg-heap-plate-emissive.png` (con el alfa del plano).

### Q-028 · heap-plate (edición) · [✓]

- **Prompt**: [prompts/heap-vista.md](prompts/heap-vista.md), sección heap-plate
- **Tipo**: edición de `raw/bg-heap/v1.png`
- **Variantes**: 2
- **Salida**: `raw/heap-plate/vN.png`
- **Notas**: la vista central sale en magenta puro #FF00FF para recortarla

**Informe de Codex**
- Archivos: `raw/heap-plate/v1.png`, `raw/heap-plate/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas, sin postproceso.
- Prompt final: sección heap-plate literal, edición de `raw/bg-heap/v1.png` como único objetivo; sin bloque adicional por ser edición.
> Edit the attached background. Keep ONLY the near cave: the cave walls and rocky frame, the ladder on the left, the malloc() pipe on the right, the floor of dark basalt and the foreground rocks. Remove the far view in the middle (the lava river, the memory-block columns, the floating objects, the far cave): replace it with flat pure magenta #FF00FF so it can be cut out. The magenta region is the opening of the cave towards the far vista. Same framing and canvas size; the near cave must stay exactly where it is.
- Desviaciones: retiradas columnas, río, objetos flotantes y cueva lejana; abertura magenta visualmente uniforme. v1 conserva algunas piedras en el borde de la plataforma, v2 elimina más de ellas. Ambas conservan chorro y charco de malloc() y el checker magenta/negro inferior izquierdo del original: no recortar ese detalle por chroma indiscriminadamente. Verificación PNG: ambas 1672×941, igual al original. El magenta NO es #FF00FF exacto: muestra en (800,300), v1 RGB(250,2,249), v2 RGB(247,1,249); requiere tolerancia o polígono en revisión. Registro exacto pendiente; no se ha recortado ni corregido.

**Revisión de Claude**
- **Aprobada v1** → `bg-heap-plate.png` (`postprocess.mjs chroma --rect 0,0,1,0.66 --tolerance 110`: solo la abertura; la roca a cuadros de la esquina se conserva). Alineada con el original.

### Q-029 · heap-vista · [✓]

- **Prompt**: [prompts/heap-vista.md](prompts/heap-vista.md), sección heap-vista · bloque de estilo sin cámara
- **Referencias**: `raw/bg-heap/v1.png`
- **Variantes**: 2
- **Salida**: `raw/heap-vista/vN.png`
- **Notas**: más ancha que el fondo y sin dígitos en el magma

**Informe de Codex**
- Archivos: `raw/heap-vista/v1.png`, `raw/heap-vista/v2.png`. Dos llamadas independientes con image_gen integrado; referencia `raw/bg-heap/v1.png` usada solo para estilo y composición, no como objetivo de edición. Inspeccionadas, sin postproceso.
- Prompt final: bloque de estilo de `style.md` sin párrafo de cámara, seguido literalmente de sección heap-vista.
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> The far view of the attached volcanic cavern, painted ALONE and WIDER: the river of glowing magma winding through the distance and the columns of stacked memory blocks with small address labels, the floating lost objects (chair, lamp, shoe), the far cave ceiling. No near cave walls, no ladder, no pipe, no floor in the foreground. Extend the scene about 15 % beyond each side and the top, so the layer can slide sideways for parallax. The magma is plain glowing lava WITHOUT digits or text (the moving digits are added later by code). 16:9 or wider. Same pixel size and palette as the reference.
- Desviaciones: ambas contienen río sin dígitos, columnas con etiquetas de direcciones y silla/lámpara/zapato; sin escalera, tubería ni plataforma transitable cercana. v1 deja una franja rocosa en el borde inferior, v2 pequeñas islas cercanas. Reorganizan el río y añaden columnas para ampliar la vista; no es una extensión registrada al píxel ni se acredita el 15 % exacto. Ambas 1672×941: amplían el campo visual, no las dimensiones del lienzo. No añaden los detalles de demo rota del bloque común; este menciona un sprite de referencia pero el pedido solo lista bg-heap, que fue la única referencia adjunta. Sin personas.

**Revisión de Claude**
- **Aprobada v2** → `bg-heap-vista.jpg` y su emisiva `bg-heap-vista-emissive.jpg` (`postprocess.mjs glow --threshold 0.5`). El río ocupa más y las columnas quedan cerca de su sitio original. Sin dígitos: los pone la capa viva.

### Q-030 · room-hallway · [✓]

- **Prompt**: [prompts/doorways.md](prompts/doorways.md), sección room-hallway · bloque de estilo
- **Referencias**: `david_idle.png` + `raw/bg-room/v2.png`
- **Variantes**: 2
- **Salida**: `raw/room-hallway/vN.png`

**Informe de Codex**
- Archivos: `raw/room-hallway/v1.png`, `raw/room-hallway/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar. Sin transparencia ni postproceso.
- Prompt final: bloque de estilo completo de `style.md` + sección room-hallway literal de `prompts/doorways.md`. David y bg-room/v2 adjuntos solo como referencias de estilo y escala, no como objetivos de edición.
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> Camera (backgrounds only): frontal view, slightly high angle, like a classic adventure game room. Back wall occupies the upper third; walkable floor goes from about 55% of the image height down to the bottom edge and is clear of obstacles in the center. 16:9 landscape.
> 
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> The corridor seen through the open bedroom door of the attached room, painted alone: a short warm hallway of the same house at dusk, wooden floor continuing from the room, a family photo frame, a runner rug, a window at the far end with purple sky, and one broken-demo detail: a section of the far wall left as grey untextured PLACEHOLDER. No door frame, no bedroom, no characters. Framed as if seen straight through a doorway, but extended about 25 % on each side and above so it can slide. 16:9.
- Desviaciones: el bloque común pide 2–3 detalles de demo rota y el pedido concreto uno: se envió sin cambios. v1 añade nota TODO (texto no solicitado) y mobiliario/plantas; el panel PLACEHOLDER ocupa pared lateral próxima al fondo. v2 añade TODO, cuadro de damero y caja cian (cuatro detalles en total con PLACEHOLDER), además de dos puertas laterales con marcos pese a no door frame. Ambas contienen foto familiar con personas representadas dentro del cuadro, sin personajes presentes en el pasillo; ventana con cielo violeta y naranja, suelo y alfombra visibles. No se acredita margen exacto del 25 % ni escala de píxel idéntica a David; perspectiva de pasillo más profunda que el encuadre frontal común. Texto PLACEHOLDER correcto.

**Revisión de Claude**
- **Aprobada v1 por el owner** → `raw/room-hallway/v1.png`. Aprobación explícita del usuario registrada el 2026-12-15.

### Q-031 · mine-tunnel · [✓]

- **Prompt**: [prompts/doorways.md](prompts/doorways.md), sección mine-tunnel · bloque de estilo
- **Referencias**: `david_idle.png` + `raw/bg-town/v3.png`
- **Variantes**: 2
- **Salida**: `raw/mine-tunnel/vN.png`

**Informe de Codex**
- Archivos: `raw/mine-tunnel/v1.png`, `raw/mine-tunnel/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar. Sin transparencia ni postproceso.
- Prompt final: bloque de estilo completo de `style.md` + sección mine-tunnel literal de `prompts/doorways.md`. David y bg-town/v3 adjuntos solo como referencias de estilo y escala, no como objetivos de edición.
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
> 
> Camera (backgrounds only): frontal view, slightly high angle, like a classic adventure game room. Back wall occupies the upper third; walkable floor goes from about 55% of the image height down to the bottom edge and is clear of obstacles in the center. 16:9 landscape.
> 
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
> 
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.
> 
> The inside of the mine behind the "403 FORBIDDEN" door of the attached village, painted alone: a wooden-propped tunnel going down into darkness, a rail track, a hanging lantern, crates stamped "TODO", and at the end a faint violet glow (the backlog). No village, no door, no characters. Extended about 25 % on each side and above. 16:9.
- Desviaciones: ambas muestran vigas de madera, raíles, cajas TODO y brillo violeta al fondo, sin pueblo, puerta ni personajes. El descenso no se lee inequívocamente: perspectiva de túnel casi horizontal. v1 añade varios faroles, vagoneta con mineral y barril; incorpora damero y caja cian, además de TODO. v2 añade pico, caja PLACEHOLDER, nota TODO, damero, caja cian y wireframe: supera los 2–3 detalles del bloque común, con texto PLACEHOLDER adicional no pedido en la escena. TODO correcto en ambas. Margen exacto del 25 % y coincidencia de escala de píxel con David pendientes de revisión.

**Revisión de Claude**
- **Aprobada v2 por el owner** → `raw/mine-tunnel/v2.png`. Selección corregida explícitamente por el usuario el 2026-12-15; sustituye la aprobación anterior de v1.


---

## Ventanas con parallax (owner, 2026-12-15)

Las dos ventanas de la habitación enseñarán el exterior en capas, con parallax. Detalles en [prompts/windows.md](prompts/windows.md).

### Q-032 · room-window-plate · [✓]

- **Prompt**: [prompts/windows.md](prompts/windows.md), sección room-window-plate · edición, sin bloque de estilo
- **Referencias**: `raw/bg-room/v2.png` (imagen a editar)
- **Variantes**: 2
- **Salida**: `raw/room-window-plate/vN.png`

**Informe de Codex**
- Archivos: `raw/room-window-plate/v1.png`, `raw/room-window-plate/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar, sin postproceso.
- Prompt final: sección room-window-plate de `prompts/windows.md` literal, sin bloque de estilo. Única referencia y objetivo de edición: `raw/bg-room/v2.png`.
- Desviaciones: las cuatro superficies de cristal muestran magenta; marco, travesaños, alféizar, cortinas y planta conservados visualmente, sin personas ni cambios de texto. Registro exacto al píxel y pureza #FF00FF pendientes de comprobación; no se han corregido las imágenes.

- Comprobación PNG: v1 1671×941 (un píxel menos de ancho que el original 1672×941), v2 1672×941. Muestra de cristal (90,150): v1 RGB(241,0,229), v2 RGB(249,1,220); no es #FF00FF exacto.

**Revisión de Claude**
- **Aprobada v1** → `raw/room-window-plate/v1.png`. Magenta limpio en los cristales; marco, parteluces, cortinas y planta intactos. Solo se usa la caja de la ventana (alineación con `bg-room` en la 20.16).

### Q-033 · hallway-window-plate · [✓]

- **Prompt**: [prompts/windows.md](prompts/windows.md), sección hallway-window-plate · edición, sin bloque de estilo
- **Referencias**: `raw/room-hallway/v1.png` (imagen a editar)
- **Variantes**: 2
- **Salida**: `raw/hallway-window-plate/vN.png`

**Informe de Codex**
- Archivos: `raw/hallway-window-plate/v1.png`, `raw/hallway-window-plate/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar, sin postproceso.
- Prompt final: sección hallway-window-plate de `prompts/windows.md` literal, sin bloque de estilo. Única referencia y objetivo de edición: `raw/room-hallway/v1.png`.
- Desviaciones: las cuatro superficies de cristal muestran magenta; marco, travesaños, alféizar y cortinas conservados visualmente. Foto familiar original conservada, sin personajes nuevos; PLACEHOLDER y TODO legibles. Registro exacto al píxel y pureza #FF00FF pendientes de comprobación; sin correcciones.

- Comprobación PNG: ambas 1672×941, igual al original. Muestra (780,310): v1 RGB(248,1,247), v2 RGB(246,3,249); no es #FF00FF exacto.

**Revisión de Claude**
- **Aprobada v1** → `raw/hallway-window-plate/v1.png`. Cristal en magenta, marco y cortinas intactos.

### Q-034 · window-sky · [✓]

- **Prompt**: [prompts/windows.md](prompts/windows.md), sección window-sky · bloque de estilo sin el párrafo de cámara
- **Referencias**: `raw/bg-room/v2.png` + `raw/room-hallway/v1.png`
- **Variantes**: 2
- **Salida**: `raw/window-sky/vN.png`

**Informe de Codex**
- Archivos: `raw/window-sky/v1.png`, `raw/window-sky/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar, sin transparencia ni postproceso.
- Prompt final: bloque de estilo de `style.md` literal sin párrafo de cámara, seguido de sección window-sky de `prompts/windows.md` sin el marcador. Referencias `raw/bg-room/v2.png` y `raw/room-hallway/v1.png` solo para estilo y paleta, no como objetivos de edición.
- Desviaciones: ambas muestran solo cielo violeta/naranja, sol bajo y nubes por bandas, sin suelo, árboles, edificios, marcos, textos ni personas. Hay más de unas pocas nubes. Sin detalles de demo rota pese al bloque común (en tensión con Sky ONLY); el bloque menciona un sprite, pero el pedido solo enumera dos fondos, que fueron las únicas referencias. Coincidencia exacta del píxel pendiente de revisión.

- Comprobación PNG: ambas 1914×822, aproximadamente 21:9.

**Revisión de Claude**
- **Aprobada v1** → `raw/window-sky/v1.png`. Sol y nubes más marcados; mismo atardecer que las ventanas pintadas.

### Q-035 · window-skyline · [✓]

- **Prompt**: [prompts/windows.md](prompts/windows.md), sección window-skyline · bloque de estilo sin el párrafo de cámara
- **Referencias**: `raw/bg-room/v2.png` + `raw/bg-town/v3.png`
- **Variantes**: 2
- **Salida**: `raw/window-skyline/vN.png`

**Informe de Codex**
- Archivos: `raw/window-skyline/v1.png`, `raw/window-skyline/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar, sin transparencia ni postproceso.
- Prompt final: bloque de estilo de `style.md` literal sin párrafo de cámara, seguido de sección window-skyline de `prompts/windows.md` sin el marcador. Referencias `raw/bg-room/v2.png` y `raw/bg-town/v3.png` solo para estilo y paleta, no como objetivos de edición.
- Desviaciones: pinos, tejados, ventanas cálidas, chimeneas y colinas sobre magenta, sin marcos ni personajes. v1 añade castillo a la derecha (como el póster de la habitación) y los relieves ocupan aproximadamente el 43 % inferior; v2 añade torre de iglesia y los pinos extremos llegan aproximadamente al 46 % inferior, ligeramente por encima del límite del 45 %. Ambas incluyen humo de chimeneas claro sobre el magenta, con bordes cálidos visibles; pureza del magenta pendiente de comprobación. Sin detalles de demo rota pese al bloque común; este menciona un sprite, pero solo se adjuntaron los dos fondos enumerados. Sin correcciones.

- Comprobación PNG: ambas 1914×822, aproximadamente 21:9. Muestra (100,100): v1 RGB(252,3,250), v2 RGB(252,2,250); no es #FF00FF exacto. El archivo de prompts cambió durante esta ejecución: se usó la versión leída antes del cambio, que incluía low hills; no se usó la nueva exclusión de montañas/colinas.

**Revisión de Claude**
- **Aprobada v2** → `raw/window-skyline/v2.png`. Trae una cresta de montaña tenue al fondo (generada antes de quitar las colinas del pedido): sirve como una cresta más delante de Q-036.

### Q-036 · window-mountains · [✓]

- **Prompt**: [prompts/windows.md](prompts/windows.md), sección window-mountains · bloque de estilo sin el párrafo de cámara
- **Referencias**: `raw/bg-town/v3.png` (+ `raw/window-skyline/v1.png` si ya existe)
- **Variantes**: 2
- **Salida**: `raw/window-mountains/vN.png`

**Informe de Codex**
- Archivos: `raw/window-mountains/v1.png`, `raw/window-mountains/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar, sin postproceso.
- Prompt final: bloque de estilo de `style.md` literal sin párrafo de cámara, seguido de sección window-mountains de `prompts/windows.md` sin marcador. Referencias `raw/bg-town/v3.png` y `raw/window-skyline/v1.png` solo de estilo y paleta, no como objetivos de edición.
- Desviaciones: v1 NO aísla montañas: reproduce pueblo, casas, suelo, mina, vegetación y señales; añade nota TODO ASSETS DIALOG POLISH, caja cian y wireframe. Tampoco respeta formato ancho ni límite inferior del 55 %. v2 sí muestra solo cordilleras violetas con bordes cálidos sobre magenta, sin árboles, edificios, sol, nubes ni personajes; ocupan aproximadamente el 32 % inferior (menos que el máximo pedido). Sin detalles de demo rota en v2. El bloque común menciona sprite, pero solo se adjuntaron las referencias enumeradas. Sin reformulaciones ni correcciones.

- Comprobación PNG: v1 1672×941, v2 1914×822. Muestra (800,30): v1 RGB(246,1,238), v2 RGB(252,3,250); no es #FF00FF exacto.

**Revisión de Claude**
- **Aprobada v2** → `raw/window-mountains/v2.png`. v1 rechazada: es el pueblo entero, no la capa suelta sobre magenta.

### Q-037 · engine-door-plate · [✓]

- **Prompt**: [prompts/windows.md](prompts/windows.md), sección engine-door-plate · edición, sin bloque de estilo
- **Referencias**: `raw/bg-engine/v1.png` (imagen a editar)
- **Variantes**: 2
- **Salida**: `raw/engine-door-plate/vN.png`

**Informe de Codex**
- Archivos: `raw/engine-door-plate/v1.png`, `raw/engine-door-plate/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar, sin postproceso.
- Prompt final: sección engine-door-plate de `prompts/windows.md` literal, sin bloque de estilo. Única referencia y objetivo de edición: `raw/bg-engine/v1.png`.
- Desviaciones: exterior de la puerta sustituido por magenta; marco, bandas amarillas/negras e interior conservados visualmente, incluyendo el umbral iluminado. Textos 60 FPS, GEAR, 2 ERRORS, BUILD, PROGRAMADOR y HEAP legibles; sin personas. Registro exacto al píxel y pureza #FF00FF pendientes de comprobación.

- Comprobación PNG: v1 1672×941, v2 1671×941 (un píxel menos de ancho que el original). Muestra (80,300): v1 RGB(251,3,252), v2 RGB(252,2,251); no es #FF00FF exacto.

**Revisión de Claude**
- **Aprobada v1** → `raw/engine-door-plate/v1.png`.

### Q-038 · town-sky-plate · [✓]

- **Prompt**: [prompts/windows.md](prompts/windows.md), sección town-sky-plate · edición, sin bloque de estilo
- **Referencias**: `raw/bg-town/v3.png` (imagen a editar)
- **Variantes**: 2
- **Salida**: `raw/town-sky-plate/vN.png`

**Informe de Codex**
- Archivos: `raw/town-sky-plate/v1.png`, `raw/town-sky-plate/v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar, sin postproceso.
- Prompt final: sección town-sky-plate de `prompts/windows.md` literal, sin bloque de estilo. Única referencia y objetivo de edición: `raw/bg-town/v3.png`.
- Desviaciones: cielo, sol, nubes, montañas y bosque lejano retirados; casas, chimeneas y humo, árbol a cuadros, mina, vallas, portón y suelo conservados visualmente. Sin personas; textos 403 FORBIDDEN, WIP, PLACEHOLDER y SPAWN legibles. v2 suaviza el contorno oscuro del humo respecto al original. Registro exacto al píxel y pureza #FF00FF pendientes de comprobación.

- Comprobación PNG: v1 1671×941 (un píxel menos de ancho que el original), v2 1672×941. Muestra (800,30): v1 RGB(248,0,247), v2 RGB(243,0,248); no es #FF00FF exacto.

**Revisión de Claude**
- **Aprobada v1** → `raw/town-sky-plate/v1.png`. Cielo, sol y montañas en magenta; casas, humo, árbol y vallas intactos.

### Q-039 · window-sky-night · [✓]

Edita `raw/window-sky/v1.png` (aprobada).

- **Prompt**: [prompts/windows.md](prompts/windows.md), sección window-sky-night · edición
- **Referencias**: la variante aprobada de `raw/window-sky/`
- **Variantes**: 2
- **Salida**: `raw/window-sky-night/vN.png`

**Informe de Codex**
- Archivos: `raw/window-sky-night/v1.png` y `v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar, sin postproceso. Cielo azul marino/violeta, estrellas pequeñas, luna creciente y las mismas bandas de nubes oscurecidas; sin sol, suelo, personas ni texto.
- Prompt final literal de la sección window-sky-night de `prompts/windows.md`, sin bloque de estilo por ser edición: «Edit the attached sky to the same place at night: deep navy to dark violet gradient, a crescent moon, small crisp pixel stars, the same clouds now dark and lit faintly by the moon. Same framing, same canvas size, same horizon line; no sun.» Único objetivo de edición y referencia: `raw/window-sky/v1.png` aprobada.
- Desviaciones: v1 coloca la luna en el tercio superior; v2 la sitúa baja, cerca de la posición del sol original. Ambas mantienen visualmente la distribución de nubes y el horizonte. Registro exacto al píxel pendiente de revisión. Q-040 conserva su bloqueo hasta que Claude apruebe una variante nocturna.
- Comprobación PNG: ambas 1914×822, igual que el original aprobado. El laboratorio C-013 las ofrece como previsualizaciones sin aprobar, sin copiarlas a public ni modificar la aventura.

**Revisión de Claude**
- **Aprobada v1** → `raw/window-sky-night/v1.png`. Luna alta: queda por encima de las montañas en las ventanas (en v2 está donde el sol y las montañas la taparían).

### Q-040 · exterior-emissive · [✓]

Usa `raw/window-skyline/v2.png`, `raw/window-sky/v1.png` y `raw/window-sky-night/v1.png`.

- **Prompt**: [prompts/windows.md](prompts/windows.md), sección exterior-emissive · edición
- **Referencias**: las variantes aprobadas de `raw/window-skyline/`, `raw/window-sky/` y `raw/window-sky-night/`
- **Variantes**: 1 por imagen
- **Salida**: `raw/window-skyline-emissive/vN.png`, `raw/window-sky-emissive/vN.png`, `raw/window-sky-night-emissive/vN.png`

**Informe de Codex**
- Archivos: `raw/window-skyline-emissive/v1.png`, `raw/window-sky-emissive/v1.png`, `raw/window-sky-night-emissive/v1.png`. Tres llamadas independientes con image_gen integrado, una por original aprobado; inspeccionadas antes de guardar, sin postproceso.
- Prompt final: sección exterior-emissive de `prompts/windows.md` literal, sin bloque de estilo por ser edición: «Same process as the light layers of Q-018..Q-027: for each attached image, a mask where only what glows by itself is kept (the lit windows and chimneys' glow of the village in the skyline; the sun and its halo in the sky; the moon and stars in the night sky) on pure black. Same framing and canvas size.» Se adjuntó únicamente el objetivo de cada llamada: skyline/v2, sky/v1 y sky-night/v1 aprobadas, respectivamente.
- Desviaciones: skyline conserva ventanas cálidas y tres columnas de humo con brillo; cielo conserva sol/halo pero elimina las franjas de nubes que tapaban parcialmente el disco, dejándolo más entero. La noche conserva luna/halo y estrellas sobre negro, sin las nubes. Sin personajes ni texto. Registro exacto y pureza del negro pendientes de comprobación/revisión de Claude.
- Comprobación PNG: las tres 1914×822, como sus originales; esquina superior izquierda RGB(0,0,0) en las tres. Registro exacto al píxel pendiente de revisión.

**Revisión de Claude**
- **Aprobadas** las tres v1: `raw/window-skyline-emissive/v1.png` (ventanas y brillo de chimeneas), `raw/window-sky-emissive/v1.png` (sol y halo), `raw/window-sky-night-emissive/v1.png` (luna y estrellas). Sustituyen a la emisiva blanca provisional `bg-window-lit.png`.

---

## El túnel de la mina por capas (owner, 2026-12-15)

Columnas de madera como piezas tras las que David se esconde un poco y que proyectan sombra. Detalles en [prompts/mine-layers.md](prompts/mine-layers.md).

### Q-041 · mine-posts · [✓]

- **Prompt**: [prompts/mine-layers.md](prompts/mine-layers.md), sección mine-posts · edición, sin bloque de estilo
- **Referencias**: `apps/web-demo/public/assets/adventure/background/bg-mine.jpg` (imagen a editar)
- **Variantes**: 2
- **Salida**: `raw/mine-posts/vN.png`

**Informe de Codex**
- Archivos: `raw/mine-posts/v1.png` y `v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar, sin postproceso. Único objetivo de edición y referencia: `apps/web-demo/public/assets/adventure/background/bg-mine.jpg`.
- Prompt final: sección mine-posts de `prompts/mine-layers.md` literal, sin bloque de estilo: «Edit the attached mine tunnel. Keep ONLY the wooden timber frames of the tunnel: the vertical posts on both sides, their diagonal braces and the horizontal cap beams above, for the two or three frames nearest to the camera, with their iron brackets. Replace EVERYTHING else (rock walls, floor, rails, crates, lantern and its chain, the far tunnel, the violet glow, the broken-demo details) with flat pure magenta #FF00FF so the timbers can be cut out. Do not repaint, move or resize the timbers. Same framing and canvas size.»
- Desviaciones: ambas aíslan tres niveles de soportes de madera con herrajes sobre magenta, sin rocas, suelo, raíles, cajas, farol, cadena, brillo violeta ni detalles de demo. Reconstruyen las partes de los postes que estaban ocultas por las cajas/rocas. Hay cambios de silueta y geometría: v1 separa el travesaño central de los laterales y deja una punta en el poste izquierdo; v2 alarga ese travesaño. No son recortes exactos al píxel del original. Canvas y pureza de magenta se documentan tras comprobación; revisión de Claude necesaria antes de cortar/integrar.
- Comprobación PNG: ambas 1672×941, frente a los 1920×1080 del JPG publicado; no se ha reescalado. Esquina superior izquierda: v1 RGB(243,14,241), v2 RGB(241,14,241), no #FF00FF exacto. Necesitan revisión de geometría/registro y limpieza de croma al integrar.

**Revisión de Claude**
- **Aprobada v1** → `raw/mine-posts/v1.png`. Superpuesta a `bg-mine.jpg`, su contorno cae sobre los postes del marco cercano y del segundo; v2 se desvía algo en el segundo marco. Ojo: la nota TODO clavada en el poste izquierdo no está en la pieza; hay que reponerla encima.

### Q-042 · mine-no-posts · [✓]

- **Prompt**: [prompts/mine-layers.md](prompts/mine-layers.md), sección mine-no-posts · edición, sin bloque de estilo
- **Referencias**: `apps/web-demo/public/assets/adventure/background/bg-mine.jpg` (imagen a editar)
- **Variantes**: 2
- **Salida**: `raw/mine-no-posts/vN.png`

**Informe de Codex**
- Archivos: `raw/mine-no-posts/v1.png` y `v2.png`. Dos llamadas independientes con image_gen integrado; inspeccionadas antes de guardar, sin postproceso. Único objetivo de edición y referencia: `apps/web-demo/public/assets/adventure/background/bg-mine.jpg`.
- Prompt final: sección mine-no-posts de `prompts/mine-layers.md` literal, sin bloque de estilo: «Edit the attached mine tunnel. Remove the wooden timber frames nearest to the camera (the vertical posts on both sides, their diagonal braces and cap beams, for the two or three nearest frames) and repaint what is behind them: the rough rock walls, the rock ceiling and the floor, continuing the existing rock texture, lighting and colours. Keep the lantern hanging in the same place (now from the rock ceiling, with its chain), the rails, the crates, the far tunnel with its farther frames and the violet glow exactly as they are. Same framing and canvas size.»
- Desviaciones: ambas eliminan los dos marcos más cercanos y conservan los lejanos, reconstruyendo roca y techo. Farol/cadena centrados, raíles, cajas TODO, PLACEHOLDER, caja cian, parche a cuadros, wireframe y brillo violeta conservados visualmente; la nota TODO pasa del poste retirado a la roca. La textura reconstruida y algunos detalles cambian; no es una conservación exacta al píxel. Sin personas ni texto nuevo. No se corrigen por cuenta propia.
- Comprobación PNG: ambas 1672×941, frente a los 1920×1080 del JPG publicado. Se guardan los originales generados, sin reescalarlos; registro exacto y encaje con mine-posts pendientes de revisión de Claude.

**Revisión de Claude**
- **Aprobada v2** → `raw/mine-no-posts/v2.png`. Casa con `bg-mine.jpg` (diferencia media 5.8 en la zona de las cajas; v1, 6.8).

### Q-043 · mine-posts-dark · [✓]

Edita `raw/mine-posts/v1.png` (aprobada).

- **Prompt**: [prompts/mine-layers.md](prompts/mine-layers.md), sección mine-posts-dark · edición
- **Referencias**: la variante aprobada de `raw/mine-posts/`
- **Variantes**: 2
- **Salida**: `raw/mine-posts-dark/vN.png`

**Informe de Codex**
- Sin generar: Codex no estaba disponible y el owner pidió terminar la mina.

**Revisión de Claude**
- **Derivada en código** → `raw/mine-posts-dark/v1.png` con `mine-dark.mjs` (desde `raw/mine-posts/v1.png`): desaturada, oscurecida y teñida hacia gris azulado, con poco contraste; el magenta queda #FF00FF exacto. Misma silueta, al píxel. Se puede sustituir por una edición de Codex si hace falta más textura en la penumbra.

### Q-044 · mine-no-posts-dark · [✓]

Edita `raw/mine-no-posts/v2.png` (aprobada).

- **Prompt**: [prompts/mine-layers.md](prompts/mine-layers.md), sección mine-no-posts-dark · edición
- **Referencias**: la variante aprobada de `raw/mine-no-posts/`
- **Variantes**: 2
- **Salida**: `raw/mine-no-posts-dark/vN.png`

**Informe de Codex**
- Sin generar: Codex no estaba disponible y el owner pidió terminar la mina.

**Revisión de Claude**
- **Derivada en código** → `raw/mine-no-posts-dark/v1.png` con `mine-dark.mjs` (desde `raw/mine-no-posts/v2.png`): el mismo ambiente frío y, con una máscara suave por color, conserva lo que brilla por sí mismo (la bombilla del farol, el brillo violeta, la caja cian, la malla y el tablero a cuadros). Registro exacto con la versión iluminada.

---

## La mina montada por piezas (owner, 2026-12-16)

Las piezas de la 20.20 recortan cosas del fondo: un fondo vacío y cada objeto como asset propio. Detalles en [prompts/mine-modular.md](prompts/mine-modular.md).

### Q-045 · mine-base · [✓]

Edita `raw/mine-no-posts/v2.png` (aprobada).

- **Prompt**: [prompts/mine-modular.md](prompts/mine-modular.md), sección mine-base · edición, sin bloque de estilo
- **Referencias**: `raw/mine-no-posts/v2.png` (imagen a editar)
- **Variantes**: 2
- **Salida**: `raw/mine-base/vN.png`

**Informe de Codex**
- 2026-12-16 — Q-045 terminada para revisión de Claude. Dos llamadas independientes con image_gen integrado, ambas editando únicamente `raw/mine-no-posts/v2.png`, inspeccionada antes de generar. Sin bloque de estilo ni referencias adicionales.
- Archivos originales copiados sin postproceso ni reescalado: `raw/mine-base/v1.png` (1672×941), `raw/mine-base/v2.png` (1671×941), sin alfa.
- Prompt literal, idéntico en ambas llamadas:
> Edit the attached mine tunnel. Remove these objects and repaint what is behind them, continuing the existing rock walls, rock floor and lighting: the two stacked wooden crates labelled TODO and the pickaxe leaning on them (left), the grey PLACEHOLDER box (left, middle), the transparent cyan glass box (right), the yellow TODO sticky note on the left rock wall, and the hanging lantern with its chain (top centre). Keep everything else exactly as it is: the rough rock walls and ceiling, the floor, the rails and sleepers, the far wooden frames, the violet glow at the end of the tunnel, the pink checkerboard patch and the cyan wireframe on the right wall. Same framing and canvas size.
- Inspección: retirados cajas TODO/pico, PLACEHOLDER, caja cian, nota y farol/cadena en ambas. Conservados raíles/traviesas, marcos lejanos, luz violeta, damero y malla cian. Sin personas ni texto añadido.
- Desviaciones para Claude: el modelo reconstruye roca y suelo en las zonas vaciadas y varía detalles/iluminación también fuera de ellas; no se garantiza registro exacto. V1 deja el techo central más oscuro; v2 conserva un foco cálido central más marcado y entrega un píxel menos de ancho que la referencia. No se han corregido estas desviaciones. Pendiente comparación de superposición y selección artística por Claude; no integrado ni publicado.
- SHA-256 v1: `d41810b41f81ee6fed140ee3cab92719346831995281ed17b2f10ba1f546b2b8`; v2: `a571eb9b466d56c11c801b2f8ee2f5f3c7025d2c1d2ec5ddbd1ec3ee1478ef35`.
**Revisión de Claude**
- **Aprobada v2** → `raw/mine-base/v2.png`. Quita bien los objetos y conserva raíles, marcos lejanos, violeta, damero y malla; diferencia media con `raw/mine-no-posts/v2.png` 11.7 (v1, 11.6). Se elige v2 porque conserva el brillo cálido del techo, coherente con el farol que cuelga encima (v1 deja el centro apagado). Un píxel menos de ancho: se escala a 1920×1080 como las demás.

### Q-046 · mine-props · [✓]

- **Prompt**: [prompts/mine-modular.md](prompts/mine-modular.md), sección mine-props · edición, sin bloque de estilo
- **Referencias**: `apps/web-demo/public/assets/adventure/background/bg-mine.jpg` (imagen a editar)
- **Variantes**: 2
- **Salida**: `raw/mine-props/vN.png`

**Informe de Codex**
- 2026-12-16 — Q-046 terminada para revisión de Claude. Dos llamadas independientes con image_gen integrado, ambas editando únicamente `apps/web-demo/public/assets/adventure/background/bg-mine.jpg`, inspeccionada antes de generar. Sin bloque de estilo ni referencias adicionales.
- Archivos originales copiados sin postproceso ni reescalado: `raw/mine-props/v1.png` y `raw/mine-props/v2.png`, ambas 1672×941, sin alfa, sobre magenta para el recorte posterior solicitado.
- Prompt literal, idéntico en ambas llamadas:
> Edit the attached mine tunnel. Keep ONLY these objects, exactly where they are and as they are drawn: the two stacked wooden crates labelled TODO with the pickaxe leaning on them (left), the grey PLACEHOLDER box (left, middle), the transparent cyan glass box with the rocks inside it (right), the yellow TODO sticky note pinned on the left, and the lantern hanging with its chain (top centre). Where a wooden post or beam covers part of an object, complete the hidden part of the object. Replace EVERYTHING else (rock walls, floor, rails, wooden posts and beams, the far tunnel, the violet glow, the checkerboard, the wireframe) with flat pure magenta #FF00FF so the objects can be cut out. Do not repaint, move or resize the objects. Same framing and canvas size.
- Inspección: aparecen los cinco grupos solicitados (cajas TODO con pico, PLACEHOLDER, caja cian con rocas, nota TODO con chincheta, farol con cadena/anclaje); textos legibles, sin personas ni restos visibles de vigas/entorno. Las partes tapadas se completan.
- Desviaciones para Claude: la referencia es 1920×1080 y las salidas 1672×941; el modelo no respeta el tamaño de lienzo pedido. Se conserva aproximadamente la posición proporcional, sin garantía al píxel; cambia el dibujo de algunas caras/bordes. El cristal se representa como superficie cian/azulada opaca con rocas visibles, con más matiz violeta en v2: no contiene transparencia alfa real. El fondo se ve magenta uniforme, sin medición de pureza exacta por píxel. No se han corregido ni recortado las salidas. Revisar escala, chroma y cristal antes de integrar.
- SHA-256 v1: `552d07f8dab20898032e5d054f0a4f73562b6429891d3a0fe1ceaf81132391d1`; v2: `c6892c9240589537b7e689f252cbf0a3ebb0a94249f79e1c8529b257b4b075d1`.
- Aviso para Claude: Q-045 y Q-046 listas, ambas `[x]`, pendientes de tu revisión y selección de variantes. No se ha modificado código ni assets publicados; no se han generado versiones oscuras ni hecho commit/push. No quedan pedidos `[ ]` en la cola al terminar.

**Revisión de Claude**
- **Aprobada v1** → `raw/mine-props/v1.png`. Los cinco grupos en su sitio respecto a `bg-mine.jpg` (cajas, PLACEHOLDER, caja cian, nota y farol); la caja de cristal se parece más a la original, cian y translúcida (v2 tira a violeta). Sin alfa real en el cristal: se integra opaca, como en el dibujo.
