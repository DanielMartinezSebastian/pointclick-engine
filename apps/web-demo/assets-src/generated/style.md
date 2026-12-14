# Biblia de estilo — "No es un bug, es una feature"

Bloque fijo que encabeza cada prompt de imagen. Plan completo: `docs/phases/phase-18-story-demo/art-plan.md`.

## Bloque de estilo (copiar tal cual en cada prompt)

> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Match the attached reference character sprite exactly in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no photographic gradients, no painterly brush strokes, no blur, no anti-aliased smudges. Warm, cozy lighting with readable silhouettes.
>
> Camera (backgrounds only): frontal view, slightly high angle, like a classic adventure game room. Back wall occupies the upper third; walkable floor goes from about 55% of the image height down to the bottom edge and is clear of obstacles in the center. 16:9 landscape.
>
> World: the inside of an unfinished game-engine demo. Include 2–3 subtle "broken demo" details, never more: a magenta-and-black checkerboard "missing texture", a grey box labeled PLACEHOLDER, a corner rendered as wireframe, a translucent cyan collision box, a sticky TODO note. Interactive objects must read before the jokes.
>
> No characters or people in backgrounds. No watermark, no signature, no UI. Text only where explicitly requested: short, uppercase, spelled exactly as given.

## Bloque de sprite (personajes e ítems aislados; sustituye al bloque de estilo)

> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, matching the attached reference character sprite in outline and banded (cel) shading. Crisp, regular pixels; no blur, no anti-aliased smudges. ISOLATED ASSET ONLY: a single subject on a fully transparent background. No room, no floor, no environment, no ground shadow, no frame, no UI, no text except what is explicitly requested. The design must be ORIGINAL and must not resemble any character from an existing video game.

Los prompts de personajes e ítems usan este bloque, nunca el de fondos, y solo `david_idle.png` como referencia: un fondo como referencia hace que el modelo lo reproduzca.

## Acento de color por escena

| Escena | Acento |
|---|---|
| bg-room | verde azulado y madera cálida |
| bg-town | ámbar, luz de tarde |
| bg-backlog | violeta, polvo y penumbra |
| bg-engine | cian, brillo de pantallas |
| bg-heap | naranja incandescente |

## Referencias por llamada

- Siempre: `apps/web-demo/public/assets/sprites/david/david_idle.png` (referencia de estilo y de escala; David no aparece en la imagen).
- Cuando estén aprobados: `bg-room` y luego `bg-town` (en `raw/<id>/` con el nombre que se anote abajo).

## Aprobados

| Asset | Archivo | Motivo |
|---|---|---|
| bg-room | `raw/bg-room/v2.png` (1672×941) | Puerta-textura legible, punto y coma visible, solo los detalles pedidos. Su cámara (suelo desde ~60 %) es la de referencia |
| bg-town | `raw/bg-town/v3.png` | Casas idénticas, mina 403 con teclado, portón WIP; solo los detalles pedidos. Cámara más abierta (suelo desde ~43 %), aceptable en exteriores |

## Qué ha funcionado y qué no

- El bloque de estilo, tal cual, da pixel art limpio y coherente con David a la primera.
- "Back wall in the upper third" no se cumple: el modelo deja el suelo al ~60 %. Aceptado. En los fondos siguientes se pide "same camera as the attached room" en vez de porcentajes.
- Pedir "2 details" da a veces 3 (aparece un magenta extra). Si molesta, nombrar los detalles exactos y añadir "no other broken-demo details".
- Regularizar el píxel en el postproceso (`--pixel 3`) emborrona; no se usa.
- imagegen entrega 1672×941; el postproceso lo lleva a 1920×1080.
- Los detalles de demo rota tienden a repetirse en la misma posición (wireframe verde arriba a la derecha). En cada fondo nuevo: nombrar los detalles exactos, decir dónde van y prohibir el wireframe si ya salió en la escena anterior.
- Si el prompt pide un rótulo (PLACEHOLDER) no hay que prohibir "other signage" sin incluirlo en la lista: el modelo obedece a lo concreto y el informe lo marca como contradicción.
