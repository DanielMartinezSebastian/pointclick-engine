# Placeholders — prompts de fondos limpios

2026-12-15. Imagegen integrado; una edición opaca por placa, con una única imagen objetivo/referencia inspeccionada previamente. Los SVG de las cajas son geometría vectorial propia, no imágenes generadas. Ningún fondo original se sobrescribe.

## Pueblo

```text
Use case: precise-object-edit. Edit target: attached original bg-town.jpg game background.
Remove ONLY the grey floating cube labelled PLACEHOLDER in the plaza (roughly x495–705, y480–660 in the 1920×1080 frame) AND its dark cast shadow beneath it (roughly x490–710, y670–725). Reconstruct the cobblestone plaza hidden behind both. Continue the existing stone pattern and warm sunset colors naturally. This is a registered clean background plate for replacing that painted cube with a separate transparent game asset.
Keep the same full 16:9 canvas, viewpoint and positions of ALL other elements: houses, doors, 403 FORBIDDEN mine entrance, trees, magenta checkerboard treetop, WIP gate, SPAWN marking, footprint circle, grass, fences, lamps and sky. Do not remove any other objects or paint new ones. Do not move or redesign the scene. No characters. Crisp original pixel art. Opaque full-frame result.
```

## Mina: caja gris

```text
Use case: precise-object-edit. Edit target: the attached original mine-tunnel/v2.png, 1672×941.
Remove ONLY the grey cube labelled PLACEHOLDER just left of the rails (approximately x410–595, y440–595), and reconstruct the reddish rocky floor and any small stones hidden behind it. Remove the cube's outline and contact shadow, leaving no letters or fragments. This clean plate will sit UNDER a new separate transparent collider asset.
Keep the same full 16:9 canvas, viewpoint, framing, light and pixel-art scale. Preserve every other element: ALL timber beams and their feet, hanging lantern, rails, deep purple tunnel, left TODO boxes and pickaxe, left and right foreground rocks, cyan collision box, checkerboard patch, wireframe opening and rock walls. Do not remove the two bottom foreground rock groups; do not remove or alter the cyan box on the right. No new objects, text or characters. Sharp original pixel art, no blur, no redesign, opaque background.
```

## Mina: caja cian

```text
Use case: precise-object-edit. Edit target: attached original mine-tunnel/v2.png, 1672×941.
Remove ONLY the translucent cyan wireframe/collision box at the lower right, approximately x1200–1475, y480–690. Remove all cyan outlines and cyan glass tint belonging to that box; reconstruct the natural reddish floor, loose grey rocks and any wall details seen behind it. This is a registered clean plate to replace the painted box with a separate transparent game asset.
Preserve all other pixels/elements and their layout: the grey PLACEHOLDER cube on the left, TODO crates, pickaxe, all wooden beams, lantern, rails, deep tunnel, checkerboard patch, wireframe opening on the far right wall and both lower-corner foreground rock clusters. Do NOT remove the other cyan wireframe lines in the far-right wall opening. No new objects, characters, text or lighting. Same full-frame 16:9 canvas, 1672×941, original pixel-art style, opaque output.
```
