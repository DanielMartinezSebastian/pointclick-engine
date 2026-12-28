# Contrato propuesto de assets — `mist-post`

**Ningún archivo de esta lista está generado ni aprobado.** Mandan los cambios de la [revisión](../template-assets-step-0.md#revisión-de-claude-28-12-2026-aprobado-con-cambios):
oeste en espejo, 41 fotogramas, WebP, capas recortadas, sin logotipo y carpeta propia.
[Historia y decisiones](../template-assets-step-0.md) · [Estilo](style-template.md).

## Rutas y sustitución

- Originales inmutables: `apps/web-demo/assets-src/generated/raw/template-<pieza>/vN.png`.
  Un identificador por clip/dirección; en animaciones `vN` es el frame, no la variante libre.
  Una repetición necesita un nuevo pedido/identificador para no sobrescribir ese frame.
- Arte aprobado común a A y B: `apps/web-demo/assets-src/templates/mist-post/art/`.
- Distribución: se copia ese árbol a `packages/create-pointclick-game/template/public/art/`.
  Ambas interfaces usan esos mismos archivos; no hay dos copias de las ilustraciones.
- Documentación y licencia se copian también al juego creado. URLs bajo
  `import.meta.env.BASE_URL + "art/"`, como en la plantilla actual.
- Reemplazar un PNG conservando ruta, lienzo, encuadre y anclaje no exige cambiar código.
  Cambiar la composición de una sala exige adaptar sus hotspots y suelo en `sceneAuthoring`.

Todas las medidas siguientes son **de exportación final**, no garantías del generador.
PNG sRGB; alfa recto en recursos transparentes. Los originales nunca se reescriben para alcanzar
estas medidas. Opus revisa y normaliza al integrar. Nada con magenta llega a `public/art/`.

## Archivos de juego

Rutas relativas a `art/`. Coordenadas de imagen: origen arriba a la izquierda.

| Archivo o patrón | Cantidad | Lienzo final | Anclaje / uso |
|---|---:|---|---|
| `room-1.png`, `room-2.png`, `room-3.png` | 3 | 1920×1080 opaco | Fondo completo; composición del layout |
| `overlays/locker-open.png` | 1 | 1920×1080 RGBA | Registro exacto con sala 2 |
| `overlays/beacon-lit.png`, `overlays/dispatch-open.png`, `overlays/valley-reply.png` | 3 | 1920×1080 RGBA | Registro exacto con sala 3 |
| `player/idle-{south,north,east,west}.png` | 4 | 256×384 RGBA | Pies `(128,384)`; sur es la referencia frontal |
| `player/walk-{south,north,east,west}-{01..06}.png` | 24 | 256×384 RGBA | Mismo anclaje, ciclo de seis frames a 8 fps |
| `player/talk-{south,north,east,west}-{01..02}.png` | 8 | 256×384 RGBA | Mismo anclaje, a 6 fps |
| `player/take-south-{01..04}.png` | 4 | 256×384 RGBA | Acción de un pase a 8 fps; recogida con orientación sur |
| `npcs/{miro,sila}/idle-{01..06}.png` | 12 | 256×384 RGBA | Pies `(128,384)`, quieto a 4 fps |
| `npcs/{miro,sila}/talk-{01..06}.png` | 12 | 256×384 RGBA | Misma pose y registro, hablar a 6 fps |
| `items/<id>.png` | 8 | 128×128 RGBA | Icono centrado; caja útil máxima 104×104 |
| `props/<id>.png` | 8 | 256×256 RGBA | Centro horizontal, base `(128,240)`; escala local según layout |
| `cursor-{normal,look,use,talk}.png` | 4 | 64×64 RGBA | Punto activo `(4,4)` de cada cursor |
| `ui/inventory-frame.png` | 1 | 960×160 RGBA | Ocho huecos de 96 px; centros x=144+96·i, y=80 |
| `ui/verb-<id>.png` | 8 | 64×64 RGBA | Iconos de la interfaz B; centro `(32,32)` |
| `ui/menu.png` | 1 | 64×64 RGBA | Botón con etiqueta accesible externa |
| `ui/dialogue-panel.png` | 1 | 960×240 RGBA | Zona central libre para texto y opciones HTML |
| `title.png` | 1 | 1920×1080 opaco | Fondo de título sin personajes ni texto |
| `logo.png` | 1 | 1280×320 RGBA | Solo `EL CORREO DE LA NIEBLA`, mayúsculas y centrado |

Son 15 recursos de interfaz; una variante visual adicional necesita su propio pedido.
Los 40 frames del protagonista se consumen como PNG individuales: `CharacterClip.frames`
no acepta un atlas. Una hoja de contacto es material de revisión, no el archivo de ejecución.
`clips.idle` y `stand` reutilizan las cuatro poses quietas; `speakingByDirection` usa los clips
de hablar y `actions.take` el gesto frontal. Los NPC reutilizan su única orientación en los
campos de dirección requeridos, sin generar vistas que la historia no necesita.

Para todos los personajes, cabeza nominal en y=24 y pies en el borde y=384; altura visible
nominal 360 px dentro del lienzo. `depthScaleRows({ by: 690, px: 256 }, { by: 1020, px: 320 }, 340)`
escala **el lienzo**: la figura visible mide aproximadamente 240–300 px. En la revisión se
comprueba la transparencia bajo los pies para que el personaje no flote. No se espejan vistas.

IDs de objetos, en orden de hoja 4×2: `letter`, `cord`, `magnet`, `magnetic-line`, `key`,
`crank`, `oil-can`, `receipt`. Cada objeto tiene icono y prop; solo se coloca en una sala cuando
la historia lo necesita. Carta, herramienta combinada y resguardo pueden usarse solo en inventario.
Los objetos que desaparecen no se hornean en el fondo. El imán y el cordel combinados deben
conservar los diseños individuales. Carta cerrada horizontal; resguardo vertical con borde dentado.

IDs de verbos: `look`, `use`, `talk`, `take`, `open`, `close`, `give`, `push`.
Ninguna etiqueta se pinta en los iconos. Fondo de título y logo son llamadas distintas.

## Material de README y web

| Archivo | Cantidad | Lienzo | Procedencia |
|---|---:|---|---|
| `promo/header.png` | 1 | 2560×960 | Imagen nueva, espacio libre para titular HTML |
| `promo/room-{1,2,3}-{a,b}.png` | 6 | 1920×1080 | Capturas reales de cada sala en ambas interfaces |
| `review/coherence-room-{1,2,3}.png` | 3 | 1920×1080 | Jugador y props a escala real en el juego |
| `review/icons-desktop.png`, `review/icons-mobile.png` | 2 | Según captura | Objetos e iconos a 64/32 px y controles en móvil |
| `review/alpha.png` | 1 | Según montaje | Recortes sobre claro, oscuro y damero |

Las capturas y montajes de revisión van a `output/template-assets/`, no al paquete; las promo
seleccionadas se archivan junto al arte aprobado y se usan en README/web. No se generan falsas
capturas jugables con IA. La cabecera no añade nuevas salas ni personajes.

## Dependencias y orden de generación

Esta tabla es preparación, **no** añade pedidos a la cola ni habilita dependencias.
Opus desglosa cada grupo en pedidos de una referencia, elemento o frame con IDs únicos.

| Grupo del plan | Primer entregable y gate antes de continuar |
|---|---|
| T-001 | Una referencia frontal de Nara, sin referencias previas; revisión en montaje mínimo |
| T-004 | Una referencia de sala 1 con Nara aprobada solo como escala; revisar en juego |
| T-005, T-006 | Sala 2 y después sala 3, una cada vez, paleta de sala 1 aprobada |
| T-002 | Una pose quieta por nueva dirección; revisar cada una antes de sus seis frames de andar |
| T-003 | Un primer frame por gesto/dirección; revisión antes de editar los siguientes |
| T-007, T-008 | Una referencia por NPC; revisar antes de sus clips de quieto y hablar |
| T-009 | Un objeto piloto; revisar a 64/32 px antes de la hoja de ocho, magenta 2048×1024 en 4×2 |
| T-010 | Cursor normal de referencia; revisar antes de los otros cursores, marco, menú y panel |
| T-011 | Un icono piloto; revisar antes de los otros siete verbos |
| T-012 | Fondo de título, después logo en otra llamada; comprobar texto exacto |
| T-013 | Cabecera; capturas cuando ambas plantillas corran con el arte integrado |

Las cuatro capas de estado requieren pedidos propios de edición de sus fondos aprobados;
se añaden a T-005/T-006 antes de aprobar el recorrido. Los permisos, el armario abierto,
la linterna y el final necesitan cambios visuales o de respuesta comprobables en el juego.
Una hoja de objetos puede salir en una llamada porque así lo pide el plan; sus ocho iconos
y props se extraen durante la integración, nunca mezclando varias variantes en una llamada.

## Licencia y entrega

Propuesta: un único `LICENSE-ASSETS.md` en el directorio de arte aprobado y en la raíz del
juego distribuido, con identificador CC0-1.0, enlace al texto de la licencia, alcance de los
archivos y declaración «El arte de esta plantilla está generado con IA». El README y la web
repiten esa procedencia. El código mantiene su licencia propia. La revisión del autor se
documentará cuando ocurra, sin afirmar ahora que existen imágenes revisadas.

Antes de publicar: comprobar que el paquete npm contiene arte y licencia, jugar ambas
interfaces hasta el final, guardar/cargar tras combinar, y revisar las tres pruebas visuales
del plan. `smoke:create` debe ejecutar las dos variantes y el `smoke` del juego creado debe
estar disponible fuera del monorepo. Ninguna de esas comprobaciones está hecha aún.
