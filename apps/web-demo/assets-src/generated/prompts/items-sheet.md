# items-sheet — Hoja de los 10 ítems

**Salida**: `raw/items-sheet/vN.png` · 2:1 o cuadrada · **fondo transparente**
**Referencias**: solo `david_idle.png` (estilo). Sin fondos: ver "Bloque de sprite" en `style.md`
**Postproceso**: recorte por rejilla 5×2 y reducción a 64×64 sin suavizado; nombres en este orden.

## Prompt

[Bloque de sprite de `style.md`; la hoja lleva 10 sujetos en rejilla en lugar de uno]

An inventory icon sheet: 10 game items on a transparent background, arranged in a strict 5-column × 2-row grid, each item centered in its cell with generous padding, same top-left light, same dark outline, same pixel size. Each item must stay readable when downscaled to 64×64 pixels: bold shapes, few details.

Row 1, left to right:
1. duck-beak — only the orange beak of a rubber duck, with a visible mold seam.
2. semicolon — a polished stone semicolon ";" the size of a hand.
3. sticky-note — a crumpled yellow sticky note with "0xC0FFEE" handwritten.
4. empty-mug — a white mug with a dried coffee ring inside.
5. coffee-beans — a small burlap sack of coffee beans with a label "JAVA".

Row 2, left to right:
6. coffee — the same white mug, full of dark cold coffee, no steam.
7. null-pointer — a grey, dull mouse-cursor arrow with "NULL" engraved.
8. valid-pointer — the same mouse-cursor arrow, bright white and glowing.
9. break — a keyboard key labeled "BREAK" fixed on a short handle, half key, half pickaxe.
10. bucket — a dented metal bucket with a label "GC".

Avoid: shadows on the ground, background, text other than the labels given.
