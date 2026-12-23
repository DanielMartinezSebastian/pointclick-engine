# David: normales suaves y flujo de assets — 2026-12-22

Investigación de documentación pública y del generador/renderer locales. No se
modificaron assets, ajustes, editor ni renderer; no se ejecutaron smokes, servicios
ni llamadas de generación de pago. Las recomendaciones necesitan una comparación
visual en el motor antes de reemplazar las normales actuales.

## Recomendación

Mantener PixelLab para ampliar David y producir las diagonales desde sus imágenes
de referencia. Comparar su generador de normales con una variante suavizada del
generador local antes de decidir el proveedor definitivo. Aseprite sirve para
correcciones localizadas; Laigter es una alternativa de ajuste visual local.
No hace falta regenerar el color de David para corregir sus normales.

## Diagnóstico local

Se revisaron `david_idle_n.png`, el manifiesto y `david-normals.mjs`, además de
`src/relief.rs`, `distance.rs` y `settings.rs` del checkout fijado del generador.

- El volumen global parte de la distancia euclídea al borde de la silueta. No
  distingue por sí mismo cabeza, brazos, camiseta o piernas como superficies
  anatómicas independientes. Los cambios de borde más cercano producen crestas;
  el suavizado actual no elimina todas esas transiciones. No es un fallo de la
  distancia euclídea: es una limitación de inferir el volumen con toda la silueta.
- Se incorpora relieve a partir de la luminosidad del dibujo. Colores, estampados
  y sombras pintadas pueden convertirse en irregularidades que no son geometría.
- El preset aprobado amplifica las componentes XY de las normales con fuerza 1.4.
  Eso refuerza el aspecto facetado; bajar la fuerza suaviza la respuesta, aunque
  no corrige la forma inferida.
- Las normales usan `NearestFilter`, igual que el color. No conviene difuminar
  el sprite de color para resolver este problema.
- Los archivos mezclan lienzos de 93×255 y 278×764. Antes de generar con IA hay
  que identificar la resolución nativa del arte y conservar pivotes y registro.
  No asumir que cualquier reducción a un tamaño permitido conserva los píxeles.

## Ensayo recomendado con nuestro generador

Valores referidos al lienzo de 255 px de alto. Son candidatos, no resultados ya
validados:

| Parámetro | Actual | Candidato suave |
| --- | --- | --- |
| shapeStrength | 1.15 | 0.75–0.85 |
| shapeSoftness | 1.2 | 2.2–2.5 |
| detailStrength | 0.6 | 0.1–0.2 |
| detailScale | 1.2 | 2–2.5 |

Conservar inicialmente `normalStrength=1` del generador y el radio actual. Comparar
mapas con la misma luz y la misma fuerza en el renderer; empezar a revisar el
resultado con fuerza del renderer 0.8–1 en lugar de 1.4.

El script escala varios parámetros por `height / 255`; el generador admite un
máximo de 8 para `shapeSoftness` y `detailScale`. En los frames grandes, 2.5 pasa
a aproximadamente 7.49, pero 3 pasaría de 8 y fallaría. No incrementar estos
valores sin revisar unidades y límites. No promediar RGB de normales con fondo
transparente: cualquier posprocesado debe respetar máscaras y renormalizar vectores.

Si sigue pareciendo un relieve recortado, el siguiente paso es definir formas
suaves por partes —cabeza, torso y extremidades— y mezclar poco detalle del color.
Ya existe una aproximación por elipsoides en `sprite-volume.mjs`, solo de
calibración para idle: no es una solución terminada para toda la animación.

## PixelLab y alternativas

- PixelLab documenta creación de personajes en cuatro u ocho direcciones, imágenes
  de referencia, animaciones, edición y exportación. Su API también anuncia
  `POST /v2/normal-map`, OpenGL/DirectX, frames de 8–512 px por lado y tiras de
  animación de hasta 32 frames. Nuestros frames de paseo de 764 px de alto no
  caben directamente: recuperar los originales nativos, no recortar el cuerpo ni
  reducir arbitrariamente el arte para eludir ese límite.
- PixelLab ofrece Lite/Pro y controles de forma según referencias secundarias
  recientes. Verificar los campos del endpoint o MCP conectado antes de automatizar;
  la página primaria consultada no detalla todos esos parámetros. No se ha
  probado ninguna modalidad con David y no se puede afirmar que Pro sea mejor.
- Sprite Fusion conserva resolución y transparencia, funciona localmente y sus
  ajustes son reproducibles. Es una buena base de comparación sin coste por llamada.
- Laigter genera normales y ofrece una vista de iluminación en tiempo real para
  ajustar su resultado. No hay evidencia en esta revisión de que solucione por sí
  solo la coherencia temporal o el volumen anatómico de David.
- Aseprite incluye rueda de color para normales: útil para corregir orientación
  y formas concretas, evitando pintar las normales como si fueran color ordinario.

## Flujo de producción

1. Conservar un David maestro aprobado, su cámara, paleta y resolución nativa.
2. Generar vistas nuevas desde esas referencias; aprobar silueta y proporciones
   antes de producir ciclos enteros. Conservar la linterna separada del cuerpo.
3. Iterar movimientos como secuencias, manteniendo duración, fase de paso, anclaje
   de los pies y lienzo. Evitar regenerar cada frame con un prompt independiente.
4. Generar normales desde el color final; usar OpenGL (+Y arriba), sin sRGB.
   Enviar el ciclo como tira cuando la herramienta lo permita, pero comprobar
   igualmente que no aparezcan cambios de volumen entre fotogramas.
5. Comparar en el lab: actual, generador local suavizado y PixelLab. Luz blanca
   fija, exposición igual y sin flare/halo al diagnosticar la superficie; después
   volver a activar los efectos y probar luces laterales y contraluz.
6. Aprobar primero idle y un ciclo corto. Verificar alfa, dimensiones, pivotes,
   orden, normales unitarias y coherencia al reproducir en bucle. Después procesar
   el resto, conservando originales, receta y manifiesto por variante.

## Fuentes

- PixelLab, acceso y creación de personajes: https://www.pixellab.ai/docs/ways-to-use-pixellab
- PixelLab, API y normales: https://www.pixellab.ai/pixellab-api
- Sprite Fusion, CLI y parámetros: https://github.com/Hugo-Dz/spritefusion-sprite-normals
- Laigter, generación y vista previa: https://laigter.readthedocs.io/en/latest/Introduction/intro.html
- Aseprite, rueda de normales: https://aseprite.org/docs/tutorial/color-bar-tutorial/
- Referencia secundaria de pruebas de PixelLab: https://pixelkiln.griffen.codes/docs/endpoints/normal-map-post-normal-map-measured-once
