# Primera entrega: volumen por píxel en sprites

Fecha: 2026-12-20. Estado: implementada y validada; optativa por clip.

## Resultado

- `CharacterClip` y animación resuelta admiten `normalFrames` y `normalStrength`.
  Se validan cantidades, URLs, fuerza y dimensiones; datos sin conversión sRGB.
- Nuevo shader de luz difusa por píxel en coordenadas de mundo, con normales en
  la base del sprite. Soporta point, spot y área aproximada, hasta ocho luces.
- El runtime proporciona las luces activas de cada frame, incluyendo selección
  de calidad, perfiles y linterna. Se conserva la transmisión de sombras corporal
  aproximada y la atenuación de las fuentes propias. No se aplica dos veces el tinte.
- Los mapas siguen la secuencia de caminar, habla variada y poses quietas de NPCs
  y del jugador con un objeto. La escala negativa refleja la normal una sola vez.
- Los parches de desenfoque y volumen se encadenan, con claves de programa distintas
  y pruebas en ambos órdenes. El desenfoque sigue leyendo el color, no una imagen
  final iluminada en una pasada posterior.
- Los clips sin mapa conservan el tinte anterior. Las texturas clonadas se liberan
  al desmontar; las precargas del personaje se conservan al cambiar de dirección.

## Prueba visible

`http://127.0.0.1:3000/lab/volume` con el servidor local arrancado. Plano y relieve
en paralelo, con posiciones de luz equivalentes para cada figura. Permite cambiar
dirección, altura, profundidad, color, ambiente, fuerza, tipo de luz y reflejo.

La esfera comprueba geometría sin iluminación pintada. David utiliza un normal
provisional generado a partir de volúmenes analíticos amplios. Su color no se ha
retocado. Estos mapas no se activan todavía en el personaje de la aventura.

Autoría/API y límites: [README del laboratorio](../../../../apps/web-demo/app/lab/volume/README.md).
Reproducir datos: `node apps/web-demo/assets-src/generated/sprite-volume.mjs`.
Capturas: `.playwright-mcp/volume/` (ignoradas por git).

## Validación

- `npm.cmd run build:packages`: el primer intento detectó un parámetro sin tipo;
  corregido. Builds posteriores de `engine-renderer-r3f`: exit 0. Core compiló sin cambios.
- `npm.cmd run test -w packages/engine-renderer-r3f`: 31 archivos, 279 tests, exit 0.
- Tras los últimos ajustes de reutilización de materiales, subset de volumen,
  personaje, NPCs e iluminación: 53 tests, exit 0.
- `npm.cmd run typecheck`: exit 0 tras los cambios finales.
- `npm.cmd run lint -w apps/web-demo`: exit 0 tras corregir dos reglas de hooks del laboratorio.
- `node e2e/smoke-volume.mjs`: exit 0. Corrigió durante desarrollo un selector
  ambiguo y el tamaño mínimo intrínseco del canvas al pasar de escritorio a móvil.
  Valida píxeles, espejo, point/spot/area, apagado, delante/detrás, móvil,
  ausencia de errores de shader/HTTP y de escrituras de partidas.
- `node e2e/smoke-lighting.mjs http://127.0.0.1:3000`: exit 0. Iluminación,
  perfiles, área, cuatro direcciones, enfoque, calidad, cinco fondos y movimiento móvil.

Medición de brillo medio de muestras de la esfera (RGB de captura 0–255):

| Fuente | Muestra izquierda | Muestra derecha |
|---|---:|---:|
| Izquierda | 163,28 | 79,50 |
| Derecha | 80,97 | 163,39 |
| Derecha, sprite reflejado | 80,97 | 163,39 |
| Apagada, con ambiente | 70 | 70 |
| Apagada, sin ambiente | 0 | 0 |

## Pendiente

Normales artísticas por pose/animación, aplicación a planos y fondos con receptores
coherentes, emisión de glitches y fuentes animadas. No incluye autosombras nuevas,
reflejos especulares, profundidad geométrica ni medición de GPU en un móvil real.

Se han conservado los cambios preexistentes del árbol, incluida la plaza v6 y el
trabajo de linterna/polvo. Sin commit ni push.
