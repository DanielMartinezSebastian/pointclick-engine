# 0025-floor-areas-and-volume

**Status**: accepted
**Date**: 2026-12-28

## Context

Dos carencias distintas con la misma raíz: el suelo era un rectángulo a una sola altura. Queen necesitaba zonas que se
abren, se cierran y lanzan cosas al pisarlas (22 salas con tabla propia), y ninguna escena podía tener una escalera, una
cámara que no fuera la fija ni un personaje que no fuera un sprite.

## Decision

1. **`ground.areas`**: zonas con contorno, `when` y tres propiedades independientes: `blocked`, `height` (fija o en cuesta)
   y `onEnter`. Una sola pieza en lugar de tres.
2. **El camino sigue siendo en planta**: se busca en (x, z) y después se sube al relieve (`planWalk`). Vale para el jugador,
   los guiones y los personajes. Entre dos puntos con más de un escalón de desnivel (0,6) no se pasa.
   **Un puente (`bridge`) es otro piso**: se busca camino en cada uno, y de uno a otro por donde sus bordes quedan a la misma altura.
   En qué piso está alguien no se guarda: es el más cercano a sus pies.
3. **Entrar dispara; aparecer, no.** `onEnter` corta lo que se estuviera haciendo y no salta mientras un guion bloquea la
   entrada: una cinemática no se tropieza con las trampas de la sala.
4. **Escena con volumen = piezas que se cambian, no un modo aparte**: `camera` (la del juego), `children` (el decorado),
   `modelCharacter` (personajes de mallas), `shadows`, `ground.walkSpeed` y, si hace falta, `physics={rapierPhysics}`. Se
   mezclan: un sprite anda por un decorado en 3D y al revés.

## Consequences

- Todo lo demás (guiones, verbos, diálogos, guardado, recorrido sin pantalla) funciona igual en una escena con volumen.
- Con cámara propia no hay capas, parallax ni luz sobre el fondo: son del fondo pintado.
- Las direcciones del teclado son las del mundo: la cámara debería mirar, más o menos, hacia -z.
- `act.walkTo` en el recorrido sin pantalla salta al destino: solo dispara las zonas donde acaba, no las que cruza.

## Alternatives considered

- **Malla de navegación**: resuelve pisos y cuestas de golpe, pero obliga a generar y mantener la malla. Con zonas y puentes basta.
- **Un renderer 3D aparte**: duplicaría visor, controles y guardado.
