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

_(vacío: se rellena en el piloto con el archivo elegido y el motivo)_

## Qué ha funcionado y qué no

_(vacío: una línea por cambio de prompt probado)_
