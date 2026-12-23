# Referencia: Beneath a Steel Sky (`/demos/bass-ref`)

Dos salas del juego (Seguros Anchor y Travelco) montadas sobre el motor como en el original, para validarlo con un
juego tipo SCUMM: fondos, capas de máscara, rejilla de paso, Foster, Trevor y Billy Ancla con sus animaciones, los
objetos con sus cajas de ratón, la interfaz (texto sobre la cabeza, cursor, inventario, selector de diálogo) y las
mecánicas de sus scripts.

**Origen.** *Beneath a Steel Sky* (CD 1.2) es freeware de Revolution Software, distribuido por ScummVM. Su licencia
(`readme.txt` del juego) permite redistribuirlo gratis y distribuir versiones modificadas marcándolas como tales.
Todo el contenido del juego es © Revolution Software Ltd. Esta demo es una versión modificada y solo para uso local.

**Qué hay aquí.**

- `texts.json`: los textos en español que usan estas salas, descifrados de los ficheros del juego.
- `layers.json`, `actors.json`: cajas, filas, contornos y rutas de los fotogramas (sin arte).
- `index.ts`: escenas, objetos, NPCs, conversaciones y mecánicas, escritos con el motor.

**El arte va en el repo** (desde el 2026-12-23, por decisión del dueño: el juego es freeware y su licencia permite
redistribuirlo; su `readme.txt` va con los assets). Fondos, sprites, fuente, cursores, iconos, efectos y música están
en `public/assets/demos/bass-ref/`. Se generan con el extractor desde `sky.dsk`, `sky.dnr` y `sky.cpt`
del juego: lector de disco y descompresión RNC, paletas de `sky.cpt`, desensamblador de scripts y decodificador de
textos, portados de los fuentes de ScummVM (`engines/sky`).

## Errores ya cometidos (no repetir)

- **Posición de una animación de objeto.** Una secuencia que se reproduce con `fnRunAnimMod` lleva la posición
  (x, y) de cada fotograma. Hay que usar esa, no la del compact (`xcood`, `ycood`), que solo vale antes de animarse
  o cuando la secuencia trae desplazamientos relativos (1,1 de `fnRunFrames`).
  - Caso del 2026-12-23: el billete salía en la pared, 28 px a la izquierda y 10 por encima de la impresora del
    mostrador (`ticket_seq`: 352,254; compact `ticket`: 324,244). Su zona de clic iba igual de desplazada.
  - Antes de colocar un sprite animado, compara las (x, y) de su secuencia con las del compact. Si difieren,
    coloca el sprite y su caja de ratón según la secuencia.
- **Fotogramas.** Un objeto que «aparece» puede ser una animación entera, como el billete saliendo de la
  impresora en 7 fotogramas. Quedarse con el primero dejaba una mota casi invisible.
- **Puntos de parada.** No se estiman a ojo: salen de la tabla `getTo` de la sala (`s24_floor_table` y
  `s25_floor_table`; `fnAr` + `fnTurnTo`), convertidos con (x − 128, y − 128). Ver
  `docs/authoring/09-classic-animation.md`.
