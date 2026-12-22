# Volumen por píxel

Abrir `/lab/volume` con la demo arrancada. Izquierda: normal frontal plana; derecha:
mapa con relieve. Las dos figuras usan el mismo color, escala, ambiente y fuente
(con posición relativa idéntica). Point, spot y area usan posiciones en mundo.

Controles: luz a izquierda/frente/derecha, altura, distancia frontal (negativa para
ponerla detrás), ambiente, fuerza del relieve, color, apagado y reflejo del sprite.
La esfera permite comprobar orientaciones sin las sombras ya pintadas en David.
No lee ni escribe partidas.

## Contraluz y oclusión de la fuente

El ajuste inicial reproduce la captura del owner: lateral 0, altura 0,95,
distancia frontal 1,55, ambiente 0,05 y relieve 1,40. `Restablecer` vuelve a él.

- `Detrás` coloca la fuente a profundidad -1,55, centrada detrás de David.
- `Asomar por un lado` la desplaza 0,8 unidades hacia la derecha.
- `Ribete de contraluz` añade al sprite derecho luz coloreada sobre los bordes de
  su alfa, atendiendo al lado del que llega la fuente. Tiene intensidad independiente.
- `Halo detrás del personaje` dibuja el resplandor y núcleo de la fuente, ocultándolos
  con el alfa del frame actual. Los espacios transparentes dejan pasar el brillo.
  Tiene su propio control de intensidad; una fuente frontal no activa este halo.

Son dos aproximaciones estilizadas distintas: retrodispersión en el contorno y
resplandor visible de la fuente. No se simulan difracción, dispersión volumétrica
del aire ni autosombra 3D del personaje.

El renderer expone `SpriteLightHalo` para reutilizar la fuente con un `SceneLight`
en mundo y el `meshRef` de su oclusor. Funciona con cámara ortográfica/perspectiva,
transformación de la malla, reflejo y cambio de frame. Esta primera versión del
halo recorta un sprite; no reúne automáticamente todos los muros y actores de la
aventura. El caller debe filtrar las luces y montar/desmontar sus fuentes visibles.

## Conectar un personaje

Cada `CharacterClip` admite:

```ts
{
  frames: ["/hero/walk-1.png", "/hero/walk-2.png"],
  normalFrames: ["/hero/walk-1-normal.png", "/hero/walk-2-normal.png"],
  normalStrength: 1,
  rimLight: { strength: 1, width: 1.75 },
  fps: 12,
}
```

Mismo número de mapas, lienzo, recorte y pivote que los frames de color. Se validan
cantidad, URLs no vacías, fuerza [0,2] y dimensiones. El renderer carga las normales
como datos (`NoColorSpace`), con nearest y sin mipmaps. Convención: X derecha,
Y arriba, Z fuera de la imagen; frontal RGB aproximadamente (128,128,255).
Las normales siguen el frame también durante habla variada y poses quietas de NPCs
o del jugador con un objeto. El reflejo se aplica mediante la base del objeto,
sin invertir además el canal rojo.

`rimLight` es optativo, con fuerza [0,2] y ancho (0,8] píxeles a una altura de
referencia de sprite de 256 px. Sin este dato el contorno sigue como antes.
Se conserva al resolver habla variada y poses quietas. Requiere el camino de
iluminación con normales; utiliza las mismas luces y transmisión corporal.

En `GameViewport` el material consume automáticamente las luces activas del motor,
con condiciones, calidad y perfiles; conserva la transmisión corporal aproximada
de sombras y las restricciones sobre la propia linterna. Los clips sin normales
usan el tinte anterior. Fuera del runtime, `CharacterSprite` admite `lighting` con
`ambient` y `lights` (`SpriteVolumeLighting`); esas luces ya deben estar filtradas.
No mezclar esta opción explícita con el controlador de luz del runtime.

## Mapas provisionales

La herramienta externa recomendada para sustituir estos mapas por resultados
generados desde los sprites es **Sprite Fusion Sprite Normals** (MIT):
[procedimiento y estado de adopción](../../../../../docs/authoring/07-sprite-normal-maps.md).
Ya está compilada y se han generado los 35 mapas de David. El laboratorio los usa
por defecto: selector de reposo, paseo norte/sur/lateral y habla, pausa y comparación
con el proxy inicial. El paseo lateral reflejado reutiliza sus mapas.

Procedencia, parámetros y reproducción:
[`public/assets/sprites/david-normals/README.md`](../../../public/assets/sprites/david-normals/README.md).
`DAVID_WITH_NORMALS` es la variante optativa del personaje para consumirlos; todavía
no sustituye al `DAVID` de la aventura. Se verifica el lote con
`node apps/web-demo/assets-src/generated/david-normals.mjs --check` desde la raíz.

Los proxies de la comparación y de la esfera se regeneran por separado:

`node apps/web-demo/assets-src/generated/sprite-volume.mjs` desde la raíz regenera
los tres PNG de `public/assets/lab/volume/`:

- `david-idle-normal.png`: proxy geométrico de volúmenes amplios del idle frontal.
- `sphere.png` / `sphere-normal.png`: esfera de calibración con color uniforme.

Son mapas técnicos procedurales; no se ha retocado el color original de David.
El proxy no incluye detalle fino de cara, pelo ni ropa. Todavía no se aplica al
David de la aventura ni se extiende a sus frames de paseo. No hay mapas de fondo,
autosombra, relieve geométrico, reflejos especulares ni emisión en esta entrega.
El desenfoque conserva su lectura de color; no es una pasada de desenfoque de la
imagen completa ya iluminada. La luz de área usa el centro para la dirección y
el rectángulo para la caída: es una aproximación estilizada, no integración física.

## Comprobaciones

- `npm.cmd run test -w packages/engine-renderer-r3f`.
- `node e2e/smoke-volume.mjs http://127.0.0.1:3000` con el servidor arrancado:
  píxeles de los dos lados de la esfera, reflejo, point/spot/area, apagado,
  luz trasera/frontal, móvil, errores WebGL/HTTP y ausencia de escrituras de partidas.
  Incluye además núcleo oculto, halo por transparencia, ribete y fuente que asoma.
- Capturas: `.playwright-mcp/volume/` (ignoradas por git).

No hay benchmark de hardware móvil. El máximo de luces sigue siendo ocho;
en el runtime se conserva la selección por calidad (`QUALITY_LIGHT_COUNT`, 8/10/12).
