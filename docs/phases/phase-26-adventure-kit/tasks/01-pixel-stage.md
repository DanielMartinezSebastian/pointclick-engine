# 01 — `usePixelStage`: la ventana de una sala de pixel art

**Hecha** (28-12-2026). Quedó como hook y no como componente: BASS cuelga de la ventana su marco y su barra, y Queen no, así que cada juego
pone su estructura y el hook pone el comportamiento. `npm run smoke:pixel-stage` comprueba los dos juegos.

De paso: BASS gana el zoom con la rueda al llenar la ventana, y su lienzo mide 1600 píxeles exactos también con densidad 3 (medía 1599).

## Contexto

`createPixelCamera` (renderer) calcula qué trozo se ve, pero cada juego lo lleva al DOM por su cuenta. BASS deja el lienzo a tamaño fijo y
lo amplía con `transform`; Queen le cambiaba el tamaño en cada paso del zoom, y salían fotogramas en negro y descuadrados (`05018c12`).

## Prerrequisitos

Ninguno.

## Acción

1. En `packages/engine-renderer-r3f/src/viewport/`, un componente que envuelva a `GameViewportView` y se encargue de:
   - el tamaño fijo de la sala y su ampliación de una pieza (`view.scale`, con el desplazamiento a píxel de pantalla entero);
   - la rueda, el pellizco y el arrastre, con `useTouchMouseButtons`;
   - a quién sigue (`target` y `urgent`, por función) y cuándo salta;
   - dar a sus hijos la vista (`usePixelView`): columnas visibles, tamaño del píxel y ampliación de la letra.
2. Propiedades mínimas: `grid`, `scale`, `follow`, `zoom` (mínimo, máximo y de partida) y `fit` (`"cover"` o `"contain"`).
3. Pasar **Queen** a usarlo y borrar su bucle de cámara. Después, **BASS**.
4. Lo propio de cada juego queda fuera: el encuadre de las escenas de Queen y el marco de BASS entran como propiedades.

## Archivos

`packages/engine-renderer-r3f/src/viewport/**`, `apps/web-demo/app/demos/queen/GameScreen.tsx`,
`apps/web-demo/app/demos/bass-ref/BassRef.tsx` y el CHANGELOG del renderer.

## Criterios de éxito

- Prueba en navegador con dos dedos, en vertical y en horizontal y en los dos juegos: 0 fotogramas oscuros, 0 descuadres y ningún cambio de
  tamaño del lienzo durante el gesto.
- El punto entre los dedos no se mueve más de un píxel del juego. Con la rueda, tampoco el que hay bajo el puntero.
- Las dos demos se ven igual que antes en vista entera, llena, móvil y dentro de un monitor.
- `GameScreen.tsx` (351 líneas) y `BassRef.tsx` (424) quedan más cortos.

## Al terminar

Marcar en `tracking.md` y añadir la prueba del pellizco a `e2e/`.
