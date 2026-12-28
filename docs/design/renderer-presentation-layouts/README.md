# Presentaciones de escritorio: monitores y ambientes

## C-014: aberturas a medida y ambientes anchos

[Comparar las variantes con ambos juegos](c014/review.html) ·
[Entrega y reproducción](c014/README.md) ·
[Informe con investigación y fuentes](../../agents/codex/reports/C-014.md).

Incluye seis ajustes precisos 1,36:1, dos ambientes 21:9, un marco modular y los
ensayos de imagegen con sus medidas reales. Cada WebP de entrega pesa menos de
150.000 bytes. Los diez diseños iniciales ya están integrados; estas variantes
son la nueva entrega para revisar con Claude. No cambian los IDs existentes.

## Ampliación temática: seis pruebas nuevas

El usuario ha pedido añadirlas al lab existente. La tarea concreta para Claude está
en [este handoff](../../handoff/monitor-lab-themed-layouts-2026-12-28.md). La entrega
incluye diez opciones en total: cuatro generales y estas seis decoraciones nuevas.

La galería permite ahora alternar las capturas ya usadas por el lab para comparar
BASS y Queen directamente. Son composiciones estáticas; también admite una captura
local. El caché de capturas y sus avisos se describe en `samples/README.md` y no se
duplica en git. No se ha modificado ninguna imagen de juego.

| Tema | Imagen | Material |
|---|---|---|
| BASS · Terminal industrial | [Ver](bass-foundry-real.png) | Realista, acero y luz ámbar |
| BASS · Taller de reciclaje | [Ver](bass-workshop-pixel.png) | Pixel art, terminal y herramientas |
| BASS · Ciudad elevada | [Ver](bass-skyline-pixel.png) | Pixel art, torres y pasarelas |
| Queen · Mesa de expedición | [Ver](queen-expedition-real.png) | Realista, madera y selva |
| Queen · Templo en la selva | [Ver](queen-temple-pixel.png) | Pixel art, piedra violácea y musgo |
| Queen · Cabina del aviador | [Ver](queen-cockpit-real.png) | Realista, latón e instrumentos |

Estas seis tienen pantalla negra opaca. Las ventanas se han medido sobre los PNG,
con un margen interior de seis píxeles para no cubrir el bisel. La generación no
respeta siempre el hueco 4:3 solicitado: usar `contain` y bandas negras, sin estirar
la imagen. Todos los archivos miden 1672 × 941; son compatibles con `SCENE` actual.
Los seis PNG nuevos suman 9,19 MB decimales. No están incorporados aún al lab por
esta entrega. No hay cambios en sus controles ni en las demos.

El lab ya existe en `/lab/monitors`, con capturas, ajustes de encaje y efectos de
tubo. Las consideraciones de implementación siguientes documentan la fase inicial
y las limitaciones de un futuro CRT sobre una partida completa.

## Propuestas iniciales y composición

Galería privada publicada:
https://queen-menus-review-20261227.dualacorn64.chatgpt.site/renderer-presentation-layouts/review.html

[Abrir el estudio interactivo](review.html). Permite cambiar de ambiente y usar una
captura local; no ejecuta la demo ni sube esa captura.

Propuestas pedidas el 28-12-2026 para BASS, Queen y otras aventuras. Generadas con
imagegen; no hay cambios de código en demos, motor o renderer. Son opciones nuevas
pendientes de evaluación, distintas del diseño Queen aprobado el 27-12.

| Propuesta | Imagen | Peso del PNG original |
|---|---|---|
| Monitor clásico, realista | [Ver](monitor-day-realistic.png) | 2,42 MB |
| Noche de los 80, realista | [Ver](monitor-night-realistic.png) | 2,37 MB |
| Monitor clásico, pixel art | [Ver](monitor-day-pixel.png) | 1,20 MB |
| Noche de los 80, pixel art | [Ver](monitor-night-pixel.png) | 1,70 MB |

Son originales decorativos genéricos, sin marcas ni arte de los juegos. Los PNG se
conservan sin transformar. `prompts.json` registra la generación y `layouts.json`
describe ventanas de presentación calibradas visualmente, pendientes de QA en vivo.

## Composición reutilizable

La decoración y el juego son capas distintas:

1. Contenedor con proporción del arte, 1672 × 941; imagen ambiental como fondo.
2. Encima, rectángulo **opaco** del viewport en las coordenadas del manifiesto.
3. Dentro, toda la interfaz nativa del juego, ajustada con `contain` y su proporción
   real de píxel. Las pequeñas diferencias con el hueco se resuelven con bandas negras,
   nunca deformando ni recortando verbos, inventario, textos o diario.
4. Nuestra UI y el cursor nativo en capas independientes, con las reglas vigentes
   de cada demo. La decoración no captura eventos ni determina los controles móviles.

**Las imágenes no son máscaras frontales listas para superponer.** Aunque se pidió
alfa en la ventana, la generación dejó alfa parcial y restos de fondo en algunos
huecos. Por eso se entregan como fondos bajo una ventana opaca, que cubre todo el
interior del monitor. No colocar el juego debajo de ellas: quedarían velos y reflejos
falsos sobre la imagen. Si se quisiera una máscara frontal, habría que generar y
validar ese recurso aparte. No inferir el rectángulo de juego leyendo el alfa.

Escalar el contenedor completo con el mismo factor horizontal/vertical; no usar
`background-size: cover` ni recortar el ambiente sin recalcular la ventana. El
manifiesto usa píxeles de la imagen fuente: dividir X/ancho por 1672 e Y/alto por 941
para obtener posiciones relativas. Las ventanas se han medido sobre los resultados,
no sobre las coordenadas solicitadas al generador.

El monitor reserva aproximadamente la mitad del ancho de su composición al juego:
es una elección inmersiva que reduce su tamaño respecto al marco sencillo. Mantener
el marco sencillo y «Sin decoración» disponibles. No imponer estos ambientes en
móviles ni ventanas pequeñas, donde prima la legibilidad y el espacio de juego.

## Encaje en el renderer, propuesto

Exponer una capacidad de **presentación** fuera de la lógica del juego. Un descriptor
podría incluir `id`, imagen, tamaño de referencia, `screenRect`, modo de muestreo y
color de bandas. Este vocabulario es una propuesta; no es una API ya existente.
El motor no necesita conocer escritorios, habitaciones ni monitores.

Un host de presentación puede envolver el viewport existente y la interfaz nativa
de la demo; no debe remontar el runtime al cambiar tema. La demo conserva el estado,
selección, sonido y guardado. La preferencia de presentación se almacena aparte de
la partida. Cargar solo el PNG elegido, sin incorporar estas cuatro imágenes al
paquete JavaScript ni precargar todo el catálogo. En esta entrega suman 7,70 MB
decimales; la futura exportación web podrá optimizarse tras aprobar el arte.

Separar estas preferencias:

- Presentación: marco sencillo / sin decoración / uno de los ambientes.
- Cámara: original / llenar ventana con asistencia.
- Nuestra UI: visible / oculta, según las reglas de PC y móvil.
- Efectos de pantalla: ninguno / CRT, cuando exista.

En «Llenar ventana» no aplicar el monitor ambiental; recordar la selección para
cuando se vuelva a «Original». «Modo nativo» debe seguir permitiendo ocultar nuestra
decoración y conservar únicamente el juego. El cursor original debe funcionar
en todo el host sin confundirse con el puntero del navegador.

## Three.js y CRT: evolución posterior

Es viable convertir la presentación en una escena 3D opcional: carcasa y entorno,
pantalla como superficie y cámara frontal. No hace falta hacerlo para usar estos
cuatro fondos estáticos. Mantener la primera implementación 2D evita otro bucle de
renderizado solo para dibujar un marco.

Para un CRT real, estudiar una textura de salida del juego aplicada a la pantalla
y un pase de sombreado. Curvatura, máscara de fósforo, scanlines, viñeta, reflejo y
glow deben tener controles separados y comenzar desactivados o muy suaves. Evitar
parpadeo por defecto. Conservar una opción sin efectos y respetar movimiento reducido.

La dificultad principal es que el port mezcla escena WebGL con texto y paneles DOM:
un shader del canvas no curva automáticamente el diario, los verbos ni los diálogos.
Decidir primero si el CRT afecta solo a la escena o a toda la superficie nativa. Si
se pretende lo segundo, diseñar una composición explícita del panel y texto; no
prometer convertir cualquier árbol DOM en una textura interactiva por cambiar CSS.

El renderer ya exporta `captureGameImage` y dispone de `copyGameFrame` en
`src/viewport/GameCanvasControl.tsx`: capturan solo el canvas WebGL, sin la interfaz
HTML. Sirven como referencia de acceso al fotograma, no como una solución de CRT
completo. Para tiempo real estudiar un render target dentro del renderer existente,
evitando codificar una imagen JPEG y volverla a cargar cada fotograma.

La curvatura visual exige corregir la entrada: raycast/UV o transformación inversa
del puntero para que cursor y hotspots coincidan. Aplicar también la corrección a
toques y gestos; no deformar solo el dibujo. Revisar DPR, resolución de render target,
muestreo de pixel art, legibilidad y dispositivos sin rendimiento suficiente. El
cursor y los menús modernos pueden permanecer planos, pero esa decisión debe ser
coherente con la superficie de interacción. No alterar los assets originales.

## Antes de integrar

Evaluar las cuatro propuestas con ambos juegos, una sala ancha y las pantallas
nativas completas. Confirmar rectángulos y tamaño mínimo útil. Después implementar
la presentación 2D compartida; CRT/Three.js es una fase posterior. La galería permite
cargar una captura local para probar la composición sin subirla a ningún servidor.
