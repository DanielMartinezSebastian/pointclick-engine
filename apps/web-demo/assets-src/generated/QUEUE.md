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

---

## Fase 24 — bosque nocturno con castillo (IDs `F-NNN`: los `Q-047..Q-051` de abajo son de la cinemática urbana)

F-047, F-048 y F-054 aprobados (2026-12-22); el resto desbloqueado. Estaban en `[-]` hasta que el owner autorizó la preproducción de la fase 24 ([plan](../../../../docs/phases/phase-24-night-forest-castle-demo/art-plan.md)). **Orden al desbloquearlos: F-047, F-048 y F-054 primero** (fijan paleta y trazo); el resto, tras aprobarse esas tres. Estos pedidos **no usan el bloque de estilo de Adventure**: llevan el bloque nocturno de [prompts/forest-night.md](prompts/forest-night.md). Referencia en todos: `apps/web-demo/public/assets/sprites/david/david_idle.png` (solo escala y trazo); desde F-049, además `raw/forest-castle/` y `raw/forest-main/` aprobadas, solo como paleta y trazo.

### F-047 · forest-sky · opaco · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-sky, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png`
- **Variantes**: 3
- **Salida**: `raw/forest-sky/vN.png`
- **Notas**: Fondo más lejano; marca la paleta nocturna. Sin magenta.

**Informe de Codex**
- 2026-12-22 — Tres llamadas independientes con image_gen integrado. Única referencia: `apps/web-demo/public/assets/sprites/david/david_idle.png`, cargada con view_image antes de generar, solo para escala y trazo; David no aparece.
- Archivos: `raw/forest-sky/v1.png`, `raw/forest-sky/v2.png`, `raw/forest-sky/v3.png`; 1672×941, opacos. Cada imagen inspeccionada antes de copiar; originales sin reescalado, recorte ni corrección.
- Prompt literal usado, idéntico en las tres llamadas (bloque nocturno + sección forest-sky, sin reformular):
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, matching the attached reference character sprite in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no blur, no photographic gradients, no painterly brush strokes, no anti-aliased smudges. Mood: eerie gothic fairy-tale forest at night, abandoned, quiet. Palette: muted forest greens, wet bark browns, cold blue-grey stone, with only sparse accents (amber windows, pale green wisps). Strong readable silhouettes at every depth; crooked, twisted trees; no cute or cartoon look.
> 
> IMPORTANT, the artwork is one layer of a parallax stack and is lit by a game engine afterwards: paint it EVENLY and NEUTRALLY lit, as if by a soft white light from the front, medium exposure, full readable detail. Do NOT paint cast shadows, pools of light, glow halos around lamps or windows, light rays, fog, mist or moon reflections. Windows, lantern glass and the moon are flat bright surfaces with no glow around them.
> 
> No characters or people, no animals in the foreground, no text, no watermark, no signature, no UI. 16:9 landscape. Compose the important content in the central 75% of the image and continue the scene with usable texture in the outer margin.
> 
> The night sky only, no ground, no trees, no horizon objects. Deep indigo at the top turning to dark teal near the bottom edge. One large pale moon as a flat disc with soft banded craters, upper right (centre of the disc at about 72% across, 22% down, diameter about 9% of the image width), no glow. Sparse small stars in clusters, a few thin horizontal cloud bands in banded pixel shading, one of them crossing the moon's lower edge. Keep the bottom 35% calm and dark (other layers cover it).
- Inspección: solo cielo, estrellas y nubes; disco lunar plano sin halo visible, sin horizonte, suelo, personas, animales, texto, magenta, rayos, niebla ni sombras proyectadas. Tercio inferior despejado.
- Desviaciones: las tres variantes incluyen más de las 2–3 bandas de nubes previstas en art-plan (aprox. 5–7 grupos), aunque la sección literal pide «a few». Luna de ~10–11 % del ancho frente al 9 % pedido; centro aprox. (72 %, 23–24 %) en v1/v3 y (73 %, 23 %) en v2. Cielo con transición suave además de bandas horizontales amplias, no exclusivamente sombreado a bandas. Exposición oscura propia del cielo solicitado. Tamaño de píxel respecto a David pendiente de revisión artística. Sin correcciones.
- SHA-256 v1: `f17dbae6ea0d0ad5fd36347c4f3da97f668a9db85e6d9c492da9404ac67d7297`; v2: `67580c8abab53af011fa8b2a5124b3f803890fb700a395e51c7c2c5d082f507e`; v3: `fb000789d56b325b9ca812404c66a1941293165013d3334ebdaffda608f844a7`.

**Revisión de Claude**
- **Aprobada v3** → `raw/forest-sky/v3.png`. Luna plana y limpia (sin halo), nubes legibles en bandas y una cruzando su borde inferior, tercio inferior calmo. v1 deja una franja clara bajo la luna; v2 tiene la luna más grande. Las nubes de más (5–7 grupos) no molestan: es el cielo más lejano y casi no se mueve. Luna a ~72 %, 24 %: sirve para orientar el haz de luna (ángulo −20°).

### F-048 · forest-castle · sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-castle, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png`
- **Variantes**: 3
- **Salida**: `raw/forest-castle/vN.png`
- **Notas**: Pieza clave: el castillo que se descubre al andar. Marca el trazo del resto.

**Informe de Codex**
- 2026-12-22 — Tres llamadas independientes con image_gen integrado. Única referencia: `apps/web-demo/public/assets/sprites/david/david_idle.png`, inspeccionada con view_image, solo escala y trazo. Sin fondos de Adventure.
- Archivos: `raw/forest-castle/v1.png`, `raw/forest-castle/v2.png`, `raw/forest-castle/v3.png`; 1672×941, opacos sobre magenta. Inspeccionadas antes de copiar, sin recorte, reescalado ni correcciones.
- Prompt literal usado, idéntico en las tres llamadas (bloque nocturno + forest-castle):
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, matching the attached reference character sprite in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no blur, no photographic gradients, no painterly brush strokes, no anti-aliased smudges. Mood: eerie gothic fairy-tale forest at night, abandoned, quiet. Palette: muted forest greens, wet bark browns, cold blue-grey stone, with only sparse accents (amber windows, pale green wisps). Strong readable silhouettes at every depth; crooked, twisted trees; no cute or cartoon look.
> 
> IMPORTANT, the artwork is one layer of a parallax stack and is lit by a game engine afterwards: paint it EVENLY and NEUTRALLY lit, as if by a soft white light from the front, medium exposure, full readable detail. Do NOT paint cast shadows, pools of light, glow halos around lamps or windows, light rays, fog, mist or moon reflections. Windows, lantern glass and the moon are flat bright surfaces with no glow around them.
> 
> No characters or people, no animals in the foreground, no text, no watermark, no signature, no UI. 16:9 landscape. Compose the important content in the central 75% of the image and continue the scene with usable texture in the outer margin.
> 
> A distant gothic castle on a rocky crag, seen from far away, frontal view. The castle sits at about 60% across, about 22% of the image width and 30% of its height: a tall keep, two slim towers with pointed roofs, one broken leaning tower, crenellated walls, a gatehouse with a dark arch, a ruined stone bridge on the left. 14 to 18 small windows as flat plain amber squares (no glow, no light on the walls). Behind it, low dark mountain ridges left and right in cold blue-grey. In front of the crag, a band of far black-green pine tops. Fill EVERYTHING below the pine tops, down to the bottom edge, with a flat very dark forest mass (opaque, no detail). Everything ABOVE the mountains and castle outline (the sky) is flat pure magenta #FF00FF.
- Inspección: castillo, dos torres apuntadas, torre rota inclinada, arco oscuro, puente izquierdo, montañas y pinos presentes. Ventanas ámbar planas, sin halos evidentes; no personas, animales, texto, rayos, niebla ni sombras proyectadas visibles. Sombreado de volumen y leves transiciones tonales presentes.
- Desviaciones: v1/v3 añaden grandes árboles cercanos, raíces y musgo en ambos bordes, ajenos a esta capa; la masa inferior no queda totalmente lisa. V1 deja magenta bajo un arco del puente, v3 en un hueco de la torre rota (no solo cielo). V2 conserva el relleno opaco bajo los pinos y no añade árboles cercanos. El castillo es mayor y más a la derecha: aprox. v1 30 % ancho × 38 % alto centrado al 66 %, v2 32 % × 33 % al 66 %, v3 28 % × 31 % al 64 % (pedido 22 % × 30 %, al 60 %); arco de entrada de ~40–50 px, mayor que los ~12 px equivalentes a 14/1920. Recuento visual de ventanas: aprox. 21 en v1, 21 en v2 y 24 en v3, superior a 14–18. El puente conserva arcos bastante completos pese al deterioro. Algunas ventanas tienen marco y matices internos, no cuadrados de color estrictamente plano.
- Desviaciones de magenta: ninguna variante tiene fondo #FF00FF plano exacto. Muestreo cada 5 px de colores R>200,G<60,B>200: v1 20531 muestras / 1513 colores / solo 3 #FF00FF (dominante #FC02F9); v2 26888 / 584 / 0 exactas (dominante #FD02FB); v3 21773 / 1387 / 0 exactas (dominante #FD02F9). Variaciones leves en el fondo y contaminación en bordes; no corregidas. No se aprecia una franja o sombra proyectada ancha en el magenta.
- SHA-256 v1: `bcc1ea11413480713a9e4866fee5e5c27a8310f1129baa0436f046bbda590a41`; v2: `dffdbec3b4dca817318436f75b51c8fd62b8d3a0e0c5a838318ea40b19cc0719`; v3: `46ee91db4d1d793ca5b6891555c9fe5a05e541ab7c3c1df341764f2320e259a8`.

**Revisión de Claude**
- **Aprobada v2** → `raw/forest-castle/v2.png`. Única sin árboles ajenos en los bordes y con la masa oscura opaca hasta abajo; castillo, torre rota inclinada, arcos del puente, montañas y pinos como se pedía. Magenta ~#FD02FB, sin franjas: se recorta con tolerancia. Castillo algo mayor (32 % × 33 %) y a la derecha (66 %): vale, se reubica con `rect`. Ventanas ámbar con un poco de marco (~21): la emisiva por color las recoge. v1 y v3 descartadas por los árboles de los bordes (y huecos de magenta bajo un arco).

### F-049 · forest-far-trees · sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-far-trees, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/forest-castle/` y `raw/forest-main/` aprobadas (solo paleta y trazo)
- **Variantes**: 2
- **Salida**: `raw/forest-far-trees/vN.png`
- **Notas**: Corredor abierto entre el 50 % y el 68 % del ancho.

**Informe de Codex**
- 2026-12-22 — 2 llamadas independientes con image_gen integrado; fondo opaco sobre magenta, sin postproceso. Cada imagen inspeccionada antes de guardar.
- Referencias: David (escala y trazo), forest-castle/v2 y forest-main/v1 (solo paleta, contorno y píxel; no composición).
- Prompt final exacto y procedencia: `raw/forest-production-2026-12-22/prompts.json` (tarea `forest-far-trees`); bloque nocturno vigente + sección de capa + roles explícitos. Las restricciones adicionales de suelo proceden de Lecciones de la primera tanda del archivo de prompts. No se ha usado el bloque Adventure.
- Archivos: `raw/forest-far-trees/v1.png` (1672×941), `raw/forest-far-trees/v3.png` (1672×941).
- Inspección y desviaciones: Ambas variantes incumplen la capa lejana: reproducen grandes árboles marrones cercanos, raíces, rocas, vegetación y un camino/suelo horizontal de forest-main. Los pinos azul-teal quedan como una banda secundaria y no hay dos hileras dominantes de pinos lejanos con troncos hasta el borde inferior. El corredor central existe pero la masa opaca inferior lo cierra; no es un hueco de magenta completo al 50–68 %. Sin personajes, texto, castillo, señal, volutas ni halos claros. Sombreado de volumen y contacto local presentes. Magenta de apariencia uniforme, no se afirma #FF00FF exacto. No se han corregido; candidatas para rechazo/repetición por Claude, no aprobadas.
- SHA-256: `v1.png`: `28a322ea16790c5a066a2b2a53859f87e0e2a3567a0181bb5a81652297ad7408`; `v3.png`: `4135dbe82426e62dab317ffb4c8e85b5bda3334b2d25ca54093bad5118c8a40e`.
- Concurrencia: apareció `raw/forest-far-trees/v2.png` durante el trabajo; no se ha sobrescrito ni se atribuye a estas dos llamadas. Entrega y comprobación offline de los nueve pedidos: `raw/forest-production-2026-12-22/README.md` y `verification.json` (19 archivos, hashes verificados; magenta muestreado con tolerancia).


**Continuación del owner — 2026-12-23**
- El owner pide continuar el bosque. Se ejecuta la repetición expresamente solicitada en Revisión de Claude con el prompt reforzado vigente, dos llamadas nuevas e independientes con image_gen integrado. Se conservan el estado rechazado y la revisión anteriores; no se reabre ni aprueba el pedido antiguo. Nuevas variantes pendientes de revisión.
- Referencias inspeccionadas con view_image: David (escala/contorno), forest-castle/v2 y forest-main/v1 (solo paleta/trazo, no composición). Fondo opaco sobre magenta, sin postproceso; inspección visual antes de guardar.
- Prompts exactos: `raw/forest-production-2026-12-23/prompts.json`. Bloque nocturno + sección reforzada, con una aclaración del papel de las referencias. No se añaden elementos.
- Archivos: `raw/forest-far-trees/v4.png` (1672×941), `raw/forest-far-trees/v5.png` (1672×941).
- Inspección y desviaciones: V4/v5 corrigen el fallo principal: dos filas de siluetas de pinos y algunos árboles muertos, azul verdoso oscuro, sin corteza marrón, suelo, camino, rocas, matorral, castillo ni objetos de referencia. Los troncos/masas de árboles continúan hasta abajo. Corredor visible alrededor del 55–67 %; las ramas invaden parte de los bordes del corredor solicitado 50–68 %, especialmente al pie. Muestreo de todo ese corredor: ~94,72 % magenta en v4, ~95,91 % en v5; no certifica corredor totalmente libre. Los árboles muertos más altos de v4 llegan aprox. al 40 % de altura del lienzo, algo más del máximo 35 %; v5 aprox. 35–36 %. Las masas inferiores tienen leves transiciones tonales en lugar de silueta de color estrictamente plano; magenta tampoco es #FF00FF exacto. Sin personajes, texto, halos, rayos, niebla o volutas. No se ha aplicado recorte, retoque ni corrección. V5 es la candidata preferida por escala y apertura, pendiente de revisión de Claude.
- SHA-256: `v4.png`: `897fa5d1f77cda254aa8d55aac911643f1200a10397d8beeb47d9e85596c91c3`; `v5.png`: `cda219cb2a0f9d47cb87055e961ba12bb599c70fb8a5c746ef5fe80b8e835545`.
- Metadatos, muestreo de magenta y procedencia: `raw/forest-production-2026-12-23/outputs.jsonl`; hashes de las cuatro copias verificados. No se ha ejecutado smoke ni modificado el renderer, el pipeline o assets publicados.

**Revisión de Claude**
- **Rechazada (v1, v2, v3).** No son pinos lejanos: repiten la placa del suelo con árboles marrones grandes, camino y matorral (v2 incluso con castillo y santuario). Repetir con el prompt reforzado de `forest-night.md` («solo siluetas de pinos»); mientras llega, la escena puede montarse sin esta capa.

### F-050 · forest-mid-a · sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-mid-a, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/forest-castle/` y `raw/forest-main/` aprobadas (solo paleta y trazo)
- **Variantes**: 2
- **Salida**: `raw/forest-mid-a/vN.png`
- **Notas**: Hueco entre el 30 % y el 48 %.

**Informe de Codex**
- 2026-12-22 — 2 llamadas independientes con image_gen integrado; fondo opaco sobre magenta, sin postproceso. Cada imagen inspeccionada antes de guardar.
- Referencias: David (escala y trazo), forest-castle/v2 y forest-main/v1 (solo paleta, contorno y píxel; no composición).
- Prompt final exacto y procedencia: `raw/forest-production-2026-12-22/prompts-clarified.json` (tarea `forest-mid-a`); bloque nocturno vigente + sección de capa + roles explícitos. Reformulación de aislamiento documentada en `raw/forest-production-2026-12-22/prompt-clarification.md`. Las restricciones adicionales de suelo proceden de Lecciones de la primera tanda del archivo de prompts. No se ha usado el bloque Adventure.
- Archivos: `raw/forest-mid-a/v1.png` (1672×941), `raw/forest-mid-a/v2.png` (1672×941).
- Inspección y desviaciones: Ambas muestran árboles retorcidos, musgo colgante, ramas y árboles finos; sin camino, castillo, señal, santuario, valla, personajes, texto, halos, niebla ni volutas. Corte inferior horizontal y magenta debajo: v1 aproximadamente 83 % (objetivo 82 %), v2 aproximadamente 81 %. Hueco dominante más centrado que el 30–48 % pedido y parcialmente ocupado en su base por ramas/plantas; el porcentaje de magenta no se acredita solo visualmente. Añaden bastante sotobosque y rocas en la base. Iluminación legible con sombreado local de volumen/contacto. Magenta de apariencia uniforme, pendiente de muestreo y recorte tolerante. Sin correcciones.
- SHA-256: `v1.png`: `65e7d51ec81e5bd07113a2ed27045028f16f130fc3e8a4e2c447945eadc7ea9d`; `v2.png`: `fb6412ef0519bca1bbe50a79a87a12fda811e847514569b174e7953d41b9f6a6`.

**Revisión de Claude**
- **Aprobada v2** → `raw/forest-mid-a/v2.png`. Dos árboles retorcidos inclinados a los bordes, hueco central amplio (~30–60 %) y corte recto de las bases al ~81 %. v1 tiene el hueco más estrecho. Ramas finas con flequillo violeta (borde magenta): lo limpia el `despill` de la tarea 02.

### F-051 · forest-mid-b · sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-mid-b, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/forest-castle/` y `raw/forest-main/` aprobadas (solo paleta y trazo)
- **Variantes**: 2
- **Salida**: `raw/forest-mid-b/vN.png`
- **Notas**: Hueco entre el 52 % y el 66 %; corte recto de las bases al 88 %.

**Informe de Codex**
- 2026-12-22 — 2 llamadas independientes con image_gen integrado; fondo opaco sobre magenta, sin postproceso. Cada imagen inspeccionada antes de guardar.
- Referencias: David (escala y trazo), forest-castle/v2 y forest-main/v1 (solo paleta, contorno y píxel; no composición).
- Prompt final exacto y procedencia: `raw/forest-production-2026-12-22/prompts-clarified.json` (tarea `forest-mid-b`); bloque nocturno vigente + sección de capa + roles explícitos. Reformulación de aislamiento documentada en `raw/forest-production-2026-12-22/prompt-clarification.md`. Las restricciones adicionales de suelo proceden de Lecciones de la primera tanda del archivo de prompts. No se ha usado el bloque Adventure.
- Archivos: `raw/forest-mid-b/v1.png` (1672×941), `raw/forest-mid-b/v2.png` (1672×941).
- Inspección y desviaciones: Raíces expuestas, helechos, arbustos, ramas rotas y tronco caído presentes. V1 tiene tres troncos dominantes gruesos más árboles finos (no cuatro a seis gruesos inequívocos); v2 cuatro dominantes, con el derecho cortado por el borde. Corte inferior aproximadamente 83 % en v1 y 85 % en v2, frente al 88 % pedido. Hueco superior al 52–66 % aproximadamente, cerrado en la base por plantas/tronco caído. No se acredita que cada tronco llegue al 7 % de ancho ni 55 % de magenta. Sin camino continuo, castillo, señal, santuario, valla, personajes, texto, glow, niebla o volutas. Magenta de apariencia uniforme, colores legibles y sombreado local. Sin correcciones.
- SHA-256: `v1.png`: `e618d4327676d5cccd1a94530c78f2b2f4d214518faad3531ec94ef5c9c88868`; `v2.png`: `3e614fde8c161ac502cc3f682be43bb2ed5f5ef97ba2113d5062be63e59a7eb5`.

**Revisión de Claude**
- **Aprobada v1** → `raw/forest-mid-b/v1.png`. Cuatro troncos gruesos con raíces, helechos y tronco caído en el hueco (~55–66 %), corte recto de bases al ~83 %. v2 funciona pero su hueco central queda tapado por el tronco hueco. Mismo flequillo violeta: `despill`.

### F-052 · forest-ground-far · sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-ground-far, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/forest-castle/` y `raw/forest-main/` aprobadas (solo paleta y trazo)
- **Variantes**: 2
- **Salida**: `raw/forest-ground-far/vN.png`
- **Notas**: Suelo lejano con el camino que sube al castillo; borde inferior recto al 72 %.

**Informe de Codex**
- 2026-12-22 — 2 llamadas independientes con image_gen integrado; fondo opaco sobre magenta, sin postproceso. Cada imagen inspeccionada antes de guardar.
- Referencias: David (escala y trazo), forest-castle/v2 y forest-main/v1 (solo paleta, contorno y píxel; no composición).
- Prompt final exacto y procedencia: `raw/forest-production-2026-12-22/prompts-clarified.json` (tarea `forest-ground-far`); bloque nocturno vigente + sección de capa + roles explícitos. Reformulación de aislamiento documentada en `raw/forest-production-2026-12-22/prompt-clarification.md`. Las restricciones adicionales de suelo proceden de Lecciones de la primera tanda del archivo de prompts. No se ha usado el bloque Adventure.
- Archivos: `raw/forest-ground-far/v1.png` (1672×941), `raw/forest-ground-far/v2.png` (1672×941).
- Inspección y desviaciones: Ambas son franjas aisladas de suelo con camino que se estrecha en perspectiva, piedras, hierba, hojas y helechos bajos; sin árboles, troncos altos, castillo ni objetos de la referencia. Magenta por arriba y abajo. Franja desplazada hacia abajo respecto al 45–72 % pedido: v1 aprox. 49–78 %, v2 51–77 %, con corte inferior recto. Rocas algo grandes para plano lejano y vegetación más detallada que la silueta lejana. Sin personajes, texto, halos, niebla, rayos ni volutas; sombreado local bajo rocas/plantas. No se afirma magenta #FF00FF exacto; sin correcciones.
- SHA-256: `v1.png`: `4bd4266b6b1903711dd927ba22805f47016bf9a880229fdd870088c3fe491b61`; `v2.png`: `89509a1302ce025abfc9c5f57298ee578c3abbcfc1971e2dfbf43894515e69e9`.

**Revisión de Claude**
- **Aprobada v2** → `raw/forest-ground-far/v2.png`. Ladera con camino que se estrecha hacia el horizonte, rocas y matas, borde inferior recto ~77 %, nada en pie sobre el borde superior. Bajo borde superior hay una línea violeta de magenta: `despill`.

### F-053 · forest-ground-mid · sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-ground-mid, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/forest-castle/` y `raw/forest-main/` aprobadas (solo paleta y trazo)
- **Variantes**: 2
- **Salida**: `raw/forest-ground-mid/vN.png`
- **Notas**: Suelo medio con bifurcación; borde inferior recto al 86 %.

**Informe de Codex**
- 2026-12-22 — 2 llamadas independientes con image_gen integrado; fondo opaco sobre magenta, sin postproceso. Cada imagen inspeccionada antes de guardar.
- Referencias: David (escala y trazo), forest-castle/v2 y forest-main/v1 (solo paleta, contorno y píxel; no composición).
- Prompt final exacto y procedencia: `raw/forest-production-2026-12-22/prompts-clarified.json` (tarea `forest-ground-mid`); bloque nocturno vigente + sección de capa + roles explícitos. Reformulación de aislamiento documentada en `raw/forest-production-2026-12-22/prompt-clarification.md`. Las restricciones adicionales de suelo proceden de Lecciones de la primera tanda del archivo de prompts. No se ha usado el bloque Adventure.
- Archivos: `raw/forest-ground-mid/v1.png` (1672×941), `raw/forest-ground-mid/v2.png` (1672×941).
- Inspección y desviaciones: Bifurcación en Y legible: rama hacia arriba/derecha y rama izquierda; rocas, raíces, setas, hojas y musgo presentes, con raíces cruzando parcialmente el camino. Sin árboles altos, troncos muertos, castillo ni escenarios copiados. Magenta arriba y abajo; corte inferior recto al ~88 % en v1 y ~90 % en v2 frente al 86 % pedido. Borde superior irregular ~53–61 %, cercano al 55 %; v2 algo más de suelo y detalle. Sin personas, texto, halos, niebla, rayos ni volutas. Sombreado de volumen/contacto local, sin grandes sombras direccionales visibles. Sin correcciones.
- SHA-256: `v1.png`: `41f3370da61a1a3bc2a84fc6bc498b884af6a5e783e9f1647f9962986eb4bde7`; `v2.png`: `df69c3b53082d43d5b97c3573ad5226042d5c015ab1a36480739f1b48fed19bf`.

**Revisión de Claude**
- **Aprobada v1** → `raw/forest-ground-mid/v1.png`. Bifurcación clara (una rama sigue arriba, otra se va a la izquierda), setas, raíces; borde inferior recto ~88 %. Sin nada en pie sobre el borde superior.

### F-054 · forest-main · sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-main, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png`
- **Variantes**: 3
- **Salida**: `raw/forest-main/vN.png`
- **Notas**: Suelo jugable: banda del camino despejada entre el 70 % y el 92 %. Marca el trazo del resto.

**Informe de Codex**
- 2026-12-22 — Tres llamadas independientes con image_gen integrado. Única referencia: `apps/web-demo/public/assets/sprites/david/david_idle.png`, cargada con view_image antes de generar, solo para escala y trazo. David no aparece; sin referencias de Adventure.
- Archivos: `raw/forest-main/v1.png`, `raw/forest-main/v2.png`, `raw/forest-main/v3.png`; 1672×941, opacos sobre magenta. Cada salida inspeccionada antes de guardarla. Sin reescalado, recorte, retoque ni corrección.
- Prompt literal usado, idéntico en las tres llamadas (bloque nocturno + forest-main):
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, matching the attached reference character sprite in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no blur, no photographic gradients, no painterly brush strokes, no anti-aliased smudges. Mood: eerie gothic fairy-tale forest at night, abandoned, quiet. Palette: muted forest greens, wet bark browns, cold blue-grey stone, with only sparse accents (amber windows, pale green wisps). Strong readable silhouettes at every depth; crooked, twisted trees; no cute or cartoon look.
> 
> IMPORTANT, the artwork is one layer of a parallax stack and is lit by a game engine afterwards: paint it EVENLY and NEUTRALLY lit, as if by a soft white light from the front, medium exposure, full readable detail. Do NOT paint cast shadows, pools of light, glow halos around lamps or windows, light rays, fog, mist or moon reflections. Windows, lantern glass and the moon are flat bright surfaces with no glow around them.
> 
> No characters or people, no animals in the foreground, no text, no watermark, no signature, no UI. 16:9 landscape. Compose the important content in the central 75% of the image and continue the scene with usable texture in the outer margin.
> 
> The playable ground, near camera, high angle. A wide worn dirt path crosses the whole image horizontally between 70% and 92% of the height, flat and clear (only small pebbles on it; the character will walk here). Grass, roots, leaf litter and stones at both sides, an old wooden signpost with blank boards at the left (about 15% across, no text), a broken wooden fence segment at the right, a small mossy stone shrine with a bare niche at 78% across. The ground runs to the bottom edge. Everything above the ground's irregular top edge (about 60%): flat magenta #FF00FF.
- Inspección: camino horizontal de tierra con pequeñas piedras, poste de tablas en blanco a la izquierda, valla a la derecha y santuario de piedra con nicho vacío. Suelo opaco hasta el borde inferior. Sin personas, animales ni texto. Sin halos luminosos claros, rayos ni charcos de luz; hay sombreado de volumen y zonas oscuras bajo raíces/vegetación, con posible lectura de sombra de contacto pintada.
- Desviaciones de composición: ninguna variante despeja toda la banda 70–92 % de altura. V1 camino aprox. 77–91 %, con plantas/raíces/piedras ocupando 70–77 % y vegetación entrando por abajo en los extremos; v2 aprox. 76–89 %, vegetación tanto en 70–76 % como 89–92 %; v3 aprox. 80–92 %, raíces/piedras y bases de objetos en 70–80 %. Son estimaciones visuales, no máscaras de transitabilidad. Las tres añaden árboles y arbustos de fondo por encima del borde de suelo solicitado (~60 %), llegando las ramas al ~20 % (v1), ~19 % (v2), ~16 % (v3); no queda solo magenta encima de ese borde. V2 presenta un corte horizontal artificial de ramas/troncos cerca del 19 %. Santuario al ~76 % en v1, ~72 % en v2 y ~76 % en v3 frente al 78 % pedido; poste al ~10–12 % frente al 15 %. V1 valla casi íntegra; rotura poco marcada. V3 añade ruinas/castillo en un risco al centro, con ventanas ámbar/rosadas, no solicitado para esta capa.
- Desviaciones de efectos: v2 y v3 incluyen tres formas verdes onduladas flotantes, tipo wisps/volutas de humo o bruma, pese a la prohibición de niebla pintada; el bloque sí menciona pale green wisps en su paleta. Son siluetas planas sin halo evidente. V1 no presenta estas volutas. No se ha intentado resolver la tensión ni corregir resultados.
- Desviaciones de magenta: no es #FF00FF plano en ninguna. Muestreo cada 5 px de colores R>200,G<60,B>200: v1 27088 muestras / 1491 colores / 4 #FF00FF (dominante #FD02FA); v2 23276 / 1530 / 0 exactas (dominante #FC02F8); v3 29656 / 1405 / 3 exactas (dominante #FD02FA). Variación tonal y contaminación de bordes; no se aprecia franja ancha ni sombra proyectada ancha sobre el magenta. Todo se conserva tal cual para revisión.
- SHA-256 v1: `3bb24eb2d9a6832d6560745618bb8380692b39311dfbec2ca8e4faa5d28105dd`; v2: `a0737a3a5a2a67bfc7174fb93d514a15bde464c052470b908fabee16c5ca88a9`; v3: `93376f2a19c076c0cfb8cb719baa47bed7f4d4c94132795541a27779b29c2370`.

**Revisión de Claude**
- **Aprobada v1** → `raw/forest-main/v1.png`. La más limpia: sin volutas verdes (v2, v3), sin castillo extra (v3) ni el corte artificial de ramas (v2). Camino ~77–91 % con piedras pequeñas; el tránsito se fija con `walkable`. **Aviso para la tarea 02:** esta placa lleva árboles y matorral de fondo (hasta el ~22 % de altura) que, a profundidad 0, taparían las capas medias y el castillo. Se recorta por encima de la línea de hierba (~y 60 %), conservando poste, santuario y valla (que sobresalen), y el bosque lo ponen `mid-a/b`. Deja el recorte como polígono en `forest-layers.mjs`.

### F-055 · forest-trunks-near · sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-trunks-near, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/forest-castle/` y `raw/forest-main/` aprobadas (solo paleta y trazo)
- **Variantes**: 2
- **Salida**: `raw/forest-trunks-near/vN.png`
- **Notas**: Troncos enormes solo en los bordes; centro 50 % libre.

**Informe de Codex**
- 2026-12-22 — 2 llamadas independientes con image_gen integrado; fondo opaco sobre magenta, sin postproceso. Cada imagen inspeccionada antes de guardar.
- Referencias: David (escala y trazo), forest-castle/v2 y forest-main/v1 (solo paleta, contorno y píxel; no composición).
- Prompt final exacto y procedencia: `raw/forest-production-2026-12-22/prompts-clarified.json` (tarea `forest-trunks-near`); bloque nocturno vigente + sección de capa + roles explícitos. Reformulación de aislamiento documentada en `raw/forest-production-2026-12-22/prompt-clarification.md`. Las restricciones adicionales de suelo proceden de Lecciones de la primera tanda del archivo de prompts. No se ha usado el bloque Adventure.
- Archivos: `raw/forest-trunks-near/v1.png` (1672×941), `raw/forest-trunks-near/v2.png` (1672×941).
- Inspección y desviaciones: Dos troncos enormes laterales, corteza acanalada, raíces y rama rota, saliendo por arriba y hasta el borde inferior. V1 mantiene hueco central amplio salvo raíces/plantas que entran en la franja central del 50 % cerca de los extremos superior/inferior; v2 añade arbolitos y sotobosque basal que casi cierran el centro abajo, incumpliendo ese 50 % magenta continuo. Plantas/rocas adicionales en ambas. Tonos marrones legibles en vez de casi negros, compatibles con albedo neutro, aunque menos oscuros que pide esta capa. Sin camino, castillo, señal, santuario, valla, personajes, texto, halos, niebla, rayos ni volutas. Magenta de apariencia uniforme; sin correcciones.
- SHA-256: `v1.png`: `e70958f1228500e90b8afc2080b9d4e51c8c35663b3f5d21f07d325d8a586d02`; `v2.png`: `ef2c492992f2b09ff852b1ccde83d0e5f3a2b022bb75ea86b20d2ee1824e2be2`.

**Revisión de Claude**
- **Aprobada v1** → `raw/forest-trunks-near/v1.png`. Troncos enormes solo en los bordes con centro libre (≥ 50 %), raíces y una rama rota. v2 añade matorral por toda la base y cierra el centro inferior.

### F-056 · forest-foreground · sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-foreground, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/forest-castle/` y `raw/forest-main/` aprobadas (solo paleta y trazo)
- **Variantes**: 2
- **Salida**: `raw/forest-foreground/vN.png`
- **Notas**: Helechos y ramas finas en los bordes.

**Informe de Codex**
- 2026-12-22 — 2 llamadas independientes con image_gen integrado; fondo opaco sobre magenta, sin postproceso. Cada imagen inspeccionada antes de guardar.
- Referencias: David (escala y trazo), forest-castle/v2 y forest-main/v1 (solo paleta, contorno y píxel; no composición).
- Prompt final exacto y procedencia: `raw/forest-production-2026-12-22/prompts-clarified.json` (tarea `forest-foreground`); bloque nocturno vigente + sección de capa + roles explícitos. Reformulación de aislamiento documentada en `raw/forest-production-2026-12-22/prompt-clarification.md`. Las restricciones adicionales de suelo proceden de Lecciones de la primera tanda del archivo de prompts. No se ha usado el bloque Adventure.
- Archivos: `raw/forest-foreground/v1.png` (1672×941), `raw/forest-foreground/v2.png` (1672×941).
- Inspección y desviaciones: V2 se ajusta mejor: helechos inferiores, ramas superiores y lianas finas en bordes, centro ampliamente magenta. Ramas de arriba más gruesas y detalladas que las pocas ramas finas solicitadas. V1 añade grandes troncos laterales, raíces, rocas y arbustos: demasiado densa para primer plano fino y no conserva todo el centro 60 % magenta cerca de los bordes inferior/superior. Ambas mantienen sombreado legible más claro que la indicación de oscuro. Sin camino, castillo, señal, santuario, valla, personajes, texto, halos, niebla, rayos ni volutas. Magenta de apariencia uniforme. Sin correcciones; selección final de Claude.
- SHA-256: `v1.png`: `ca731e3c0bd04bcda12a657e1445da460b86692aeffd86a57c70d905b8faa230`; `v2.png`: `061e07a9bbc3d5c5280c5b3e96d56f2798426a364909b442b36c3eccd1373eae`.

**Revisión de Claude**
- **Aprobada v1** → `raw/forest-foreground/v1.png`. Helechos y árboles pequeños en las esquinas inferiores y ramas colgantes arriba; centro libre. Mucho flequillo magenta en el contorno (lo trata `despill` con umbral más fuerte). Es muy colorida para un plano `receivesLight:false`: la tarea 04 la oscurece con `exposure`.

### F-057 · forest-foreground-close · sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-foreground-close, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` + `raw/forest-castle/` y `raw/forest-main/` aprobadas (solo paleta y trazo)
- **Variantes**: 2
- **Salida**: `raw/forest-foreground-close/vN.png`
- **Notas**: Manchas casi negras desenfocadas en las esquinas.

**Informe de Codex**
- 2026-12-22 — 2 llamadas independientes con image_gen integrado; fondo opaco sobre magenta, sin postproceso. Cada imagen inspeccionada antes de guardar.
- Referencias: David (escala y trazo), forest-castle/v2 y forest-main/v1 (solo paleta, contorno y píxel; no composición).
- Prompt final exacto y procedencia: `raw/forest-production-2026-12-22/prompts-clarified.json` (tarea `forest-foreground-close`); bloque nocturno vigente + sección de capa + roles explícitos. Reformulación de aislamiento documentada en `raw/forest-production-2026-12-22/prompt-clarification.md`. Las restricciones adicionales de suelo proceden de Lecciones de la primera tanda del archivo de prompts. No se ha usado el bloque Adventure.
- Archivos: `raw/forest-foreground-close/v1.png` (1672×941), `raw/forest-foreground-close/v2.png` (1672×941).
- Inspección y desviaciones: Ambas incumplen el aislamiento: además de las tres masas de hojas casi negras en esquinas (inferior izquierda/derecha y superior derecha), añaden un bosque entero detallado con árboles, rocas y sotobosque en el centro. No queda el 70 % central magenta; no son utilizables como esta capa sin repetir o edición autorizada por nuevo pedido. Las hojas de esquina tienen borde suavizado/contaminación magenta: la sección pide desenfoque y formas suaves, en tensión con el bloque general de píxel nítido y sin antialias. Sin personajes, texto, castillo, señal, camino continuo, halos, niebla, rayos ni volutas. No se han corregido; candidatas para rechazo por Claude.
- SHA-256: `v1.png`: `f56d2fd86525f27f79b4e24b36a82b18f8f28c3ff7daed141e1ce629a034a051`; `v2.png`: `cc77f7c3d503c2eec27f3c0af4e32e7f0afc5a318e818946827f6bbdbcdfe697`.


**Continuación del owner — 2026-12-23**
- El owner pide continuar el bosque. Se ejecuta la repetición expresamente solicitada en Revisión de Claude con el prompt reforzado vigente, dos llamadas nuevas e independientes con image_gen integrado. Se conservan el estado rechazado y la revisión anteriores; no se reabre ni aprueba el pedido antiguo. Nuevas variantes pendientes de revisión.
- Referencias inspeccionadas con view_image: David (escala/contorno), forest-castle/v2 y forest-main/v1 (solo paleta/trazo, no composición). Fondo opaco sobre magenta, sin postproceso; inspección visual antes de guardar.
- Prompts exactos: `raw/forest-production-2026-12-23/prompts.json`. Bloque nocturno + sección reforzada, con una aclaración del papel de las referencias. No se añaden elementos.
- Archivos: `raw/forest-foreground-close/v3.png` (1672×941), `raw/forest-foreground-close/v4.png` (1672×941).
- Inspección y desviaciones: V3/v4 corrigen el fallo principal: únicamente tres grupos de hojas grandes casi negras pegados a las esquinas inferior izquierda/derecha y superior derecha. Sin bosquecillo central, suelo, árboles, matorral, rocas, castillo, personajes, texto, halos, rayos, niebla o volutas. Gran zona central libre. Las hojas se extienden más allá de las bandas laterales del 15 % en las esquinas, por lo que la franja central del 70 % no es íntegramente magenta en todas sus filas. Bordes y bandas pixelados bastante definidos en vez de un desenfoque óptico; la sección pide formas suaves/desenfocadas y el bloque general prohíbe blur. No se ha alterado esa tensión del prompt ni aplicado desenfoque. Magenta de apariencia uniforme con pequeñas variaciones de color, no #FF00FF exacto. V4 es la candidata preferida por menor intrusión desde arriba; pendiente de revisión de Claude.
- SHA-256: `v3.png`: `c7e93747ba477384c730a6c1a1c50d9db31e3b3af9f0a4ef83448cbfcbbcab74`; `v4.png`: `e31ba4312f2529d2eeb2f36e289140ff3f22d28b3eee69dbc57d65a240818f86`.
- Metadatos, muestreo de magenta y procedencia: `raw/forest-production-2026-12-23/outputs.jsonl`; hashes de las cuatro copias verificados. No se ha ejecutado smoke ni modificado el renderer, el pipeline o assets publicados.

**Revisión de Claude**
- **Rechazada (v1, v2).** Las dos traen en el centro un bosquecillo de árboles con matorral (y no las masas de hojas casi negras solo en las esquinas que se pidieron). El plano es un marco desenfocado: solo vale lo de las esquinas (hojas oscuras arriba a la derecha y abajo a los lados). Repetir con el prompt reforzado, o recortarlo en la tarea 02 quedándose con las esquinas (alternativa: se enmascara el centro).

### F-058 · forest-props · hoja de objetos sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección forest-props, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png`
- **Variantes**: 3
- **Salida**: `raw/forest-props/vN.png`
- **Notas**: Seis objetos aislados; se trocean en código.

**Informe de Codex**
- 2026-12-22 — 3 llamadas independientes con image_gen integrado; fondo opaco sobre magenta, sin postproceso. Cada imagen inspeccionada antes de guardar.
- Referencias: solo David (escala y trazo).
- Prompt final exacto y procedencia: `raw/forest-production-2026-12-22/prompts-clarified.json` (tarea `forest-props`); bloque nocturno vigente + sección de capa + roles explícitos. Reformulación de aislamiento documentada en `raw/forest-production-2026-12-22/prompt-clarification.md`. Las restricciones adicionales de suelo proceden de Lecciones de la primera tanda del archivo de prompts. No se ha usado el bloque Adventure.
- Archivos: `raw/forest-props/v1.png` (1672×941), `raw/forest-props/v2.png` (1536×1024), `raw/forest-props/v3.png` (1536×1024).
- Inspección y desviaciones: Las tres hojas contienen los seis grupos completos y separados, orden 3×2: farola, poste de madera con farol, lápida con cruz, espada oxidada en piedras con musgo, farol de mano con anilla, caja con cuerda. Sin suelo ni sombra proyectada amplia, personajes, texto, halos, niebla, rayos o volutas. Cristales amarillo pálido sin glow exterior, con cierta gradación interna en vez de relleno perfectamente plano. V1 tres piedras principales; v2/v3 parecen cuatro o más frente a tres solicitadas. Lápidas agrietadas, pero la grieta de la cruz no resulta inequívoca en todas. Objetos bastante mayores que 150–250 px a escala 1080: ocupan aprox. 330–550 px equivalentes según grupo; se conserva raw, pendiente de escala al importar. V2/v3 son 1536×1024 (3:2) frente al 16:9 del bloque; v1 1672×941. Margen superior escaso en las farolas, aunque no están cortadas. Sin correcciones.
- SHA-256: `v1.png`: `793e1e937b7e3bdfb043e43548c37428f627ebc250616d2b61660d1aaa53a8b2`; `v2.png`: `855a9bc65b10b7718b7e0778f89d377a7525779ec45954f069c3ce878fa502e9`; `v3.png`: `1b6a3cee9254043a90b9c91ad8fa3cfeb12c9e96df412e9395c8188ebe60c5ee`.

**Revisión de Claude**
- **Aprobada v2** → `raw/forest-props/v2.png`. Seis objetos aislados y completos: farola con cristal plano, estaca con farol, lápida, piedras con espada, **farol de mano** (cristal amarillo plano, sin glow, es el ítem) y cajón con cuerda. Sin suelo ni sombra. v1 y v3 también sirven; v2 tiene el farol de mano más legible.

## Cinemática urbana en 2.5D (owner, 2026-12-22)

Lista priorizada y contexto de todo lo que necesita Claude para la ciudad: `apps/web-demo/assets-src/demos/city-cinematic/PENDIENTES-CODEX.md`.

La demo `/demos/city-cinematic` ya funciona con láminas renderizadas del blockout y luz dinámica del motor. El owner pide subir mucho el nivel: un coche con más vistas (con 8 el sprite salta cada 45° en el giro mientras la luz gira continua), fachadas con personalidad, mobiliario urbano y un cielo lejano. Todo **sin luz pintada** salvo `city-sky`: la noche, los faros y las farolas los pone el motor.

### Q-047 · car-16 · [↻]

- **Prompt**: [prompts/city-cinematic.md](prompts/city-cinematic.md), sección car-16, con el bloque de sprite de ciudad
- **Referencias**: `apps/web-demo/assets-src/demos/city-cinematic/references/car-turnaround-v2.png` (referencia de estilo, no se edita)
- **Variantes**: 2
- **Salida**: `raw/car-16/vN.png`

**Informe de Codex**
- 2026-12-22 — image_gen integrado, una llamada por variante. Referencias cargadas con view_image antes de generar: `car-turnaround-v2.png` (mismo coche y estilo; no edición) . Inspección visual antes de guardar cada salida; copias originales sin retoques, recortes ni reescalado.
- Archivo: raw/car-16/v1.png; 1269×1240; SHA-256: `ff7e82bd9714518c755a551df080b186604a4d2bdd34ba25765c5df9500f9e3d`.
- Archivo: raw/car-16/v2.png; 1269×1240; SHA-256: `2f68cafdbe912872ca8f8f0595708ee7406f4610a015f5f3c1fdfd52dcd4ff30`.
- Prompt literal usado, idéntico en ambas variantes:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, crisp regular pixels,
> dark soft outline, banded (cel) shading. ISOLATED ASSET ONLY on a fully transparent background: no ground, no
> shadow, no environment, no frame, no text except what is requested. Camera: orthographic, almost frontal, looking
> 14 degrees down (we see a thin sliver of the top surfaces). Neutral flat lighting: no glow, no light beams.
> 
> A 4×4 sprite sheet of the SAME small three-door hatchback as the reference, in 16 evenly spaced directions, turning
> clockwise as seen from above, 22.5 degrees apart: row 1 = facing away from the camera, then away-right steps,
> row 2 = facing right (profile, front to the right) …, row 3 = facing the camera, row 4 = facing left … back to
> nearly away. Every view drawn at exactly the same scale, the car centred in its cell with its wheels resting on the
> same baseline. Camera looks 14 degrees down (much flatter than the reference: we barely see the roof). Headlights
> and tail lights OFF (plain lens colours). Transparent background.
> 
> Reference image is for the same car design and style only, not an edit target.
- Inspección y desviaciones: Dos hojas 4×4 con 16 coches separados, azul petróleo, faros crema y pilotos rojos sin halos ni haces, fondo alfa real. Sin texto, personas ni suelo. Desviaciones: las direcciones no avanzan uniformemente 22,5° (v2 casi repite el perfil en fila 2 columnas 1–2; ambas aproximan las vistas traseras al principio/final). Techo y capó bastante visibles en vistas oblicuas: cámara más alta que los 14° pedidos. Anchos/altos aparentes y líneas de ruedas varían entre celdas, sin registro exacto. V1 filas inferiores con pequeños desplazamientos de base; ambas muestran moteado azul/cian en bordes y reflejos/gradientes sobre carrocería y cristales, pese al cel shading. Diseño coherente en general, con variaciones menores de ventanas y ruedas. No corregido. Se añadió únicamente una frase para aclarar el papel de la referencia.
- Comprobación de píxeles (muestreo cada 10 px, solo lectura): v1.png: alfa 0 en 8376 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—; v2.png: alfa 0 en 7922 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—. El muestreo no garantiza ausencia de defectos entre muestras.


- 2026-12-23 — Continuación autorizada por el owner («haz lo que tengas que hacer»), siguiendo el sustituto indicado por Claude y los puntos 1–3 de `apps/web-demo/assets-src/demos/city-cinematic/PENDIENTES-CODEX.md`. Se conserva el rechazo histórico de Q-047, sin reabrirlo ni aprobarlo.
- Entrega para revisión: `raw/city-car-2d-pack/v2/`. Render determinista offline de `car-rig-v2.glb`, con la cámara ortográfica exacta del motor (`ENGINE_CAMERA.tilt=-0.24`, 13.750987°). 16 direcciones cada 22.5° y siete pasos E→N cada 15°. Misma escala 72 px/m, celda 400×224, ancla [200,208] y apoyo y=208. Traslación vertical compartida por pose para alinear el apoyo, sin reescalar poses.
- Archivos: `directions-{full,body,wheels,composite,lights}.png` (6400×224), `turn-{full,body,wheels,composite,lights}.png` (2800×224), PNG individuales, `car-2d.json`, `directions-review.png`, `turn-review.png`, `sha256.json`, `render-pack.mjs`, `verify-pack.mjs` y `README.md`. `compat-8/` conserva ocho direcciones, siete pasos y el esquema original para el integrador de ocho columnas.
- Acabado base: render provisional del rig con albedo por bandas, contorno y detalles de molduras/cristales, sin sombras proyectadas, glow ni haces. Cristales superficiales añadidos en las pendientes existentes porque los planos del rig intersecaban la cabina. Geometría/silueta del rig conservadas. Inspeccionadas las dos hojas de revisión, pose oblicua, ruedas y máscara. No hay personas, letras ni escenario en los atlas.
- Intento artístico adicional: una llamada de edición con image_gen integrado sobre `directions-grid.png`, referencia `car-turnaround-v2.png` solo como acabado/paleta; ambas cargadas con view_image antes. Original inspeccionado y copiado sin retoque a `style-candidate-v1.png` (1676×938 frente a 1600×896 de entrada). Prompt literal y procedencia en `raw/city-car-2d-pack/v2/paint-attempt.json`. Desviaciones: cambia lienzo, contornos/ruedas y apoyo entre filas; queda separado como candidato visual y NO se usa con máscaras ni elipses del render.
- Limitaciones: el rig tiene una carrocería más larga/menos compacta que el utilitario de referencia. Los atlas válidos son provisionales de acabado, no la hoja repintada. El runtime actual asume ocho columnas: para usar 16 Claude debe adaptar el integrador; para reemplazo provisional puede apuntarlo a `compat-8/`. Body/wheels son superficies visibles particionadas, sin reconstrucción de piezas ocultas. No se ha integrado ni modificado código fuera de raw/; no git, smokes ni servidores.
- Verificación: `verify-pack.mjs` pasa para las 23 poses: ángulos, registro, apoyo, no recorte, composición exacta body+wheels=full, extremos E/N idénticos al byte, siete pasos distintos, máscara exclusivamente negro/blanco/#FF2A1A, elipses finitas y discos de canto ocultos, atlas compatible y hashes. 40 elipses visibles, calculadas desde el círculo del rig con profundidad, no estimadas por caja del neumático.
- SHA-256 principales: directions-full `0dd70aa0f32f09dc434f29a7d54b226eb738cb1cd025cfb495ba87d80c11839c`; turn-full `70421f0961cd0f9f8e4145be2a20fa4404c1b4fc0681f2c6b15620e8f084a024`; directions-lights `c364b48fad7493ffdd5a809d52a57b8451e7cee9647c818e79e9ea9d30915259`; turn-lights `9568e95c5ca76937d1a04c52add6b5f128bb372841d7a135c35d309e33bc6d18`; style-candidate-v1 `dd64cfb58588216f29043950537b1239658eb2bbe2ef3df417e4178b89e6d362`. Todos los derivados de render en `sha256.json`.


- 2026-12-23 — Repintado solicitado expresamente por el owner al trasladar la revisión de Claude. Nueva entrega `raw/city-car-2d-pack/v3/`, sin sobrescribir v2. Se comenzó por E, ESE, SE y los siete pasos del giro; mismo acabado extendido después a las 16 direcciones.
- Método y procedencia: trazos y paleta de píxel escritos a mano en `v3/paint-pack.mjs`, aplicados al raster registrado de v2. No es otra generación ni pintura realizada con pincel en un editor: es una pasada artesanal mediante código, con juntas de puertas, molduras, rejilla frontal, matrícula en blanco, sellos/reflejos discretos de cristales, bandas de albedo y contornos interiores. Sin geometría nueva, deformaciones, recortes ni reescalado. No se usó image_gen ni prompt nuevo, conforme a la petición de repintar sobre el render.
- Archivos: `v3/directions-{full,body,wheels,composite,lights}.png` (6400×224, 16 vistas), `v3/turn-{full,body,wheels,composite,lights}.png` (2800×224, siete pasos), PNG por pose, `car-2d.json`, `compat-8/`, `sha256.json`, `paint-pack.mjs`, `verify-pack.mjs` y `README.md`. Comparación E/ESE/SE a escala 1:1: `v3/priority-before-after.png` (arriba v2, abajo v3). Hojas completas: `directions-review.png`, `turn-review.png`.
- Inspección y desviaciones: revisadas E/ESE/SE antes/después, las 16 vistas y el giro. Detalle añadido solo sobre superficies visibles; sin personas, animales, texto, glow, niebla, haces ni sombra de suelo. Se conserva la carrocería larga del rig y un acabado de detalle contenido: falta aprobación artística de Claude. No se reconstruyen superficies ocultas. La pintura añade reflejos estilizados planos y filetes claros, no luz proyectada. Las ruedas se dejan con su acabado v2 a propósito para mantener cada píxel intacto.
- Verificación exhaustiva: 23 poses, 493765 píxeles RGB repintados; alfa/silueta de cada píxel idénticos a v2; ruedas RGBA, cámara, apoyo, anclas, atlasRects y elipses idénticos; body+wheels=full exacto, extremos del giro E/N idénticos al byte, siete pasos distintos, atlas/hashes correctos y originales v2 intactos. `verify-pack.mjs` pasa. Solo cambia la máscara ENE: cinco blancos laterales señalados por Claude pasan a negro; todas las otras máscaras permanecen idénticas. Sin cambios de runtime, git, smokes o servidores.
- SHA-256: directions-full `7dfbe964c74dbfe27775fda3dc5c93520dc694c2ee24be7cb6499b6f57c675a0`; turn-full `50cd5bc9f18b7602c604c5f839d3eeab1af5d51d30cb859cb04f4359cba7dbec`; directions-lights `80f235056c195e5f28dc5ca933ae2bd7fb84ecbecba04616053b39c635a91af6`; turn-lights `9568e95c5ca76937d1a04c52add6b5f128bb372841d7a135c35d309e33bc6d18`. Resto en `v3/sha256.json`.
- Pendiente revisión/selección de Claude; no se cambia el rechazo histórico ni se escribe en su revisión.

**Revisión de Claude**
- **Rechazadas v1 y v2** (2026-12-22). Las dos siguen viéndose desde ~30° (mucho techo y capó), no desde los 14° de la cámara del motor; los ángulos no avanzan 22,5° por igual (v2 repite el perfil en la fila 2) y escala y línea de apoyo cambian entre celdas, como ya anota Codex. El generador de imágenes no sostiene una cámara tan baja ni un giro regular: el sustituto es el punto 1 de `apps/web-demo/assets-src/demos/city-cinematic/PENDIENTES-CODEX.md` (renderizar `car-rig-v2.glb` con la cámara del motor y usarlo de base para el pixel art, con el esquema de `raw/city-car-2d-pack/v1`). Q-048 queda bloqueado hasta entonces (es su punto 2).

- **Pack v2 del rig (`raw/city-car-2d-pack/v2/`), 2026-12-23: ✓ como sprite provisional.** `verify-pack.mjs` pasa (23 poses). La geometría es la que hacía falta: cámara del motor exacta, 16 direcciones regulares, giro de 7 pasos de verdad equiespaciados con el mismo coche en todos, escala y apoyo constantes, capas registradas y máscara de luces. Pegas: (1) el acabado es de render low-poly liso, sin contorno ni píxel, y desentona con las fachadas pixel art; `style-candidate-v1.png` sí tiene el acabado bueno pero no está registrado (lienzo 1676×938, contornos y ruedas movidos), así que no sirve tal cual; (2) en `directions-lights.png`, celda ENE, hay unos píxeles blancos sueltos en el lateral (x≈1525–1560, y≈100–120 del atlas) que no son lente; (3) la carrocería es más larga que el utilitario de referencia (aceptable). Siguiente paso de Codex: repintar a mano encima de este render conservando lienzo, silueta, apoyo y ruedas (las máscaras y elipses siguen valiendo), empezando por E, ESE, SE y el giro, que son los que salen en la cinemática.

### Q-048 · car-16-lights · [-]

Bloqueado hasta aprobar Q-047: se edita la variante aprobada.

- **Prompt**: [prompts/city-cinematic.md](prompts/city-cinematic.md), sección car-16-lights · edición, sin bloque
- **Referencias**: la variante aprobada de `raw/car-16/` (imagen a editar)
- **Variantes**: 1
- **Salida**: `raw/car-16-lights/vN.png`

**Informe de Codex**


- 2026-12-23 — El sustituto de Q-047 incluye ya máscaras geométricas de luces para el pack provisional v2: `raw/city-car-2d-pack/v2/directions-lights.png` y `turn-lights.png`, más PNG por pose y adaptador `compat-8/`. Registro idéntico al render full, negro opaco salvo faros blancos y pilotos #FF2A1A, con oclusión por geometría. Derivadas del mismo pase del rig (no edición generativa), conforme al punto 2 de PENDIENTES-CODEX. Se conserva `[-]` hasta aprobación del pack por Claude; no se ha fingido aprobación ni editado una variante rechazada.
- Verificación offline: paleta exacta, ningún píxel de luz fuera de la silueta, dimensiones/posiciones coincidentes en 23 poses. SHA-256 directions-lights: `c364b48fad7493ffdd5a809d52a57b8451e7cee9647c818e79e9ea9d30915259`; turn-lights: `9568e95c5ca76937d1a04c52add6b5f128bb372841d7a135c35d309e33bc6d18`. Instrucciones y resto de hashes en el pack v2; pendiente integración por Claude.


- 2026-12-23 — Corrección específica de la revisión: `raw/city-car-2d-pack/v3/directions-lights.png` elimina exactamente los cinco píxeles blancos laterales de ENE. El resto de los píxeles de esa máscara, todas las demás poses y el atlas turn-lights conservan el registro y valores v2. Verificado contra las fuentes píxel por píxel. SHA-256 directions-lights: `80f235056c195e5f28dc5ca933ae2bd7fb84ecbecba04616053b39c635a91af6`. Pack pintado v3 y comprobaciones documentados bajo Q-047; pendiente aceptación artística, sin desbloqueo artificial.

**Revisión de Claude**

### Q-049 · city-facades · [✓]

- **Prompt**: [prompts/city-cinematic.md](prompts/city-cinematic.md), sección city-facades, con el bloque de ciudad
- **Referencias**: `apps/web-demo/assets-src/demos/city-cinematic/references/city-night-concept-v1.png` (solo paleta y carácter; su luz no se copia)
- **Variantes**: 1 por textura (6 llamadas)
- **Salida**: `raw/city-facades/<nombre>-vN.png` (`facade-plaster`, `facade-deco`, `facade-painted-brick`, `facade-warehouse`, `facade-arcade-stone`, `pavement-cobble`)

**Informe de Codex**
- 2026-12-22 — image_gen integrado, una llamada por variante. Referencias cargadas con view_image antes de generar: `city-night-concept-v1.png` (solo paleta y carácter; no luz). Inspección visual antes de guardar cada salida; copias originales sin retoques, recortes ni reescalado.
- Archivo: raw/city-facades/facade-plaster-v1.png; 1254×1254; SHA-256: `676168e313511b590beeb9a4e0ffb78d6f685fbe7b37ef5eaf181f94afe0764b`.
- Archivo: raw/city-facades/facade-deco-v1.png; 1254×1254; SHA-256: `054ce2ac0386ce815bc518b572a3aea6c99731e4d54ca0a3c0a12a9af8fea1c3`.
- Archivo: raw/city-facades/facade-painted-brick-v1.png; 1254×1254; SHA-256: `048fcdcbeaf3adf302bd7cd765161c84a6578af8aea02a515395f0d83b81bf31`.
- Archivo: raw/city-facades/facade-warehouse-v1.png; 1254×1254; SHA-256: `129a3b70325b87e0d591dca41112bf9b99c9ac33f8009a4951a969215df8a11a`.
- Archivo: raw/city-facades/facade-arcade-stone-v1.png; 1254×1254; SHA-256: `9a9d1dfda0c40f8da7d85548599d0eb466d2f6fb66550eceedeee0912023b798`.
- Archivo: raw/city-facades/pavement-cobble-v1.png; 1254×1254; SHA-256: `0aa6e9a05755587cf81250b8b0f11ecfdfc86c983e64235fa1356c68115ecd93`.
- Prompt literal usado en cada una de las seis llamadas:
> Prompt de facade-plaster:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Crisp, regular pixels;
> banded (cel) shading only for form; no photographic gradients, no blur, no painterly strokes. NEUTRAL FLAT LIGHTING:
> no cast shadows, no light pools, no glow, no lens flares, no time of day — this is a colour (albedo) source that a
> game engine will light at night. A European city block with personality: worn but cared-for, small details that
> tell stories. No people, no cars, no text unless requested, no watermark.
> 
> Una imagen por textura, cuadrada, que se repita sin costura en horizontal y en vertical (los bordes deben casar), vista de frente, sin perspectiva:
> 
> Fachada de estuco ocre desconchado, con moldura de cornisa y balcones de forja pequeños.
> 
> Reference: palette and character only; do not copy the lighting or layout.
> 
> Prompt de facade-deco:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Crisp, regular pixels;
> banded (cel) shading only for form; no photographic gradients, no blur, no painterly strokes. NEUTRAL FLAT LIGHTING:
> no cast shadows, no light pools, no glow, no lens flares, no time of day — this is a colour (albedo) source that a
> game engine will light at night. A European city block with personality: worn but cared-for, small details that
> tell stories. No people, no cars, no text unless requested, no watermark.
> 
> Una imagen por textura, cuadrada, que se repita sin costura en horizontal y en vertical (los bordes deben casar), vista de frente, sin perspectiva:
> 
> Planta baja de tienda art déco, azulejo verde botella, escaparate con marco de latón (sin letras).
> 
> Reference: palette and character only; do not copy the lighting or layout.
> 
> Prompt de facade-painted-brick:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Crisp, regular pixels;
> banded (cel) shading only for form; no photographic gradients, no blur, no painterly strokes. NEUTRAL FLAT LIGHTING:
> no cast shadows, no light pools, no glow, no lens flares, no time of day — this is a colour (albedo) source that a
> game engine will light at night. A European city block with personality: worn but cared-for, small details that
> tell stories. No people, no cars, no text unless requested, no watermark.
> 
> Una imagen por textura, cuadrada, que se repita sin costura en horizontal y en vertical (los bordes deben casar), vista de frente, sin perspectiva:
> 
> Ladrillo pintado de blanco sucio con restos de un anuncio antiguo descolorido (sin texto legible).
> 
> Reference: palette and character only; do not copy the lighting or layout.
> 
> Prompt de facade-warehouse:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Crisp, regular pixels;
> banded (cel) shading only for form; no photographic gradients, no blur, no painterly strokes. NEUTRAL FLAT LIGHTING:
> no cast shadows, no light pools, no glow, no lens flares, no time of day — this is a colour (albedo) source that a
> game engine will light at night. A European city block with personality: worn but cared-for, small details that
> tell stories. No people, no cars, no text unless requested, no watermark.
> 
> Una imagen por textura, cuadrada, que se repita sin costura en horizontal y en vertical (los bordes deben casar), vista de frente, sin perspectiva:
> 
> Chapa ondulada azul grisácea con remaches y óxido en las juntas.
> 
> Reference: palette and character only; do not copy the lighting or layout.
> 
> Prompt de facade-arcade-stone:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Crisp, regular pixels;
> banded (cel) shading only for form; no photographic gradients, no blur, no painterly strokes. NEUTRAL FLAT LIGHTING:
> no cast shadows, no light pools, no glow, no lens flares, no time of day — this is a colour (albedo) source that a
> game engine will light at night. A European city block with personality: worn but cared-for, small details that
> tell stories. No people, no cars, no text unless requested, no watermark.
> 
> Una imagen por textura, cuadrada, que se repita sin costura en horizontal y en vertical (los bordes deben casar), vista de frente, sin perspectiva:
> 
> Piedra caliza en sillares grandes para pórticos y columnas, con aristas gastadas.
> 
> Reference: palette and character only; do not copy the lighting or layout.
> 
> Prompt de pavement-cobble:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Crisp, regular pixels;
> banded (cel) shading only for form; no photographic gradients, no blur, no painterly strokes. NEUTRAL FLAT LIGHTING:
> no cast shadows, no light pools, no glow, no lens flares, no time of day — this is a colour (albedo) source that a
> game engine will light at night. A European city block with personality: worn but cared-for, small details that
> tell stories. No people, no cars, no text unless requested, no watermark.
> 
> Una imagen por textura, cuadrada, que se repita sin costura en horizontal y en vertical (los bordes deben casar), vista de frente, sin perspectiva:
> 
> Adoquín de granito en abanico, con alguna pieza suelta.
> 
> Reference: palette and character only; do not copy the lighting or layout.
- Inspección y desviaciones: Seis imágenes cuadradas opacas, vistas frontales sin personas, coches ni texto legible. Estuco ocre con balcones/cornisas; art déco verde botella con latón; ladrillo blanco con dibujo publicitario desvaído; chapa azul gris con remaches y óxido; sillares calizos; adoquín en abanico con piezas sueltas. Desviaciones por textura: plaster incorpora macetas, farol, casita de pájaros, ventanas y otros detalles; pinta sombras oscuras bajo balcones/cornisas y una franja de zócalo inferior distinta del borde superior, incompatible con repetición vertical limpia. Deco añade interior de anticuario muy detallado y acera inferior con perspectiva, además de reflejos en latón y zonas oscuras bajo molduras; no repite verticalmente (piedra arriba/acera abajo). Painted-brick añade hiedra, tornillos y hierbas en los bordes; sus manchas y vegetación no parecen enlazar al repetir. Warehouse es más regular, pero las juntas oscuras y remaches llevan sombreado direccional y los cortes de ondas no garantizan continuidad exacta. Arcade-stone añade hiedra/musgo y grietas; juntas/aristas muestran sombreado de volumen y detalles sin continuidad garantizada en bordes. Cobble incluye hojas, flores y sombras bajo dos adoquines sueltos; los abanicos parecen aproximarse a un patrón repetible pero no garantizan encaje exacto. No se ha certificado repetición sin costura de ninguna, ni corregido luz o bordes. Sin glow, rayos ni niebla visibles. Los prompts conservan el bloque de ciudad literal, las descripciones y requisitos de textura, añadiendo solo el rol de la referencia.
- Comprobación de píxeles (muestreo cada 10 px, solo lectura): facade-plaster-v1.png: alfa 0 en 0 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—; facade-deco-v1.png: alfa 0 en 0 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—; facade-painted-brick-v1.png: alfa 0 en 0 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—; facade-warehouse-v1.png: alfa 0 en 0 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—; facade-arcade-stone-v1.png: alfa 0 en 0 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—; pavement-cobble-v1.png: alfa 0 en 0 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—. El muestreo no garantiza ausencia de defectos entre muestras.

**Revisión de Claude**
- **Aprobadas las seis** (2026-12-22) e integradas en las láminas (`city-cinematic-dressing.mjs`): estuco en las plantas del pórtico y bloques, art déco como fila de tiendas bajo el pórtico (sus escaparates son la máscara emisiva), ladrillo pintado en la esquina del hotel, chapa en el almacén, sillar en columnas y adoquín en aceras y plaza. Piedra, chapa y adoquín casan sin costura; estuco casa por plantas. Art déco y ladrillo pintado se usan como franja única (en vertical repiten el escaparate y el anuncio). Buena personalidad y sin luz pintada.

### Q-050 · city-props · [✓]

- **Prompt**: [prompts/city-cinematic.md](prompts/city-cinematic.md), sección city-props, con el bloque de sprite de ciudad
- **Referencias**: `apps/web-demo/assets-src/demos/city-cinematic/references/car-turnaround-v2.png` (solo trazo y sombreado)
- **Variantes**: 1 por objeto (6 llamadas)
- **Salida**: `raw/city-props/<nombre>-vN.png` (`kiosk`, `bus-shelter`, `street-tree`, `bench-bin`, `traffic-light`, `neon-sign`)

**Informe de Codex**
- 2026-12-22 — image_gen integrado, una llamada por variante. Referencias cargadas con view_image antes de generar: `car-turnaround-v2.png` (solo trazo y sombreado). Inspección visual antes de guardar cada salida; copias originales sin retoques, recortes ni reescalado.
- Archivo: raw/city-props/kiosk-v1.png; 1312×1199; SHA-256: `fb03cc1f219d2bc7c463cea875551d7f6053a494cbd3618da35c5cb450d3f131`.
- Archivo: raw/city-props/bus-shelter-v1.png; 1536×1024; SHA-256: `d4003890b3b66dfd2a88202dce8f44c9eaafd2c49148349fa296f0e10dae6d1f`.
- Archivo: raw/city-props/street-tree-v1.png; 1316×1195; SHA-256: `c217a4c6ad67fe163657639eea3367eecf60d4b54c644ffbf20749416de58335`.
- Archivo: raw/city-props/bench-bin-v1.png; 1774×887; SHA-256: `5c4cb7faf7d3375a51c5db5f7c04f8e587fb7dea090c2c5eee2c9b647e85c007`.
- Archivo: raw/city-props/traffic-light-v1.png; 1024×1536; SHA-256: `6ab0ef53b7170a04870dfa7be07cef22dc0f1bd4eba3b34e17b7443ae3580cf2`.
- Archivo: raw/city-props/neon-sign-v1.png; 1024×1536; SHA-256: `2bb8ee4e321c22346f4368165b271a9d1e2a5111e108f6f99092cbfa17c1daec`.
- Prompt literal usado por objeto, una llamada para cada uno:
> Prompt de kiosk:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, crisp regular pixels,
> dark soft outline, banded (cel) shading. ISOLATED ASSET ONLY on a fully transparent background: no ground, no
> shadow, no environment, no frame, no text except what is requested. Camera: orthographic, almost frontal, looking
> 14 degrees down (we see a thin sliver of the top surfaces). Neutral flat lighting: no glow, no light beams.
> 
> Un objeto por imagen:
> 
> Quiosco de prensa de chapa verde con toldo a rayas, persiana medio bajada, revistas sin texto legible.
> 
> Reference: outline and banded shading only; do not draw the car.
> 
> Prompt de bus-shelter:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, crisp regular pixels,
> dark soft outline, banded (cel) shading. ISOLATED ASSET ONLY on a fully transparent background: no ground, no
> shadow, no environment, no frame, no text except what is requested. Camera: orthographic, almost frontal, looking
> 14 degrees down (we see a thin sliver of the top surfaces). Neutral flat lighting: no glow, no light beams.
> 
> Un objeto por imagen:
> 
> Marquesina de autobús de cristal y acero, con banco.
> 
> Reference: outline and banded shading only; do not draw the car.
> 
> Prompt de street-tree:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, crisp regular pixels,
> dark soft outline, banded (cel) shading. ISOLATED ASSET ONLY on a fully transparent background: no ground, no
> shadow, no environment, no frame, no text except what is requested. Camera: orthographic, almost frontal, looking
> 14 degrees down (we see a thin sliver of the top surfaces). Neutral flat lighting: no glow, no light beams.
> 
> Un objeto por imagen:
> 
> Plátano de sombra joven con alcorque de hierro.
> 
> Reference: outline and banded shading only; do not draw the car.
> 
> Prompt de bench-bin:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, crisp regular pixels,
> dark soft outline, banded (cel) shading. ISOLATED ASSET ONLY on a fully transparent background: no ground, no
> shadow, no environment, no frame, no text except what is requested. Camera: orthographic, almost frontal, looking
> 14 degrees down (we see a thin sliver of the top surfaces). Neutral flat lighting: no glow, no light beams.
> 
> Un objeto por imagen:
> 
> Banco de listones de madera y papelera de hierro a su lado.
> 
> Reference: outline and banded shading only; do not draw the car.
> 
> Prompt de traffic-light:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, crisp regular pixels,
> dark soft outline, banded (cel) shading. ISOLATED ASSET ONLY on a fully transparent background: no ground, no
> shadow, no environment, no frame, no text except what is requested. Camera: orthographic, almost frontal, looking
> 14 degrees down (we see a thin sliver of the top surfaces). Neutral flat lighting: no glow, no light beams.
> 
> Un objeto por imagen:
> 
> Semáforo de poste en ámbar apagado (lentes sin brillo).
> 
> Reference: outline and banded shading only; do not draw the car.
> 
> Prompt de neon-sign:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, crisp regular pixels,
> dark soft outline, banded (cel) shading. ISOLATED ASSET ONLY on a fully transparent background: no ground, no
> shadow, no environment, no frame, no text except what is requested. Camera: orthographic, almost frontal, looking
> 14 degrees down (we see a thin sliver of the top surfaces). Neutral flat lighting: no glow, no light beams.
> 
> Un objeto por imagen:
> 
> Rótulo vertical de neón apagado que dice exactamente HOTEL (tubos sin encender, soporte metálico).
> 
> Reference: outline and banded shading only; do not draw the car.
- Inspección y desviaciones: Seis assets aislados con alfa real, sin escenario ni suelo exterior. Kiosk: quiosco verde, toldo rayado, persiana medio bajada y revistas sin letras legibles. Las portadas contienen dibujos pequeños de persona, gato, pájaro y coche impresos, no personajes sueltos. Bus-shelter: acero, cristal y banco presentes. Street-tree: árbol joven de hojas palmeadas y corteza moteada, con alcorque de hierro. Bench-bin: banco de listones y papelera a su lado. Traffic-light: poste y tres lentes rojo/ámbar/verde. Neon-sign: HOTEL escrito correctamente en vertical, tubos crema y soportes metálicos. Desviaciones: marquesina, semáforo y HOTEL llevan un halo gris difuso amplio fuera de sus contornos, pese a no glow/no shadow; no se ha eliminado. Cristal de la marquesina representado como azul bastante opaco con grandes reflejos diagonales; no es vidrio ópticamente transparente. Semáforo con las tres lentes coloreadas y brillos interiores; no destaca solo ámbar y no queda inequívocamente apagado. HOTEL tiene tubos claros sin halo de luz local evidente en cada letra, pero sí el halo gris exterior y reflejos en tubos/placa. Quiosco, banco y papelera muestran gradientes suaves en metal y madera. Ángulos de cubiertas/asientos/rejilla más elevados que una rendija de 14°, sin coincidencia exacta de cámara entre los seis. Bordes con algún píxel coloreado residual; el muestreo encuentra uno magenta en bench-bin, que no se ha corregido. Sin texto adicional legible, haces, niebla de escena ni sombras de suelo definidas. Se añadió solo la frase que limita la referencia a trazo/sombreado y excluye dibujar el coche.
- Comprobación de píxeles (muestreo cada 10 px, solo lectura): kiosk-v1.png: alfa 0 en 6631 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—; bus-shelter-v1.png: alfa 0 en 8484 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—; street-tree-v1.png: alfa 0 en 12532 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—; bench-bin-v1.png: alfa 0 en 10964 muestras; 1 muestras magenta, 1 exactas #FF00FF, 1 colores, dominante #FF00FF; traffic-light-v1.png: alfa 0 en 13376 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—; neon-sign-v1.png: alfa 0 en 10073 muestras; 0 muestras magenta, 0 exactas #FF00FF, 0 colores, dominante #—. El muestreo no garantiza ausencia de defectos entre muestras.

**Revisión de Claude**
- **Aprobados los seis** (2026-12-22) e integrados como recortes verticales de cara a la cámara en la escena 3D de las láminas (profundidad y sombras reales): quiosco y marquesina en la acera sur, árboles, banco y semáforo en la norte, neón HOTEL en la fachada de la esquina (sus tubos brillan solos y llevan una luz rosa que parpadea), y una fila de árboles, banco y marquesina en primer término. Vista frontal: encaja con la cámara a 14°.

### Q-051 · city-sky · [✓]

- **Prompt**: [prompts/city-cinematic.md](prompts/city-cinematic.md), sección city-sky, con el bloque de ciudad (variante de noche)
- **Referencias**: `apps/web-demo/assets-src/demos/city-cinematic/references/city-night-concept-v1.png` (paleta)
- **Variantes**: 2
- **Salida**: `raw/city-sky/vN.png`

**Informe de Codex**
- 2026-12-22/23 — Q-051 terminada: dos llamadas independientes con image_gen integrado y transparent_background=true. Referencia única `apps/web-demo/assets-src/demos/city-cinematic/references/city-night-concept-v1.png`, cargada con view_image antes de generar, solo paleta. Cada imagen inspeccionada antes de guardar. Originales sin corrección, recorte ni reescalado.
- Archivos: `raw/city-sky/v1.png` y `raw/city-sky/v2.png`, ambas 1672×941. V1 generada el 22 y guardada al reanudar el 23; v2 generada y guardada el 23.
- Prompt literal usado, idéntico en ambas llamadas; bloque de ciudad literal + aclaración de variante nocturna autorizada por la sección + prompt city-sky + rol de referencia:
> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Crisp, regular pixels;
> banded (cel) shading only for form; no photographic gradients, no blur, no painterly strokes. NEUTRAL FLAT LIGHTING:
> no cast shadows, no light pools, no glow, no lens flares, no time of day — this is a colour (albedo) source that a
> game engine will light at night. A European city block with personality: worn but cared-for, small details that
> tell stories. No people, no cars, no text unless requested, no watermark.
> 
> Night variant: this is the only piece with painted lighting (it is distant, with fog). For this sky layer, override the neutral-lighting/no-glow/no-time-of-day restrictions above with the requested nighttime lighting below.
> 
> A 16:9 night sky over a distant city skyline: deep indigo gradient, a few thin clouds catching city glow, faint
> stars; at the bottom third, silhouettes of far rooftops, chimneys, a water tower and a church spire with sparse lit
> windows. Everything below the skyline is fully transparent. No moon, no people, no text.
> 
> Reference: palette only.
- Inspección: cielo índigo con estrellas tenues, nubes finas iluminadas por la ciudad, tejados/chimeneas lejanos, torre de agua y aguja de iglesia con ventanas dispersas. Sin luna, personas, coches, letras ni marcas visibles. Luz, degradado y bruma pintados conforme a la excepción explícita de city-sky.
- Desviaciones de composición: v1 línea principal de tejados aprox. 55–67 % de altura, aguja al 45 % y torre de agua al 53 %; cercana al tercio inferior pero sobresale por arriba. V2 desplaza mucho la ciudad hacia arriba: tejados aprox. 29–38 %, aguja al 22 %, torre de agua al 26 %, en lugar del tercio inferior. Las nubes son más numerosas que unas pocas (aprox. seis grupos). Hay bandas horizontales amplias en el gradiente de ambas; no corregidas.
- Desviaciones de alfa: ambas tienen fondo inferior mayoritariamente transparente, pero no queda TODO lo inferior limpio, y también hay mucha semitransparencia en cielo/ciudad. Muestreo de cada fila y cada 10 columnas: v1 51991 muestras alfa 0 y 105970 semitransparentes; primera fila totalmente vacía en ese muestreo y=634 (~67 %); 1376 muestras con alfa no nulo en el cuarto inferior. V2 97278 muestras alfa 0 y 60809 semitransparentes; primera fila vacía y=359 (~38 %); 10 muestras con alfa no nulo en el cuarto inferior. Comprobación adicional cada 5 px: alfa máximo 1/255 en el cuarto inferior de ambas; residuos casi invisibles. En el cielo central los puntos comprobados tienen alfa 252–253/255. Se conservan sin limpieza. El muestreo no equivale a certificar todos los píxeles.
- SHA-256 v1: `650066232c29d3936afd2a378732413331c4aab327a8871481c0f6e305e23adc`; v2: `5b817666c6a3dc680fb7d3baa1d7b4fffa382be12cee6a87d509c537ae7b5a0e`.

**Revisión de Claude**
- 2026-12-23 — v1 ✓ (v2 descartada: la ciudad sube al 30 % y en el plano general quedaría tapada). Integrada en las láminas como telón vertical tras el pórtico (`city-cinematic-plates.mjs`, `SKY`): recortada a la última fila opaca, repetida en x cada 55 m, con la línea de tejados asomando sobre las azoteas, y entera en la máscara emisiva para que el motor la deje con su luz pintada. Con la cámara a 14° solo se ve en el plano general (encuadrado más alto: `lookAt` z −22); en el pórtico y la esquina el borde de arriba cae en las fachadas. Las bandas del degradado no se notan a esa escala.

**Revisión de Claude — 2026-12-23 (repeticiones)**
- F-049 v5 ✓ (corredor 55–67 %, solo siluetas; v4 válida de reserva) y F-057 v4 ✓ (solo esquinas, centro limpio). Integradas en `forest-layers.mjs` (`far-trees` v5, `foreground-close` v4 sin `edgeOnly`) y como plano `far-trees` (-0.70) en la escena. La alineación del corredor con el castillo queda por afinar.

### F-059 · forest-main (escala) · sobre magenta · [✓]

- **Prompt**: [prompts/forest-night.md](prompts/forest-night.md), sección `forest-main-escala`, precedida del bloque nocturno
- **Referencias**: `apps/web-demo/public/assets/sprites/david/david_idle.png` (escala) + `raw/forest-main/v1.png` (**composición y paleta**: misma disposición, solo cambia la escala de los objetos)
- **Variantes**: 3
- **Salida**: `raw/forest-main/vN.png` (continúa la numeración: v4, v5, v6 si v2 y v3 ya existen)
- **Notas**: El owner (2026-12-23) ve señal y santuario casi el doble de altos que David. Misma capa, mismo camino y mismo suelo, pero con los objetos a escala humana. Claude la sustituye por v1 solo si la banda del camino sigue despejada.

**Informe de Codex**
- 2026-12-23 — Ejecutada por instrucción explícita del owner, que autoriza el pedido pese a su marcador inicial `[-]`. Tres llamadas independientes con image_gen integrado; bloque nocturno vigente + sección `forest-main-escala`, idéntico en las tres. Referencias cargadas con view_image antes de generar: David solo para escala/trazo (no aparece) y forest-main/v1 para composición y paleta. No se adjuntó castillo ni otras imágenes.
- Archivos: `raw/forest-main/v4.png`, `raw/forest-main/v5.png`, `raw/forest-main/v6.png`, todas 1672×941, opacas sobre magenta. Cada imagen inspeccionada antes de guardar. Copias originales sin retoques, recortes ni reescalado; no se ha sustituido v1 ni modificado el pipeline o assets publicados. Sin smokes ni builds.
- Prompt final exacto: `raw/forest-main/F-059-prompt.json`. Única reformulación: aclarar el papel de las dos referencias y excluir dibujar a David. Procedencia, metadatos y muestreo: `raw/forest-main/F-059-outputs.jsonl`.
- Inspección: las tres conservan la distribución general (señal izquierda, santuario derecha, valla más a la derecha), paleta y camino horizontal amplio con pocas piedras. Objetos, rocas y vegetación mucho menores que en v1. Señales con dos tablas en blanco, santuario con nicho vacío. Sin personas, animales, texto, halos, niebla, rayos ni volutas. Sombreado local de volumen/contacto presente; no hay grandes sombras direccionales visibles.
- Desviaciones de escala: la reducción excede los porcentajes literales pedidos. Estimación visual: señal ~11–13 % del alto frente al 30 %; santuario ~16–17 % frente al 35 %, ancho ~6 % frente al 9 %; valla ~6–8 % frente al 8 %. Señal al ~15–17 % del ancho y santuario al ~75–77 % (objetivo 78 %). No se certifican relaciones de altura con David dentro del motor: David no está compuesto en la imagen.
- Desviaciones de composición: todas conservan árboles retorcidos por encima de la línea del suelo, pese a la prohibición de árboles/matorral alto; el mayor llega aprox. al 56 % de altura en v4, al 52 % en v5 y al 55 % en v6. El borde principal de hierba queda al ~77–81 %, no al 60 % solicitado. Camino limpio principalmente al ~81–94 % en v4, ~78–95 % en v5 y ~80–95 % en v6; no cubre toda la banda 70–92 % porque la vegetación/objetos ocupan su parte alta. Son estimaciones visuales, no máscaras de tránsito. Valla poco rota en las tres. Se conserva la disposición general, no registro exacto de píxeles con v1.
- Magenta: muestreo cada 5 px con umbral R>0.78, G<0.28, B>0.78: v4 72,52 % (dominante #FC02FA), v5 69,78 % (#FD03FB), v6 69,53 % (#FD04FB). No es #FF00FF exacto; sin corrección. El muestreo no acredita mate limpio completo ni banda transitable.
- SHA-256 v4: `ac8dd5a26f1c721e179f4aa98bfaf53ee344551075e89aea3bfcdc8039b6d892`; v5: `2a1654c495c2222a05e5d091f6f22b1b4d2acc12dc66350bf852af7703a5de25`; v6: `abec09d2cf73cff37a0b915663c86a201eadd44a0a4e8c2fde98df2af0a468bb`.
- Generadas, pendientes de revisión de Claude. La aprobación requiere comprobar escala y camino en el montaje; no se afirma cumplimiento completo del prompt.

**Revisión de Claude**

**Revisión de Claude — 2026-12-23 (F-059)**: v4 ✓ (camino limpio, objetos pequeños; v5/v6 válidas). Se usa con `rectAt(1.15, 0.87, 890)` (los objetos pedidos salieron más pequeños de lo necesario, así que se escala en código); sin `cutMain`. Señal y santuario del arte nuevo quedan a escala humana.

## Plantilla `mist-post` (create-pointclick-game)

Plan y revisión: [template-assets-step-0.md](../../../../docs/agents/codex/template-assets-step-0.md). Estilo: `style-template.md`. Un pedido abierto cada vez.

### T-001 · template-player-idle-south · transparente · [✓]

- **Prompt**: [prompts/template-player-idle-south.md](prompts/template-player-idle-south.md)
- **Estilo**: «Bloque de personaje» de [style-template.md](style-template.md)
- **Referencias**: ninguna
- **Variantes**: 1
- **Salida**: `raw/template-player-idle-south/v1.png`
- **Notas**: Referencia de diseño de Nara. No generar nada más de la plantilla hasta que Claude y el owner la aprueben, vista en el juego a su tamaño.

**Informe de Codex**
- 2026-12-28 — Ejecutado tras comprobar la revisión de Claude del paso 0 y la indicación del owner en el chat. Una llamada con `image_gen` integrado, `transparent_background=true`, sin referencias ni variantes adicionales.
- Archivo: `raw/template-player-idle-south/v1.png`, PNG RGBA 1024×1536, 1.214.113 bytes. Inspeccionado antes de copiar; original íntegro, sin recortar, retocar, reescalar ni convertir. SHA-256 de origen y copia coincidentes: `f8398938af8008f27ab2570ce95a63eb852e1fef480715fcd1f3fd07742e95c1`.
- Prompt final exacto: `raw/template-player-idle-south/T-001-prompt.json`. Bloque de personaje de `style-template.md` + sección «Prompt» de `prompts/template-player-idle-south.md`, sin reformulaciones ni requisitos añadidos. Metadatos y comprobaciones: `raw/template-player-idle-south/T-001-output.json`.
- Inspección visual: una figura frontal de cuerpo completo, manos vacías, pelo corto rizado, chaleco azul petróleo, camisa crema, pañuelo óxido, pantalón oscuro, botas ocre y cartera a su izquierda (derecha del espectador). Sin texto, entorno, suelo ni sombra de contacto visible. Diseño y proporciones pendientes de revisión del owner.
- Transparencia: cuatro esquinas con alfa 0; 1.159.144 píxeles transparentes (73,70 %). Caja con alfa ≥128: `(256,69)`–`(744,1467)`, con cuerpo y botas dentro del lienzo. **Desviaciones**: alfa no binario, máximo 254 y ningún píxel con alfa 255; no se ha corregido. El corte y cualquier halo deben comprobarse sobre fondos claros/oscuros en el montaje; no se certifica limpieza final.
- Generada, pendiente de revisión de Claude y el owner en el juego a tamaño real. Sin integración, exportación WebP, smoke ni aprobación artística; no se han generado frames ni fondos posteriores. No quedan pedidos `[ ]` ejecutables.
- 2026-12-28 — El owner valida el diseño en la galería y ordena «valido continua». Se registra su visto bueno en `raw/template-player-idle-south/T-001-review.json` y se prepara el piloto de la revisión del paso 0: un fotograma de andar y la sala 1, de uno en uno. Este visto bueno no acredita todavía el montaje ni el smoke de la plantilla.

**Revisión de Claude**
- 2026-12-30 — ✓ v1. Diseño, silueta y corte limpios sobre blanco, negro y verde: el alfa máximo de 254 no se nota y no hay halo claro. Es el modelo de luz del resto de Nara.


### T-002 · template-player-walk-south · piloto de un fotograma · [✓]

- **Prompt**: [prompts/template-player-walk-south-pilot.md](prompts/template-player-walk-south-pilot.md)
- **Estilo**: «Bloque de personaje» de [style-template.md](style-template.md)
- **Tipo**: edición de la referencia aprobada por el owner en el chat
- **Referencias**: `apps/web-demo/assets-src/generated/raw/template-player-idle-south/v1.png` (imagen a editar; identidad y encuadre)
- **Variantes**: 1; solo el primer fotograma de andar hacia el sur
- **Salida**: `raw/template-player-walk-south/v1.png`
- **Notas**: Instrucción directa del owner «valido continua». Se ejecuta el piloto previsto por la revisión de Claude del paso 0, sin producir el resto del ciclo ni nuevas direcciones. Después, solo la sala 1 para revisar el conjunto.

**Informe de Codex**
- 2026-12-28 — Un fotograma generado con `image_gen` integrado, edición de `template-player-idle-south/v1.png` cargada antes con `view_image`; única referencia, sin fondos ni otros personajes. Transparencia solicitada y conservada.
- Archivo `raw/template-player-walk-south/v1.png`, 1024×1536 RGBA, 1.232.971 bytes. Copia idéntica al original, sin recorte, retoque, reescalado ni exportación. SHA-256 `eb3ff48cc4f6e47b4034256fffa41619322fe221a0f28c8d7d057b8b1bad7593`.
- Prompt final exacto: `raw/template-player-walk-south/T-002-prompt.json`, bloque de personaje + sección Prompt del pedido, sin añadidos. Metadatos: `raw/template-player-walk-south/T-002-output.json`.
- Inspección: Nara frontal, misma cara, pelo y vestuario; pierna izquierda adelantada, manos vacías, cartera a su izquierda y balanceo de brazos. Cuerpo y botas enteros, sin letras, suelo ni sombra de contacto visible. Lienzo igual al de reposo.
- Desviaciones/registro: caja alfa ≥128 `(252,69)`–`(767,1469)`, frente a `(256,69)`–`(744,1467)` de reposo: misma altura superior, suela 2 px más baja y anchura mayor por el gesto. Alfa máximo 254, no binario, sin píxeles alfa 255; no se ha corregido. Recorte y continuidad pendientes de montaje. Es un frame piloto, no una animación completa.
- Pendiente de revisión del conjunto con sala 1. Sin integración en la plantilla ni smoke; el resto del ciclo sigue sin generar.

**Revisión de Claude**
- 2026-12-30 — ✓ con correcciones, el ciclo entero (17 de los 18 pasos). (1) **Color**: cada edición salía más pálida que la anterior (pantalón de 42,43,62 en reposo a 81,69,100 en el sexto paso); se iguala la luz de cada fotograma a la de su reposo sin tocar los tonos. (2) **Orden**: las fases venían mezcladas; sur 2-3-1-5-4-6, norte 2-3-1-6-4-5 y este 1-2-3-6-4 (el 5 repetía el 3). Nada se ha vuelto a generar. Lo hace `apps/web-demo/scripts/mist-post-art.mjs`, y lo aprobado queda en `apps/web-demo/assets-src/templates/mist-post/`.


### T-004 · template-room-1 · patio postal · [✓]

- **Prompt**: [prompts/template-room-1.md](prompts/template-room-1.md)
- **Estilo**: «Bloque de fondos» de [style-template.md](style-template.md)
- **Referencias**: `apps/web-demo/assets-src/generated/raw/template-player-idle-south/v1.png` (solo trazo, paleta y escala; Nara no aparece)
- **Variantes**: 1
- **Salida**: `raw/template-room-1/v1.png`
- **Notas**: Segunda pieza del piloto tras la validación del owner. Fondo sin personajes ni objetos que se recogen: cordel y llave se añadirán en capas. No producir salas 2/3 hasta revisar este conjunto.

**Informe de Codex**
- 2026-12-28 — Una llamada con `image_gen` integrado y `transparent_background=false`. Única referencia: Nara frontal validada, cargada con `view_image` antes de generar, usada solo para trazo, paleta y escala. Sin usar fondos ni material de otros juegos.
- Original `raw/template-room-1/v1.png`, 1672×941, opaco, inspeccionado y copiado sin retoque, recorte, reescalado ni conversión. Prompt exacto en `raw/template-room-1/T-004-prompt.json`; dimensiones, bytes, SHA-256 y desviaciones en `raw/template-room-1/T-004-output.json`.
- Inspección: patio de piedra crema y madera, puerta verde agua a la derecha, sacas/paquetes a la izquierda, gancho vacío, rejilla a ras del suelo y montañas con niebla distante. Sin personas, animales, texto, llave ni cordel pintados. Centro y primer plano amplios y legibles.
- Desviaciones: lienzo 1672×941 en lugar de 1920×1080; suelo principal desde ~63 % en vez del 55 %. Sobre coordenadas normalizadas a 1920×1080, gancho aprox. `(400,420)` en vez de `(370,500)`, rejilla aprox. `(750,735)`–`(995,790)` en vez de `(740,660)`–`(970,730)`, umbral de puerta cerca de y=680. Maceteros de borde invaden parte del contorno transitable inicial. Son estimaciones visuales, no mediciones de una máscara: hay que recalibrar hotspots y suelo antes de integrar.
- Piloto generado, pendiente de revisar junto al frame de andar. No se aprueban fondo, escala ni colisiones; sin integración en la plantilla, exportación WebP o smoke. Salas 2/3 y ciclos completos siguen bloqueados para producción.
- 2026-12-28 — Relevo solicitado por el owner: hilo anterior archivado. Se preparó un consumidor aislado en `raw/template-pilot/` con el motor y renderer actuales, sin modificar la plantilla de serie. Exportaciones WebP derivadas (333.216 bytes), originales intactos, pies registrados en y=383 y geometría recalibrada. Build y typecheck exit 0; verificador con 6 puntos, 30 rutas, 6 interacciones y cero problemas de contenido. Publicado en https://mist-post-art-review-20261228.dualacorn64.chatgpt.site/play/ . Una pose de andar reutilizada provisionalmente; sin inventario ni salas nuevas. Smoke visual, halo y revisión artística siguen pendientes; no se desbloquean ciclos completos ni salas 2/3. Informe: `docs/agents/codex/reports/template-assets-pilot-continuation.md`.
- 2026-12-29 — El owner ordena «Pues sigue hasta acabar», habilitando la continuación sin pausas entre pedidos. Generación y preparación completas para revisión: 41 fotogramas (31 Nara + 5 Miro + 5 Sila), tres salas, ocho objetos, cuatro estados, portada y cabecera con imagegen integrado; UI original SVG/WebP. 81 exportaciones, 1.549.204 bytes de ejecución + 210.310 de cabecera. La cuota agotada se restableció y se completó el material. Originales intactos; prompts y desviaciones en `raw/template-*/`. Colección: https://mist-post-art-review-20261228.dualacorn64.chatgpt.site/collection/ . Piloto ampliado a tres salas con APIs existentes, sin tocar plantilla de serie. Build/typecheck y 84 rutas/12 interacciones/restauración headless pasan. Variaciones de proporción/fase, halos, juntas de capas y smoke visual pendientes; no es aprobación artística ni aventura final. Informe y tareas para Claude: `docs/agents/codex/reports/template-assets-delivery.md`.
- 2026-12-29 — Feedback de animaciones: eliminada la normalización individual de altura, escala fija por actor en 41 frames; seis pasos este regenerados con reposo lateral como referencia, originales anteriores conservados. Manifest v2, revisión de animación 2. Dispersión de anchura de cabeza lateral 17→1 px; agachado preservado. Arte de ejecución 1.529.416 bytes. Build/typecheck y verificadores pasan; hoja de contacto inspeccionada. Revisión artística del movimiento y navegador pendientes. Informe: `docs/agents/codex/reports/template-animation-registration-fix.md`.

**Revisión de Claude**
- 2026-12-30 — ✓ las tres salas y la portada: Nara, Miro y Sila encajan en puertas, mesa y barandilla con la escala de `scale.json` v2. ✓ las cuatro capas de estado: sin juntas visibles a su tamaño. ✓ los ocho objetos, legibles a 32 px; se les ha quitado el borde morado que dejó el magenta (hasta el 8 % de sus píxeles). **Redibujados** tres iconos: «coger» y «empujar» se leían como un gesto obsceno, y el de menú era oscuro sobre transparente y se perdía. Los cursores compuestos (flecha con símbolo) se distinguen mal a 32 px: usarlos a 48 o más.
- Pendiente fuera de esta cola: la segunda plantilla jugable (puzle, inventario, las dos interfaces y su smoke) y elegir la licencia del arte. Ningún asset se da por cerrado hasta que esa plantilla corra con él.


## Título de «La última luz» (owner, 2026-12-29)

### LL-T01 · last-light-title-ui · kit del menú: botones, panel, deslizador, interruptor y rótulo · [✓]

- **Prompt**: [prompts/last-light-title-ui.md](prompts/last-light-title-ui.md)
- **Estilo**: el bloque de estilo de ese mismo archivo (el de los fondos de `last-light`: azul verdoso oscuro, piedra crema, nogal y óxido, toques de latón)
- **Referencias**: `raw/last-light/lantern-room/v1.png` y `raw/last-light/pier/v1.png` (solo paleta y trazo; no deben aparecer en la pieza)
- **Variantes**: 1 de cada pieza: `button` en tres estados (`normal`, `focus`, `pressed`), `panel`, `slider-thumb`, `toggle` (`off`, `on`) y `lettering` en dos idiomas (`es`, `en`)
- **Salida**: `raw/last-light-title-ui/button-normal/v1.png`, `button-focus/v1.png`, `button-pressed/v1.png`, `panel/v1.png`, `slider-thumb/v1.png`, `toggle-off/v1.png`, `toggle-on/v1.png`, `lettering-es/v1.png`, `lettering-en/v1.png`. Todas sobre magenta liso, salvo que se indique lo contrario
- **Notas**: Petición del owner («pídele a Codex que genere assets para botones etc.»). Sirven para que el menú del título nuevo (cabeza del robot, mar con rocas, lluvia y menú a la derecha) quede integrado con el arte del juego. Maqueta de la composición en `docs/handoff/color-control-and-last-light-robot.md`, sección 3. Los tres estados del botón deben ser idénticos en forma, tamaño y posición. Texto solo en `lettering`, escrito exactamente como se pide. Otro agente (`investigacion`) edita ahora `TitleMenu.tsx`, `RobotTitle.tsx` y `presentation.ts`; esta cola no los toca.

**Informe de Codex**
- 2026-12-29 — Ejecutado el único pedido pendiente, LL-T01: nueve llamadas independientes con `image_gen` integrado, una por pieza/estado/idioma. Referencias cargadas con `view_image` antes de generar: únicamente `raw/last-light/lantern-room/v1.png` y `raw/last-light/pier/v1.png`, usadas para paleta y trazo. Fondo magenta opaco solicitado en las nueve llamadas.
- Originales inspeccionados y copiados íntegros a `raw/last-light-title-ui/{button-normal,button-focus,button-pressed,panel,slider-thumb,toggle-off,toggle-on,lettering-es,lettering-en}/v1.png`. Sin sobrescrituras, recorte, retoque, eliminación de magenta, reescalado ni conversión. SHA-256 de origen y copia coincidentes en las nueve imágenes.
- Prompts finales exactos y rutas originales: `raw/last-light-title-ui/LL-T01-prompts.json`. Bloque de estilo completo del prompt + condiciones comunes + sección de cada pieza, desglosando estados e idiomas por llamada. Se explicita que las referencias son de estilo y no escenas a reproducir; no se añaden referencias. Bytes, dimensiones, tipo PNG y hashes: `raw/last-light-title-ui/LL-T01-output.json`.
- Inspección: paleta azul verdosa, latón y óxido, márgenes magenta, piezas completas y sin personajes. El panel tiene campo interior vacío; el mando es cuadrado con aro azul y remache central. Los dos rótulos se leen «La última luz» (tilde correcta) y «The Last Light», en una línea. No aparece texto en las otras piezas.
- **Desviaciones**: `button-focus/v1.png` contiene dos botones apilados (el inferior iluminado), y `button-pressed/v1.png` contiene tres (el inferior más oscuro), pese al desglose por estado. `button-normal/v1.png` contiene uno; formas, tamaños, encuadres y esquinas difieren entre llamadas, por lo que NO son intercambiables directamente. No se han extraído ni corregido los estados. El botón normal es visualmente menos alargado que la proporción 6,5:1 solicitada. `toggle-off` y `toggle-on` representan las posiciones pedidas, pero cambian la forma y el encuadre del soporte; la lámpara del estado encendido es más grande de lo indicado. Los rótulos incluyen una placa decorada además de las letras. Hay sombreado suave y bordes suavizados: son originales ilustrados, no píxeles de rejilla certificados. No se ha certificado uniformidad cromática exacta del magenta ni calidad de recorte a tamaño de ejecución.
- Generación terminada, pendiente de revisión de Claude. Sin integración en el menú, sin tocar `TitleMenu.tsx`, `RobotTitle.tsx` ni `presentation.ts`, y sin aprobar artísticamente las piezas. No quedan pedidos `[ ]` en la cola.

**Revisión de Claude**
- 2026-12-30 — ✓ e integrado: botones, panel y mando del deslizador ya estaban en el menú. Los interruptores pintados no comparten placa, así que el del juego se compone con el botón y el mando (`last-light-title-ui.mjs … switch`), y la cruz de cerrar es propia: el menú ya no usa ninguna pieza de BASS. Los rótulos valen, pero no se usan: el título se escribe con la letra del juego, que se adapta a cada pantalla.

- 2026-12-29 — Corrección: SÍ ejecutar. Primero se creyó que el menú ya tenía sus botones, pero son los del menú de BASS (`/assets/demos/bass/ui/*.webp`); La última luz no tiene kit propio, como sí tienen BASS y Queen. Se amplía el pedido con deslizador e interruptor.
- 2026-12-29 — Revisión (Claude, a la vista de las nueve piezas): paleta, latón, óxido y remaches encajan con las salas. **Usables tal cual**: `panel` (campo interior vacío), `slider-thumb`, `lettering-es` y `lettering-en` (se leen bien y con la tilde). **Hay que procesarlos**: `button-focus` trae dos botones (vale el de abajo, el iluminado), `button-pressed` trae tres (el último, el más oscuro) y `button-normal` es menos alargado; hay que recortar uno de cada, igualar tamaño y esquinas y quitar el magenta. `toggle-off` y `toggle-on` cambian de soporte y de encuadre: o se regeneran con el mismo soporte, o se usan solo como imágenes sueltas. Aviso: son ilustraciones suaves, no píxel contado; junto al mar pixelado conviene reducirlas y limpiarlas a la paleta del juego (como hace el kit de BASS) antes de integrarlas. Sin integrar en el menú.

### LL-T02 · last-light-share · imagen para compartir (OpenGraph) de la demo · [✓]

- **Prompt**: [prompts/last-light-share.md](prompts/last-light-share.md), sección `share`
- **Estilo**: el bloque de estilo de `prompts/last-light-title-ui.md`
- **Referencias**: `raw/last-light/pier/v1.png` y `raw/last-light/lantern-room/v1.png` (paleta y trazo); la maqueta del título (cabeza del robot a tres cuartos, luz dorada a un lado y azul verdoso al otro) está en `docs/handoff/color-control-and-last-light-robot.md`, sección 3
- **Variantes**: 2 (para elegir)
- **Salida**: `raw/last-light-share/v1.png`, `v2.png`, 1200 × 630, imagen completa (sin magenta)
- **Notas**: Petición del owner (2026-12-30): «el opengraph de la demo». Hoy `app/demos/last-light/page.tsx` no tiene `openGraph` ni `twitter`; BASS sí (`app/demos/bass/page.tsx`). Claude lo pasa por el laboratorio si hace falta, escribe el título encima en código y añade los metadatos (`openGraph`, `twitter: summary_large_image`, `es_ES`/`en`). Sin texto en la imagen.

**Informe de Codex**
- 2026-12-30 — Two independent built-in image_gen calls, one per variant. Both originals visually inspected after generation and copied unchanged to `raw/last-light-share/v1.png` and `v2.png`. No retries, cropping, resizing, conversion or integration.
- Final prompt: complete Style block of `prompts/last-light-title-ui.md` + complete `share` section of `prompts/last-light-share.md`. Added clarification: the requested robot head and three-quarter view override the generic block's no-robots/frontality restrictions; head at 28 degrees, references for palette/drawing only, one complete cover. Only the listed pier and lantern-room references were loaded with view_image and supplied.
- Inspection: both show the robot head at lower left, warm brass and cold teal, stormy sea, wet rocks, rain, lighthouse beam and mist; quiet right third, no text, logo or watermark. No repeat condition occurred.
- Deviations: native outputs are 1731 x 908 rather than 1200 x 630; originals retained without resizing. Exact 60 px crop-safe placement is not certified. Painted shading is softer than the reference rooms. Pending Claude review.

**Revisión de Claude**
- 2026-12-30 — ✓ bien pintadas, pero no se usan: el robot no es el del juego (antena y ojos de buey) y no son pixel art. La tarjeta sale del título del propio juego (`scripts/last-light-share.mjs` → `share.jpg`), con sus metadatos Open Graph y Twitter.

### LL-T03 · last-light-topbar · botones de la barra superior acordes al diseño, discretos · [✓]

- **Prompt**: [prompts/last-light-share.md](prompts/last-light-share.md), sección `topbar`
- **Estilo**: el bloque de estilo de `prompts/last-light-title-ui.md`
- **Referencias**: `raw/last-light-title-ui/button-normal/v1.png` y `panel/v1.png`
- **Variantes**: 1 de cada
- **Salida**: `raw/last-light-topbar/{names,menu,sound,muted,full,window}-{rest,lit}/v1.png` (12 imágenes), sobre magenta (#ff00ff)
- **Notas**: Petición del owner (2026-12-30): que los botones de UI visibles en la parte superior estén acordes al diseño general **sin molestar demasiado**. Hoy son texto plano en `LastLight.tsx` (`?`, `☰`, `♪`/`×`, `□`/`▣`). Deben ser pequeños y apagados en reposo (unos 36 px), y solo iluminarse al apuntarlos. Claude los pasa por `/lab/pixel-character` con la paleta de las salas (como el kit del menú) y los integra con `GameButton`/CSS; en táctil siguen los de `PhoneControls`.

**Informe de Codex**
- 2026-12-30 — Twelve built-in image_gen calls, one per picture; no retries. Originals saved unchanged under `raw/last-light-topbar/{names,menu,sound,muted,full,window}-{rest,lit}/v1.png`, all 1254 x 1254. Copies verified against source hashes. No cropping, recolouring, resizing, conversion, background removal or integration.
- References: listed `button-normal/v1.png` and `panel/v1.png` loaded with view_image before generating the names-rest master, for palette/brass/drawing only. Other rest images edit that same master plate (menu, sound, full), with muted editing sound-rest and window editing full-rest. Each of the six lit images edits its own rest image; no lit state generated independently.
- Final prompt set: complete Style block from `prompts/last-light-title-ui.md` + the `topbar` specification from `prompts/last-light-share.md`, narrowed to ONE requested button/state per call. Repeated constraints: one whole centred square plate alone, flat pure magenta #ff00ff, generous equal margins, no labels/words, no duplicates, no sheet, no shadows or gradients on magenta, simple shapes readable at 36 px. Rest pictograms: question mark with dot (names), three equal horizontal bars (menu), speaker with two wave arcs (sound), same speaker crossed by a diagonal slash without waves (muted), four outer corner brackets (full), four inward corner brackets (window). Rest colour requested #8f9a94. The question mark is explicitly the requested pictogram, not an unwanted label.
- Edit invariants in every rest edit: preserve exact canvas, plate shape, size, centred position, corners, frame, rivets, rust, scratches, lighting and background; change only the pictogram. Every lit prompt: change only illumination, pictogram #d9b56a and thin illuminated brass frame; preserve icon geometry and all plate invariants, one edited button only, no before/after comparison. Window orientation explicitly clarified as top-left quadrant bottom-right corner, top-right bottom-left, bottom-left top-right, bottom-right top-left.
- Visual inspection: each output inspected after generation; all contain ONE whole centred button with magenta margins, no extra text, no cut shapes or duplicate buttons. Six matching plate designs, consistent rivets/rust/scratches and framing; lit states retain their rest geometry visually and change illumination. No retry condition occurred.
- Deviations: despite requesting flat pure #ff00ff, native backgrounds are near-magenta rather than exact pure magenta. Top-left RGB samples: names rest/lit (242,16,241)/(241,18,241); menu (241,18,240)/(242,22,241); sound (241,18,241)/(240,20,240); muted (240,17,240)/(241,18,240); full (237,19,238)/(242,23,241); window (240,20,240)/(241,22,240). Originals remain untouched; no retry for colour because the owner limited retry reasons to text, duplicates or clipped shapes. Frame/rivets are more substantial and brighter at rest than the requested discreet hairline; pictograms are cream/brass in appearance, exact requested RGB is not certified. Painted shading and anti-aliased edges remain. Shared plate and geometry were preserved through edits, but pixel-identical registration of all plate pixels is not certified. Pending Claude review.
- Only LL-T02/LL-T03 states and Codex reports in QUEUE.md and the fourteen requested raw PNG originals were written. No builds, tests, servers or commits.

**Revisión de Claude**
- 2026-12-30 — ✓ e integrado: las doce comparten placa y se leen a 20 × 20 píxeles. Se dibujan con `last-light-title-ui.mjs x topbar`, apagadas en reposo; se encienden al apuntarlas o si están activas.
