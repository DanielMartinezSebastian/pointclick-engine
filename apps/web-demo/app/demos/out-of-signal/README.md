# Fuera de señal

Aventura corta en español: tres salas, tres puzles, dos objetos y un final. La historia y el aspecto salen de `docs/design/fuera-de-senal`.

| Dónde | Qué |
| --- | --- |
| `demo-content/out-of-signal/content.ts` | Todo el juego: salas, luces, lo que se toca y lo que pasa. Se puede jugar sin pantalla (`content.test.ts`) |
| `demo-content/out-of-signal/texts.ts` | Cada palabra |
| `app/components/signal` | Cómo se pinta (cuatro tonos, estela) y la cámara. Lo comparte con `/lab/signal`, donde se ajusta |
| `ArchiveSet`, `ControlSet`, `VestibuleSet` | Lo que se ve de cada sala y cambia con la historia |
| `Game.tsx`, `OutOfSignal.tsx` | Partida, subtítulos, guardado; portada, opciones y final |

## La cámara

- **El jugador** arrastra para mirar y se acerca con la rueda o dos dedos. Se queda como lo deja.
- **El guion** pide planos con `act.lookAt("viewer", { zoom: 2, ms: 900 })`: a una cosa o a Vera. Al acabar vuelve sola.
- **Al hablar** se acerca despacio. Se apaga en las opciones.
- **Los paneles** de los puzles (`CLOSE_UPS`) se ven enteros, también en vertical, hasta que ella se aleja.

## Dos cambios sobre el guion

- Los selectores empiezan en ojo / silla / silla. Como estaban, un toque a cada uno daba la solución.
- La placa del control da una pista, «El retorno repite lo último que oye», y no los pasos.

## Falta

Sonido, inglés, y la ropa definitiva de Vera (el mono es provisional).

Prueba: `npm run smoke:out-of-signal`. Con `?editor` se abre en el editor, sin los cuatro tonos.
