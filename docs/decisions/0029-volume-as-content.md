# ADR-0029: Los modelos 3D y la cámara son contenido

**Fecha**: 2027-01-01 | **Estado**: Aceptado | Amplía [ADR-0025](0025-floor-areas-and-volume.md)

## Context

Una escena con volumen se hacía con código: el decorado en `children` y la cámara en `camera`. El editor no podía mover una
mesa porque no sabía que existía, y trabajaba en píxeles de la cámara fija, que con otra cámara no significan nada.

## Decision

1. **`scene.models`**: cada cosa con volumen es un GLB (`src`) o una forma sencilla (`shape`), con sitio, giro, escala y condición.
   Su origen es el centro del pie, venga como venga el archivo.
2. **Lo que hace al suelo sale del modelo**: con `solid` cierra el paso y con `climb` es otra altura. `toRuntimeScene` lo convierte
   en `ground.areas`, así que las rutas, el teclado, la depuración y el recorrido sin pantalla no saben que hay modelos.
3. **`camera.view`**: posición, punto al que mira, campo de visión y cuánto sigue al jugador. La prop `camera` del visor sigue mandando.
4. **Con `models` o `camera.view`, las luces de la escena iluminan las mallas**, con el mismo alcance que en lo pintado.
5. **La vista 3D del editor es otro lienzo sobre la misma escena de three**: el juego no se entera, se ve también un decorado hecho
   con código, y va a la resolución de la pantalla aunque el juego sea de píxeles.
6. **Las medidas del GLB (`size`) se escriben al traerlo**: las comprobaciones y los tests saben lo que ocupa sin abrirlo.

## Consequences

- `children`, `camera` y `modelCharacter` siguen igual. Un decorado hecho con código se ve en el editor, pero no se mueve.
- Un modelo que se mueve no arrastra la cosa que se toca: son dos entradas.
- La colisión es un contorno en planta. No sirve para pasar por debajo de algo: para eso, una zona con `bridge`.
- El visor solo abre GLB con o sin Meshopt. El editor convierte lo demás (Draco, KTX2, FBX, OBJ…) al traerlo.

## Alternatives considered

- **Mover la cámara del juego para editar**: la luz, el fondo y las capas dependen de ella; todo se rompería al girar.
- **Colisión con la malla**: cara, y para andar por un suelo basta el contorno.
