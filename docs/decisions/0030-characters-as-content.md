# ADR-0030: Los personajes 3D son contenido

**Fecha**: 2027-01-01 | **Estado**: Aceptado | Amplía [ADR-0029](0029-volume-as-content.md)

## Context

Un personaje con volumen se hacía con código (`modelCharacter` y un componente). Desde el editor no se podía traer ninguno: no había dónde
escribirlo.

## Decision

1. **`GameRuntimeConfig.characters`**: cada uno es un GLB con sus clips (`idle`, `walk`, `talk`), los gestos que piden los guiones
   (`actions`), cuánto mide al lado de los demás y cuánto hay que girarlo para que mire al frente. Pasa por `withWork` y `validateContent`.
2. **Van delante de los del visor** (`characters`) que se llamen igual. `lead` dice a quién se maneja si el juego no tiene `players`.
3. **Los gestos llevan sus segundos**: un guion espera lo mismo con pantalla que sin ella, sin abrir el archivo.
4. **El paso y la cara se leen de los pies** al traerlo (`stage/gait.ts`): el pie que está en el suelo va hacia atrás, así que dice hacia dónde
   se anda y cuánto. Con eso el visor ajusta el paso a la velocidad real y los pies no resbalan.
5. **Un solo archivo**: si cada movimiento viene en el suyo (Mixamo), el editor los junta en un GLB. Han de tener los mismos huesos.
6. **En una sala pintada se ordenan por su línea de suelo**, como los demás, y su sombra cae solo por donde se anda.
7. **Los guarda un almacén del núcleo** (`useCharacterStore`): cambiar uno en el editor se ve al momento, sin empezar la partida.

## Consequences

- `modelCharacter` y `characters` del visor siguen igual.
- Un clip que avanza se queda en el sitio: quien mueve al personaje es el motor.
- En un juego con `players` se maneja a quien diga el juego. Un personaje con el mismo nombre que uno de ellos ocupa su lugar.
- Lo que se lleva en la mano (`heldItem`) y los halos siguen siendo de los sprites.

## Alternatives considered

- **Un personaje por sala, como los modelos**: habría que repetirlo en cada una, y quien se maneja no es de ninguna.
- **Adaptar movimientos entre esqueletos distintos**: sale mal a menudo y sin avisar. Mejor decir que no encajan.
