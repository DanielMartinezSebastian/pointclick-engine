# npc-glitch — David en bucle (idle y habla)

**Salida**: `raw/npc-glitch/vN.png`, una imagen por frame: v1 = idle, v2…v5 = habla · **fondo transparente**
**Tipo**: **edición**. Cada frame edita un frame de David (cárgalo con `view_image`):
- v1 ← `public/assets/sprites/david/david_idle.png`
- v2 ← `public/assets/sprites/david/david_speaking_0001.png`
- v3 ← `public/assets/sprites/david/david_speaking_0003.png`
- v4 ← `public/assets/sprites/david/david_speaking_0005.png`
- v5 ← `public/assets/sprites/david/david_speaking_0007.png`
**Bloque**: bloque de sprite de `style.md`

## Prompt (el mismo para los cinco frames)

[Bloque de sprite de `style.md`]

Edit the attached character sprite into his glitched copy, stuck in an infinite loop. Keep the same canvas size, same pose, same outline and same position of the feet: he must still be clearly recognizable as the same character.

Apply this glitch, identically on every frame:
- RGB split: a thin cyan ghost offset 3 pixels to the left and a thin magenta ghost offset 3 pixels to the right, both semi-transparent.
- Three horizontal bands of the body (at the cap, the chest and the knees) shifted sideways by a few pixels, like a corrupted video frame.
- Colors slightly desaturated and shifted towards teal.
- A faint, semi-transparent duplicate of the whole character offset upwards by 6 pixels (the previous loop iteration).

Transparent background. Do not change the face expression or the mouth: the mouth must stay exactly as in the source frame.
