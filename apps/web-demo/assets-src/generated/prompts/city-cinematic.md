# Cinemática urbana (fase 23) — prompts

Demo 2.5D de `/demos/city-cinematic`: láminas renderizadas del blockout con la cámara del motor (ortográfica, mirando
casi de frente, **14° hacia abajo**) y luz dinámica del motor encima. Por eso el arte va **sin luz pintada**: ni
sombras proyectadas, ni focos, ni brillos de faros; la noche y las luces las pone el motor. Las ventanas encendidas
sí pueden ir pintadas (se recortan como máscara emisiva).

## Bloque de ciudad (texturas y láminas; sustituye al bloque de estilo)

> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game. Crisp, regular pixels;
> banded (cel) shading only for form; no photographic gradients, no blur, no painterly strokes. NEUTRAL FLAT LIGHTING:
> no cast shadows, no light pools, no glow, no lens flares, no time of day — this is a colour (albedo) source that a
> game engine will light at night. A European city block with personality: worn but cared-for, small details that
> tell stories. No people, no cars, no text unless requested, no watermark.

## Bloque de sprite de ciudad (objetos aislados)

> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, crisp regular pixels,
> dark soft outline, banded (cel) shading. ISOLATED ASSET ONLY on a fully transparent background: no ground, no
> shadow, no environment, no frame, no text except what is requested. Camera: orthographic, almost frontal, looking
> 14 degrees down (we see a thin sliver of the top surfaces). Neutral flat lighting: no glow, no light beams.

## car-16 (sprite, 16 direcciones)

Bloque de sprite de ciudad. Referencia: `apps/web-demo/assets-src/demos/city-cinematic/references/car-turnaround-v2.png`
(mismo coche: utilitario de tres puertas azul petróleo, faros rectangulares crema, pilotos rojos).

> A 4×4 sprite sheet of the SAME small three-door hatchback as the reference, in 16 evenly spaced directions, turning
> clockwise as seen from above, 22.5 degrees apart: row 1 = facing away from the camera, then away-right steps,
> row 2 = facing right (profile, front to the right) …, row 3 = facing the camera, row 4 = facing left … back to
> nearly away. Every view drawn at exactly the same scale, the car centred in its cell with its wheels resting on the
> same baseline. Camera looks 14 degrees down (much flatter than the reference: we barely see the roof). Headlights
> and tail lights OFF (plain lens colours). Transparent background.

## car-16-lights (edición de la variante aprobada de car-16)

> Edit the attached sprite sheet. Keep the exact same 16 cars, positions and sizes. Paint EVERYTHING black (#000000)
> except: the headlamp lenses in pure white and the tail lights in pure red (#ff2a1a). Same canvas size.

## city-facades (texturas que se repiten)

Bloque de ciudad. Una imagen por textura, cuadrada, que se repita sin costura en horizontal y en vertical (los bordes
deben casar), vista de frente, sin perspectiva:

1. `facade-plaster`: fachada de estuco ocre desconchado, con moldura de cornisa y balcones de forja pequeños.
2. `facade-deco`: planta baja de tienda art déco, azulejo verde botella, escaparate con marco de latón (sin letras).
3. `facade-painted-brick`: ladrillo pintado de blanco sucio con restos de un anuncio antiguo descolorido (sin texto legible).
4. `facade-warehouse`: chapa ondulada azul grisácea con remaches y óxido en las juntas.
5. `facade-arcade-stone`: piedra caliza en sillares grandes para pórticos y columnas, con aristas gastadas.
6. `pavement-cobble`: adoquín de granito en abanico, con alguna pieza suelta.

## city-props (sprites)

Bloque de sprite de ciudad. Un objeto por imagen:

1. `kiosk`: quiosco de prensa de chapa verde con toldo a rayas, persiana medio bajada, revistas sin texto legible.
2. `bus-shelter`: marquesina de autobús de cristal y acero, con banco.
3. `street-tree`: plátano de sombra joven con alcorque de hierro.
4. `bench-bin`: banco de listones de madera y papelera de hierro a su lado.
5. `traffic-light`: semáforo de poste en ámbar apagado (lentes sin brillo).
6. `neon-sign`: rótulo vertical de neón apagado que dice exactamente `HOTEL` (tubos sin encender, soporte metálico).

## city-sky (lámina lejana)

Bloque de ciudad, pero noche: es la única pieza con luz pintada (va lejos, con niebla).

> A 16:9 night sky over a distant city skyline: deep indigo gradient, a few thin clouds catching city glow, faint
> stars; at the bottom third, silhouettes of far rooftops, chimneys, a water tower and a church spire with sparse lit
> windows. Everything below the skyline is fully transparent. No moon, no people, no text.
