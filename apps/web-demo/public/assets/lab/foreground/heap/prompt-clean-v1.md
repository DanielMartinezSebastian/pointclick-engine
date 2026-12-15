# Heap — prompt del suelo limpio v1

Fecha: 2026-12-15. Skill imagegen, modo integrado, una edición opaca. Referencia/objetivo único: `public/assets/adventure/background/bg-heap.jpg`, inspeccionado previamente. El original y sus rocas se conservan; el resultado solo se usa bajo las máscaras y su margen.

```text
Use case: precise-object-edit.
Edit target: the attached original game background bg-heap.jpg, 1920×1080.
Create a registered CLEAN FLOOR PLATE for foreground rock separation. Keep the SAME 16:9 canvas, viewpoint, framing and exact position of everything.

Only edit the two extreme bottom-corner foreground rock clusters:
1) LOWER LEFT: roughly x0–420, y790–1080. Remove the entire connected foreground rock pile, INCLUDING its magenta/black missing-texture checkerboard face. Reconstruct the dark purple cracked basalt floor hidden underneath, with thin warm orange seams that continue the neighboring floor naturally.
2) LOWER RIGHT: roughly x1480–1920, y765–1080. Remove ONLY the connected foreground rocks touching the bottom/right frame, reconstructing the same cracked basalt floor underneath.

Preserve all other elements: the ladder on the far left and its base above the foreground rocks; cavern side walls; all distant lava and hexadecimal text; stone towers and their address plates; hanging chair, lamp and shoe; the malloc() pipe, falling lava and glowing spill circle; ceiling stalactites; all medium-distance perimeter rocks, especially those above y750. No changes to lighting, color palette or pixel scale. Keep the central walkable floor intact.
No new rock clusters, objects, characters, marks, text or outlines. This is a background clean plate, NOT a cutout and NOT a redesign. Sharp existing pixel-art style, no blur. Opaque background, full original 1920×1080 canvas.
```

La salida nativa fue 1672×941, aunque se pidió 1920×1080 como el fondo. Se conserva sin redimensionar; los planos comparten el encuadre completo con UV normalizadas. El fondo original de 1920×1080 sigue siendo la referencia de los contornos.
