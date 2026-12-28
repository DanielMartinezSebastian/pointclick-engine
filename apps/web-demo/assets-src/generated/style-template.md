# Biblia de estilo — El correo de la niebla

Solo para los pedidos `T-NNN` (plantilla `mist-post`). Independiente de `style.md`, que es de la demo.

## Mundo y paleta

Una estación postal de montaña habitada y cuidada: piedra crema, roble, cobre y latón.
Tecnología mecánica sencilla. Tarde serena; la niebla está en el valle distante, sin tapar objetos.
Diseños originales, sin personajes, nombres, símbolos ni lugares tomados de otros juegos.

| Uso | Colores orientativos |
|---|---|
| Contorno y sombras | tinta `#263244`, azul pizarra `#465568` |
| Piedra, papel y luces | crema `#F2DFC0`, papel `#FFF1D6` |
| Madera y metal | nogal `#795340`, cobre `#B76D48`, latón `#D6A75C` |
| Patio / taller / terraza | verde agua `#74B5AE` / ámbar `#DDA65A` / coral `#D98479` |
| Cielo de terraza | violeta grisáceo `#797394` |

Estas muestras guían la dirección de color, no certifican los píxeles que entregará el generador.
Magenta se reserva al fondo de recorte de objetos: nunca forma parte de su dibujo.

## Bloque de fondos (copiar entero)

> Original high-resolution pixel art for a welcoming mountain postal station point-and-click adventure. Crisp regular pixel clusters, restrained dark blue-grey outlines and two or three flat cel-shaded tones per material. Cream stone, oak, copper and brass under warm late-afternoon light. Clear silhouettes and readable interactive areas. No photographic gradients, blur, painterly strokes or soft airbrushed edges.
>
> Camera: fixed frontal adventure-game view with a slight downward tilt; landscape 16:9. Authoring frame 1920 by 1080. The readable floor begins around 55 percent of image height. Keep the central walking area clear from 60 percent of image height to the bottom, with furnishings against the back wall or at the edges. Door thresholds and furniture scale must accommodate an adult character whose visible height is about 240 pixels at the back and 300 at the front. No characters, people, animals, silhouettes of people, UI, watermark or signature. No lettering unless the individual prompt explicitly requests it.

En T-004 la referencia frontal aprobada se adjunta solo para trazo, paleta y escala; Nara no aparece.
T-005 y T-006 usan además la sala 1 aprobada para paleta y cámara, sin copiar sus muebles.
Los props que se recogen van en capas separadas: no se pintan también en el fondo.

## Bloque de personaje (sustituye al de fondos)

> Original high-resolution pixel-art adventure character with crisp regular pixel clusters, a restrained dark blue-grey outline and two or three flat cel-shaded tones per material. Warm neutral light from upper left, readable face and full-body silhouette. One isolated character only, on a genuinely transparent background. No floor, room, scenery, ground shadow, halo, lettering, UI, frame, watermark or signature. Do not imitate an existing game character. Preserve the approved design, proportions, clothing, palette, pixel scale and canvas registration whenever an approved reference is supplied.

## Bloque de objetos (sustituye al de fondos y al de personaje)

> Original high-resolution pixel-art inventory and scene props for a mountain postal station adventure. Crisp regular pixel clusters, restrained dark blue-grey outline, two or three flat cel-shaded tones and warm neutral light from upper left. Bold distinct silhouettes readable at 64 and 32 pixels. Isolated objects with generous separation on a flat solid magenta chroma background, with no magenta in the objects themselves. No floor, scenery, people, shadows cast onto the background, glow, lettering, labels, UI, watermark or signature.

## Bloque de interfaz (sustituye a los demás)

> Original pixel-art game interface for a welcoming mountain postal station adventure. Crisp regular pixel clusters, dark blue-grey outlines, cream highlights, oak and brass accents. Strong simple silhouettes readable at small sizes, consistent upper-left lighting. Transparent background, no scenery, lettering, watermark or signature. Produce only the single interface element requested.

Marcos y paneles usan bordes discretos y centros planos. El texto y el foco de teclado los dibuja
la interfaz del juego; los iconos nunca son la única forma de entender un control.

## Personajes

- **Nara**: adulta joven, pelo corto oscuro y rizado con un mechón lateral; chaleco azul petróleo
  sobre camisa crema, pañuelo óxido con nudo cuadrado, pantalones azul oscuro y botas ocre.
  Correa desde el hombro derecho hasta una cartera de cobre en la cadera izquierda de Nara.
  Manos vacías, sin sombrero ni insignias. El oeste es el este en espejo.
- **Miro**: adulto mayor de constitución ancha, pelo gris corto, gafas redondas, delantal ámbar
  y camisa crema. Quieto junto al banco de clasificación, manos sin objetos.
- **Sila**: adulta alta y delgada, pelo negro corto, poncho violeta apagado y botas verdes.
  Quieto/hablar junto a la barandilla; no lleva objetos del inventario.

## Continuidad y comprobación

Primero una referencia por personaje y dirección; la revisión precede a los frames derivados.
Solo referencias de personajes para sprites; nunca fondos ni el David de la demo.
Una llamada por variante y por frame. Cada frame de un gesto se edita desde el anterior,
manteniendo tamaño, pies y orientación; no se pide una tira completa a la IA.
El contrato fija la exportación, no el tamaño real que devuelve la herramienta: el original
se conserva sin retocar y cualquier incumplimiento se anota en «Desviaciones».
La extracción y el empaquetado corresponden a la integración tras la revisión; no se reparan
a mano personas añadidas, elementos ausentes o textos mal escritos.
