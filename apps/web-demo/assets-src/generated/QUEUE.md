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
- [ ] `bg-town` aprobado
- [ ] hoja de ítems aprobada
- [ ] NPC importado aprobado
- [ ] hoja de contacto del piloto aprobada por el owner → desbloquea las tareas 07 y 08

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

### Q-002 · bg-town · [ ]

- **Prompt**: [prompts/bg-town.md](prompts/bg-town.md)
- **Variantes**: 3
- **Referencias**: `david_idle.png` + `apps/web-demo/assets-src/generated/raw/bg-room/v2.png` (bg-room aprobado: misma cámara, misma línea de suelo al ~60 %, misma escala de mobiliario)
- **Salida**: `raw/bg-town/vN.png`
- **Notas**: misma cámara que la habitación.

**Informe de Codex**
- Archivos:
- Prompt final:
- Desviaciones:

**Revisión de Claude**
- 

### Q-003 · items-sheet · [ ]

- **Prompt**: [prompts/items-sheet.md](prompts/items-sheet.md)
- **Variantes**: 2
- **Referencias**: `david_idle.png` + `apps/web-demo/assets-src/generated/raw/bg-room/v2.png` (bg-room aprobado)
- **Salida**: `raw/items-sheet/vN.png` (fondo transparente)
- **Notas**: rejilla estricta 5×2; los textos deben salir bien escritos.

**Informe de Codex**
- Archivos:
- Prompt final:
- Desviaciones:

**Revisión de Claude**
- 

### Q-004 · npc-imported · [ ]

- **Prompt**: [prompts/npc-imported.md](prompts/npc-imported.md)
- **Variantes**: 3
- **Referencias**: `david_idle.png` + `apps/web-demo/assets-src/generated/raw/bg-room/v2.png` (bg-room aprobado)
- **Salida**: `raw/npc-imported/vN.png` (fondo transparente)
- **Notas**: más tosco que David a propósito, pero con su misma altura y encuadre.

**Informe de Codex**
- Archivos:
- Prompt final:
- Desviaciones:

**Revisión de Claude**
- 
