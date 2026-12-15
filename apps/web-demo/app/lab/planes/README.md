# Laboratorio de planos con huecos

Arranca `npm run dev` desde la raíz y abre <http://localhost:3000/lab/planes>.

La ruta usa `GameViewportView` sobre una copia de la habitación de la aventura con la puerta abierta en
planos (`scene.planes`, [ADR-0015](../../../../../docs/decisions/0015-ambient-lights-and-scene-planes.md)):

- `hall` (depth −0.6): un pasillo provisional, de colores planos, que se ve por el hueco de la puerta.
  Su máscara es el hueco y queda fija al muro; el contenido se desplaza con la cámara.
- `wall` (depth 0, `baseZ` en la línea del muro): el propio fondo con una muesca en la puerta. Tapa a
  David cuando sus pies quedan detrás del umbral.
- `frame` (depth 0.1, `baseZ`): el marco, un poco por delante del muro.
- `hall-sign`: un hotspot del plano `hall` sobre el cartel magenta. Sigue a su imagen con el parallax.
- Capa viva (20.08, casilla «Capa viva»): el pasillo es un plano vivo con un río por el suelo. La imagen
  fluye por él, lo recorren glifos hexadecimales y emite tres luces cálidas que iluminan la pared y
  aclaran a David cuando se acerca a la puerta. Activa una luz ambiente para que esa luz se vea. Es la
  lógica del prototipo de `/lab/magma`, ya en el motor.

La cámara sigue a David (`camera.follow`: 1.6 en horizontal, 0.8 en vertical) y la vista se acerca lo
justo para no enseñar los bordes del fondo. El suelo sigue un poco por detrás del muro solo por el hueco.

Controles: botones para llevar a David delante o detrás del marco, y a la izquierda o a la derecha
(dos posiciones de cámara), y casillas para quitar el seguimiento y los planos.

Arte provisional: el pasillo y el marco son SVG de colores planos (el arte llega en la 20.07). La marca
cian del dintel y el cartel magenta existen para que el smoke siga cada plano por color.

Con el servidor arrancado, `node e2e/smoke-planes.mjs` comprueba sobre píxeles reales que el marco y el
muro tapan a David detrás del umbral y no delante, el parallax de cada plano respecto al fondo, y que el
hotspot del cartel recibe el clic donde se ve en dos posiciones de cámara. Con la capa viva comprueba que
el pasillo cambia entre dos instantes y no cambia con movimiento reducido, y que el tinte de David sube
al acercarse a la puerta. Capturas en
`.playwright-mcp/planes/` (ignoradas por git).
