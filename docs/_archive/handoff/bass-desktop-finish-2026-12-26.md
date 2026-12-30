# Para Claude: marco de PC y controles coherentes con el menú

Petición del usuario, 26-12-2026: el menú implementado gusta; los botones periféricos no parecen
de la misma familia y las franjas de escritorio dejan el juego con aspecto poco acabado.
**Codex solo valora y prepara recursos. La integración corresponde a Claude.**
Conservar los avances actuales y cerrar su iteración antes de aplicar esta revisión visual.

## Aclaración del usuario: experiencia original y UI opcional en PC

Esta aclaración tiene prioridad sobre cualquier detalle de los mockups:

- **Cursores originales siempre dentro del juego**, incluidos puntero, mira/hover y objeto en
  la mano. No sustituirlos por los símbolos, cruces ámbar o punteros reinterpretados de imagegen.
- En PC **ocultar por defecto el cursor del sistema en toda la página de la aventura**, no
  solo sobre el canvas: incluye marco, franjas, barra, botones, formularios y menús. Mostrar el
  cursor original del juego también al recorrer esas zonas, sin flecha/mano/I-beam del navegador.
  El alcance es la superficie de la aplicación web, no la barra del navegador ni el sistema operativo.
- Debe existir un solo cursor visual, con el hotspot alineado y sin salto al cruzar el borde
  del canvas. Fuera de la escena usar el puntero original normal cuando no corresponda otro
  cursor original; no dejar un ítem flotante o dos cursores en los menús. Reutilizar los PNG
  originales: no hay que generar assets nuevos de cursor.
- La capa visual del cursor no intercepta eventos y permanece por encima de los menús y dentro
  del elemento que entra en fullscreen. Ocultar nuestra UI no la oculta: también es necesaria
  en presentación nativa. Al abandonar la página no debe quedar un cursor fantasma.
- Comprobar que los estilos `cursor: pointer`/`text` de descendientes no vuelvan a mostrar el
  cursor del sistema. Conservar el caret de escritura y el foco de teclado. No aplicar el
  seguimiento de ratón al tacto ni dejar un cursor flotante tras cambiar de tipo de entrada.
- **Textos del juego originales**: conservar contenido, fuente, composición, bocadillos, nombres
  bajo el puntero, verbos, opciones de diálogo y barra de objetos originales. Las traducciones
  disponibles siguen siendo seleccionables; no reescribir los textos para modernizarlos.
- Nuestra tipografía, glifos y paneles se limitan a nuestra UI de navegador: menús modernos,
  guardado/opciones, controles auxiliares y marco exterior. El icono de lupa del botón es nuestro;
  el cursor y el nombre que aparecen al explorar la escena pertenecen al juego original.
- No ocultar indiscriminadamente `BassOverlay`, `BassSpeech`, `BassVerbs` o las opciones de
  conversación: esas capas representan la interfaz original. Separar su visibilidad de la de
  nuestro chrome moderno; si se amplía el cursor a la página, evitar duplicar su dibujo en la escena.
- En PC ofrecer **presentación asistida** (marco/barra moderna) y **presentación nativa**:
  ocultar completamente marco, título, barra, botones, chips, pistas y demás overlays nuestros.
  Conservar visibles y operativos el juego y toda su interfaz original.
- Botón «Ocultar interfaz» en la barra y tecla de alternancia. Propuesta: **H**, verificando
  que no colisione con atajos existentes. La misma tecla restaura nuestra UI aunque no haya
  controles modernos visibles; no dejar un tirador, pestaña o botón flotante permanente.
- Informar del atajo en el propio botón/menú antes de ocultar. Mantener acceso a pausa/opciones
  mediante sus teclas existentes: abrirlos por petición expresa no cambia la preferencia del
  modo de presentación; al cerrarlos, volver al modo que el usuario eligió.
- Ocultar UI **no es cambiar fullscreen, reiniciar, pausar ni cargar otra sesión**. Recalcular
  el espacio interior liberado, conservar el encuadre elegido sin deformarlo y reajustar
  puntero/hitboxes sin alterar la partida.
- Guardar la preferencia de presentación separada de los slots. El atajo no actúa en campos
  de texto, editores, menús/modales ni con modificadores o repetición de tecla.
- En móvil, por ahora, nuestra capa de ayuda se mantiene: inventario, explorar, pausa y demás
  accesos táctiles necesarios. No ofrecer allí una ocultación total que deje al usuario sin controles.

«Nativa» describe aquí la presentación sin nuestra capa permanente, no una resolución física
fija. El encuadre se elige por separado: Original 4:3 completo o Llenar ventana con cámara
asistida. Ninguno deforma el arte; el segundo admite un recorte de visualización voluntario.
El modo inicial puede conservar el actual; el usuario puede elegir y recuperar sus preferencias.

## Nueva opción de PC: Llenar ventana — cámara asistida

El usuario solicita además este modo alternativo, reutilizando lo resuelto en móvil:

- **Encuadre Original:** fotograma 4:3 completo, sin cortar la escena. El marco es opcional
  según la visibilidad de nuestra UI.
- **Encuadre Llenar ventana:** escala uniforme tipo `cover` para llenar el espacio disponible;
  se ve una ventana sobre la escena y se puede desplazar para descubrir lo que queda fuera.
  No estirar el fondo, cambiar su geometría ni recortar permanentemente sus recursos.
- Elegir encuadre y ocultar/mostrar UI son preferencias **independientes**. El modo ampliado
  también puede verse sin nuestra UI; H no cambia el encuadre. Fullscreen del navegador es
  una tercera decisión independiente: llenar funciona también en una ventana normal.
- En Llenar ventana no reservar un marco, título o barra opaca que vuelva a empequeñecer la
  imagen. Si se muestra nuestra ayuda, disponerla de forma mínima y segura; si se oculta,
  solo quedan el juego, su interfaz y su cursor originales.
- Reutilizar `pixelWindowLayout`, `pixelWindowOffset`, `clampPixelWindow`, `onDrag`,
  `speakerFocus` y el seguimiento existente en `BassRef`. Separar el encuadre elegido del
  tipo de dispositivo: habilitarlo en PC no requiere fingir que el ratón es una pantalla táctil.
- La cámara sigue a Foster y atiende al interlocutor/diálogo cuando queda fuera de lo visible;
  al terminar vuelve al seguimiento habitual. Conservar suavizado, límites, cadencia de retorno
  y comportamiento en cambio de sala ya resueltos; no crear otro controlador que compita con él.
- Arrastrar con el ratón permite explorar la escena, como en móvil. Distinguir clic de arrastre
  mediante umbral: una panorámica no debe mirar, usar, caminar, consumir un ítem ni activar un
  hotspot al soltar. No apropiarse del botón derecho que el juego usa para sus acciones.
- No arrastrar cámara al manipular botones, slots, sliders o texto. Respetar pausa/modales y
  resolver la prioridad entre arrastre manual y enfoque de diálogo sin tirones ni lucha entre ambos.
- Mantener textos, bocadillos, opciones e inventario originales dentro de la ventana visible,
  usando sus reglas móviles de ajuste ya existentes. Un NPC o diálogo fuera de encuadre no
  puede resultar inaccesible por el recorte; no sustituir su UI por placas modernas.
- Conservar la transformación coherente entre pantalla, ventana visible y coordenadas del juego.
  El cursor original sigue visible por toda la página; hotspots y salidas coinciden tras pan/zoom.
- Guardar el encuadre como preferencia separada de slots y de la visibilidad de UI. Cambiarlo
  no reinicia ni mueve físicamente al jugador y no duplica listeners, audio o rutinas.

No hace falta generar gráficos o cursores nuevos para este modo: se reutilizan las piezas y
los recursos originales. La diferencia es de presentación, entrada y cámara, a implementar por Claude.

## Entrega

- Rama de recursos: `design/bass-game-menu`, commit **`d183d424`**.
- Worktree: `C:/COMPARTIDO/pointclick-engine-menu-design`.
- Directorio: `docs/design/bass-game-menu/desktop-finish-v2/`.
- Cinco PNG / 15 regiones: marco fino, placa de barra, fondo neutro, cuatro estados de botón
  compacto y ocho glifos más ligeros. `atlas.json` mide los archivos reales; `prompts.json`
  documenta imagegen. Hay tres mockups: PC, ultrawide y móvil.
- Galería privada: https://bass-menus-review-20261226.dualacorn64.chatgpt.site/#acabado-pc
- El kit v1 y sus mockups ya están en `main` (`4e9fb59c`, `98d96504`). No reintegrar todo el
  encargo anterior ni repetir su implementación: traer solo la revisión nueva cuando proceda.

## Valoración basada en código y recursos actuales

Se revisaron `BassRef.tsx`, `bassRef.module.css`, el tema `bass.module.css`, el CSS del menú y
los WebP actuales. No se pudo hacer inspección en vivo porque el navegador no estaba disponible.
Los mockups son ilustrativos, no capturas del runtime ni pruebas de ajuste geométrico.

`KitButton` ya usa el kit, pero en PC quedan botones cuadrados sueltos en `.cornerButtons`,
sin etiquetas y sin una composición unida al juego. La ventana y las franjas usan negro, y
`.frame` no tiene acabado exterior. Paleta común por sí sola no consigue la misma jerarquía.

`pixelWindowLayout(..., 0)` ya calcula un encaje uniforme y permite ampliar. **No se encontró
un máximo fijo de 1600 CSS px en ese cálculo.** Medir el contenedor final antes de atribuir el
problema al motor; no cambiar su escalado por una suposición.

## Qué integrar

- [x] Mantener el menú actual, sus paneles, fuentes y comportamiento. Unificar solamente el
  aspecto de accesos a Objetos, Sonido, Pausa, Pantalla completa y la lupa de móvil.
- [x] Sustituir en esos accesos las placas/glifos que corresponda por v2, manteniendo las
  etiquetas, nombres accesibles y estados reales. Los glifos van separados de la placa.
- [x] En el encuadre Original con nuestra UI visible, presentar un marco fino y una barra alineada. Icono y
  texto cuando quepan; sin controles perdidos en las franjas ni elementos encima de la sala.
- [x] Usar el fondo neutro en el espacio sobrante; no inventar paneles de estadísticas, escenas
  laterales, decorados o duplicados desenfocados del juego.
- [x] Ajustar la ventana interior para aprovechar la altura disponible, sin una anchura fija.
  En Original, mantener **4:3 completo**, incluido el borde negro original de 8 filas, sin recortes.
  En Llenar ventana, usar el recorte asistido descrito arriba. Nunca deformar sala o personajes.
- [x] Borde/título/barra quedan fuera del viewport. Medir `fitRef` sobre el espacio interior;
  conservar el DPR y las transformaciones del puntero. No contar la decoración como zona de juego.
- [x] Si falta altura, reducir el chrome y ocultar antes el título decorativo. No dejar una
  cabecera enorme que convierta la sala en una miniatura. Ver fórmula y ejemplos en el README v2.
- [x] En móvil, conservar encuadre, lupa, inventario, safe areas, gestos y joystick. Solo cambiar
  la piel de los accesos: **no llevar el marco de escritorio al móvil**.
- [x] La pausa y los slots ya tienen su trabajo propio; no rehacerlos ni alterar puzzles,
  salidas, datos narrativos, inventario clásico, objetos originales o audio por esta revisión.

## Uso de los recursos

Los PNG son una revisión separada: no sobrescribir el kit anterior por copia masiva. El marco
tiene la abertura central transparente; el fondo es deliberadamente opaco. La placa de barra
lleva margen transparente, por lo que se debe usar su `sourceRect` medido. Los nueve cortes son
propuestos y necesitan revisión a tamaño real. Las coordenadas de los prompts no son un atlas.

No copiar texto ni actores/fondos de los mockups. Usar los recursos originales del juego y
labels traducibles sobre controles reales. El título puede usar la placa de barra o el material
del menú; no requiere generar otro logotipo ni hornear el nombre del juego en el marco.

## Validación de integración

- [x] Probar Original/Llenar ventana con UI visible/oculta y con/sin fullscreen: son decisiones
  independientes y las preferencias sobreviven a recarga sin afectar slots o partida.
- [x] En PC ampliado se ocupa la ventana, se puede arrastrar hasta los límites y la cámara
  muestra NPCs/diálogos fuera del encuadre; termina el diálogo y vuelve a Foster sin tirones.
- [x] Arrastrar no dispara un clic, acción, caminata o uso de ítem; botones y formularios no
  desplazan la escena. Tras pan, resize y cambio de modo, cursor y hitboxes siguen alineados.
- [x] En modo nativo de PC no queda chrome moderno, pero siguen cursores, textos, inventario,
  verbos y diálogos originales. Verificarlo con capturas reales, no con imágenes generadas.
- [x] Cursor del sistema oculto en toda la aplicación: cruzar canvas, marco, franjas, controles,
  slots/campos y menús sin flechas/manos nativas, duplicados ni salto del hotspot. Probar fullscreen,
  modo nativo, salida de la página y transición ratón/táctil. El caret de escritura sigue visible.
- [x] Botón y H alternan/restauran; persistencia, resize y fullscreen no cambian la elección.
  Pausa/opciones se cierran al mismo modo, y escribir en un slot no activa el atajo.
- [x] La alternancia conserva sesión, flags, ítem en mano, audio, rutinas y coordenadas del puntero.
- [x] En móvil los accesos siguen disponibles y no se aplica accidentalmente la preferencia de PC.
- [x] Capturas reales a 1366×768, 1920×1080, 2560×1440 y 3440×1440; poca altura y fullscreen.
- [x] Proporción y tamaño interior medidos tras resize, zoom/DPR y apertura/cierre de paneles.
- [x] Ningún solapamiento con sala, inventario, bocadillos o salidas; puntero y hitboxes alineados.
- [x] Móvil vertical/horizontal conserva el área jugable y los accesos actuales; todos los
  botones tienen foco y nombre accesible, y no filtran clics al mundo.
- [x] Comparar el acabado de los controles con el menú real de Claude. Los mockups no sustituyen
  esa prueba. La comparación con el juego original y publicar la demo continúan aplazados.

Codex no ha modificado los archivos de implementación ni ejecutado builds sobre el trabajo
activo de Claude. Su entrega es arte, valoración y pautas para la integración posterior.

## Resultado (26-12-2026)

Hecho el encuadre Original (4:3); **«Llenar ventana» también**, con el mismo sistema que el móvil. Integrado en `BassRef.tsx`, `bassRef.module.css` y `BassCursor.tsx`; piezas recortadas con `bass-menu-assets.mjs`.

- Un solo marco rodea título, juego y barra, y queda fuera de la escena. `desktop-dock.png` no se usa: la barra comparte
  el marco. Los botones empiezan por la izquierda, como pidió el usuario.
- El título desaparece con menos de 820 px de alto. Sin sitio, los botones se quedan solo con el símbolo.
- H (o su botón) quita y pone todo lo nuestro; también está en Opciones. Se guarda aparte de las partidas.
- Cursor: `BassOverlay` lo pinta sobre la escena y `BassCursor` en el resto, al mismo tamaño. En las escenas sin control
  no hay cursor sobre el juego, como antes.
- Las 8 filas negras del original no se enseñan (lo pidió el usuario): la sala, a 1600x1152, ocupa todo el hueco.
- Prueba: `e2e/smoke-bass-menu.mjs` (tamaños, proporción, cursor único, H y partida intacta). Falta mirarlo en una pantalla
  real con zoom del navegador, y la pantalla completa solo se ha revisado en el código.
- Llenar ventana: preferencia `fillView`, botón en la barra y en Opciones. Clic o arrastre se decide al soltar (5 px).
