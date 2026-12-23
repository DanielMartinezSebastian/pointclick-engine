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

**El arte no está en el repo.** Fondos, sprites, fuente, cursores e iconos van a
`public/assets/demos/bass-ref/` (en `.gitignore`). Se generan con el extractor desde `sky.dsk`, `sky.dnr` y `sky.cpt`
del juego: lector de disco y descompresión RNC, paletas de `sky.cpt`, desensamblador de scripts y decodificador de
textos, portados de los fuentes de ScummVM (`engines/sky`).
