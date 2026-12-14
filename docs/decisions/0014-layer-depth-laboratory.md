# ADR-0014: Laboratorio de planos con profundidad

**Estado**: prototipo evaluable; no cambia el contrato de las escenas de la aventura.
**Fecha**: 2026-12-14.

## Evaluación

Separar un dormitorio en exterior, habitación, cama, personaje y objetos cercanos permite
combinar tres señales de profundidad: desplazamiento relativo, oclusión y foco. Un perchero
parcialmente fuera del encuadre y un escritorio cercano son buenos candidatos porque enmarcan
la acción sin requerir una habitación modelada en 3D.

El sistema actual de `SceneOverlay` resuelve estados y animaciones de imágenes sobre el fondo.
Su campo `layer: "foreground"` selecciona un radio de desenfoque, pero no coloca la imagen
delante del jugador ni define una distancia o un factor de parallax. No conviene cambiar ese
significado de forma implícita: afectaría a las escenas existentes.

## Experimento implementado

`/lab/depth` usa un componente independiente `LayeredScene` del renderer. No usa los stores,
la física, los guiones ni la persistencia de la aventura. La maqueta vectorial tiene siete planos:
exterior visible por una ventana, pared/suelo, marco de ventana, cama, David, perchero y escritorio.

Se pueden comparar:

- Composición plana y planos separados, con encuadre inicial compensado para que no salten los tamaños.
- Perspectiva con parallax geométrico y ortográfica con desplazamientos por plano.
- Traslación horizontal/vertical, dolly, zoom y pequeños giros de cámara.
- Foco por distancia, transición suave entre objetivos y desenfoque añadido por plano.
- Orden de pintado que sitúa los objetos cercanos por delante de David; un control lo desactiva para comparar.
- Movimiento lateral de David, recorrido automático de cámara y controles manuales por ratón o toque.
- Distancia, visibilidad y opacidad de cada plano; contornos y vista oblicua de las capas separadas.
- Calidad baja/media/alta y respeto al movimiento reducido para los recorridos automáticos.

El foco es una aproximación artística por plano, no una simulación física de lente ni profundidad
de campo por píxel. Las distancias son unidades de la maqueta. Los planos transparentes se ordenan
por distancia; un mismo objeto no puede tener una parte detrás y otra delante del jugador sin
dividirse en varias piezas. Los dibujos son arte esquemático original generado como SVG por código.

## Recomendación para la aventura

Empezar con **tres a cinco planos de arte por escena**, además de los personajes: fondo limpio,
elementos intermedios y uno o dos recortes de primer plano. Mantener el movimiento de cámara
moderado: un fondo pintado en un plano no ofrece las vistas laterales de un decorado tridimensional.
Reservar los grandes acercamientos o giros para encuadres preparados.

La primera integración jugable debería conservar la cámara ortográfica actual y añadir parallax
controlado. Cambiar a perspectiva exige revisar el suelo, el escalado de sprites, los límites
de movimiento y todas las proyecciones de interacción. El selector de esta maqueta permite
evaluar ambas alternativas sin cambiar `/adventure`.

Antes de introducir planos espaciales como datos del core, separar explícitamente:

1. **Profundidad visual y orden frente al jugador**: deben poder coordinarse con la posición de
   los pies del personaje; el orden fijo del laboratorio solo demuestra el concepto.
2. **Respuesta a la cámara**: los hotspots y las dianas de ítems deben seguir la misma
   transformación que su imagen. No sirve desplazar el arte dejando la interacción quieta.
3. **Foco**: la distancia del plano puede dar un radio automático, con una corrección artística
   independiente. Debe convivir con `act.focus` y las escenas que solo usan grupos de capas.
4. **Iluminación**: las luces proyectadas deben mantener la alineación con cada plano cuando
   se desplaza. Esta maqueta usa luz neutra; el laboratorio de iluminación sigue siendo la referencia
   para `lit/dark/emissive` y luces del jugador.

## Arte necesario y límites

Cada objeto separado necesita un recorte con transparencia **y un fondo limpio sin ese objeto**.
Hay que pintar las zonas que puedan descubrirse al mover la cámara, incluyendo márgenes fuera
del encuadre. Cortar un mueble de una imagen sin reparar lo que hay detrás deja duplicados o huecos.
Las sombras deben prepararse para el movimiento previsto, no permanecer pegadas a una posición
que el objeto ya no ocupa.

Los bordes transparentes y el desenfoque necesitan revisión sobre fondos claros y oscuros.
La ventana de la maqueta tiene un hueco real en la pared para que se vea el exterior; los objetos
de primer plano también permiten seleccionar lo que se ve por sus áreas transparentes.

Los extremos de dolly, giro, zoom y separación son controles de exploración: pueden mostrar los
límites del decorado. No se han definido encuadres seguros de producción ni medido el rendimiento
en hardware móvil. No hay mapas de profundidad, normales ni sombras dinámicas.

## Validación

Pruebas puras de encuadre, parallax, orden de pintado y radio de foco. `npm run smoke:depth` mide
proyecciones reales, comprueba oclusión en píxeles, distingue dolly de zoom y recorre los controles,
el uso móvil, el movimiento reducido y el error de recurso ausente. Detalle de uso en el
[README del laboratorio](../../apps/web-demo/app/lab/depth/README.md).
