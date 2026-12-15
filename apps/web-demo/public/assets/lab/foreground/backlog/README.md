# Backlog — trastos de primer plano

Generados el 2026-12-15 mediante la skill imagegen, modo integrado, una llamada por asset.
Petición directa: cajas con libros a la izquierda y una estantería con trastos relacionados
con nuestra librería a la derecha. Referencia única de estilo: David idle, sin representar al personaje.
Los prompts completos usados están en [prompts.md](prompts.md).

La composición actual usa una **estantería vista desde atrás, sin panel trasero**. Sus huecos
interiores tienen alfa cero: dejan ver el escenario y a David; los montantes, baldas y objetos
siguen ocultándolo. La frontal se conserva como asset independiente. Prompt de la edición:
[prompt-shelf-back-v1.md](prompt-shelf-back-v1.md).

| Archivo | Dimensiones | Fuente de trabajo |
|---|---|---|
| `boxes-books-v1.png` | 1536×1024, RGBA | `assets-src/generated/raw/backlog-foreground-left/v1.png` |
| `library-shelf-v1.png` | 1024×1536, RGBA | `assets-src/generated/raw/backlog-foreground-right/v1.png` |
| `library-shelf-back-v1.png` (activa) | 1024×1536, RGBA | `assets-src/generated/raw/backlog-foreground-right-back/v1.png` |

SHA-256:

- Cajas: `3e734a441471807ca2418a436c912f0bdb68e9149cfac4c318a7e77bce832d62`.
- Estantería: `58ead479c240420d38015fe194aca32bde5083e95c0b638dbcbcac1609135f45`.
- Estantería trasera: `4e358cbb793720ffba4e3342e205a62d672b7c1beac40cf8b0fbca9e6e962b11`.

Se conserva el alfa original del generador, sin recortar, redimensionar ni retocar. Ambos
archivos tienen píxeles transparentes; el alfa máximo de esta salida es 254. Los directorios
raw están ignorados por Git, las copias servidas están aquí. No se sobrescribió ningún fondo.

La estantería frontal guardada contiene manuales CORE/R3F/API, un cursor, joystick, engranajes, disquetes,
archivadores, diagramas, cajas y cables. El grupo izquierdo combina cajas abiertas/cerradas,
libros, archivadores y rollos de papel. Sin personas ni fondo opaco.
La variante trasera muestra páginas/cantos de libros, la parte posterior del joystick, cajas,
archivadores y cables, con menos carga para dejar aberturas amplias. No representa al personaje.
Se generó editando únicamente la frontal como referencia, sin modificarla ni sustituirla.

Montaje: `/lab/foreground?scene=adv-backlog`, sobre `/assets/adventure/background/bg-backlog.jpg`.
`lab-content/foreground/backlog.ts` exporta dos `ScenePlane` con `rect` y alfa propio:

- Izquierda: `[0, 0.65, 0.3, 0.35]`.
- Derecha: `[0.81, 0.42, 0.22, 0.58]`, desplazada al borde del encuadre. El extremo derecho del
  mueble queda parcialmente fuera de cámara para ocupar la esquina.

No requieren fondo limpio: el suelo ya existe en la imagen original. No llevan `baseZ` y su
`depth` siempre es positivo, por lo que ambos permanecen por delante de David. El paso central
queda sin objetos nuevos. Se pueden ocultar por separado y probar con parallax. Son capas
visuales, sin colisiones ni interacciones, pendientes de revisión artística del owner.

La composición se mantiene en el laboratorio: todavía no modifica `/adventure`.
