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
  el espacio interior liberado, conservar 4:3 y reajustar puntero/hitboxes sin alterar la partida.
- Guardar la preferencia de presentación separada de los slots. El atajo no actúa en campos
  de texto, editores, menús/modales ni con modificadores o repetición de tecla.
- En móvil, por ahora, nuestra capa de ayuda se mantiene: inventario, explorar, pausa y demás
  accesos táctiles necesarios. No ofrecer allí una ocultación total que deje al usuario sin controles.

«Nativa» describe aquí la presentación del juego sin nuestra capa permanente. No promete una
resolución física fija ni justifica deformar o recortar la imagen. Se conserva el escalado fiel
necesario para ver el juego en un navegador moderno. El modo inicial puede conservar el actual;
lo imprescindible es que el usuario pueda elegir y recuperar su preferencia.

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

- [ ] Mantener el menú actual, sus paneles, fuentes y comportamiento. Unificar solamente el
  aspecto de accesos a Objetos, Sonido, Pausa, Pantalla completa y la lupa de móvil.
- [ ] Sustituir en esos accesos las placas/glifos que corresponda por v2, manteniendo las
  etiquetas, nombres accesibles y estados reales. Los glifos van separados de la placa.
- [ ] En escritorio, presentar un marco exterior fino y una barra alineada con él. Icono y
  texto cuando quepan; sin controles perdidos en las franjas ni elementos encima de la sala.
- [ ] Usar el fondo neutro en el espacio sobrante; no inventar paneles de estadísticas, escenas
  laterales, decorados o duplicados desenfocados del juego.
- [ ] Ajustar la ventana interior para aprovechar la altura disponible, sin una anchura fija.
  Mantener **4:3 completo**, incluido el borde negro original de 8 filas; nunca ensancharlo a
  16:9/21:9 ni recortar salidas. Sala y personajes no cambian de proporción.
- [ ] Borde/título/barra quedan fuera del viewport. Medir `fitRef` sobre el espacio interior;
  conservar el DPR y las transformaciones del puntero. No contar la decoración como zona de juego.
- [ ] Si falta altura, reducir el chrome y ocultar antes el título decorativo. No dejar una
  cabecera enorme que convierta la sala en una miniatura. Ver fórmula y ejemplos en el README v2.
- [ ] En móvil, conservar encuadre, lupa, inventario, safe areas, gestos y joystick. Solo cambiar
  la piel de los accesos: **no llevar el marco de escritorio al móvil**.
- [ ] La pausa y los slots ya tienen su trabajo propio; no rehacerlos ni alterar puzzles,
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

- [ ] En modo nativo de PC no queda chrome moderno, pero siguen cursores, textos, inventario,
  verbos y diálogos originales. Verificarlo con capturas reales, no con imágenes generadas.
- [ ] Cursor del sistema oculto en toda la aplicación: cruzar canvas, marco, franjas, controles,
  slots/campos y menús sin flechas/manos nativas, duplicados ni salto del hotspot. Probar fullscreen,
  modo nativo, salida de la página y transición ratón/táctil. El caret de escritura sigue visible.
- [ ] Botón y H alternan/restauran; persistencia, resize y fullscreen no cambian la elección.
  Pausa/opciones se cierran al mismo modo, y escribir en un slot no activa el atajo.
- [ ] La alternancia conserva sesión, flags, ítem en mano, audio, rutinas y coordenadas del puntero.
- [ ] En móvil los accesos siguen disponibles y no se aplica accidentalmente la preferencia de PC.
- [ ] Capturas reales a 1366×768, 1920×1080, 2560×1440 y 3440×1440; poca altura y fullscreen.
- [ ] Proporción y tamaño interior medidos tras resize, zoom/DPR y apertura/cierre de paneles.
- [ ] Ningún solapamiento con sala, inventario, bocadillos o salidas; puntero y hitboxes alineados.
- [ ] Móvil vertical/horizontal conserva el área jugable y los accesos actuales; todos los
  botones tienen foco y nombre accesible, y no filtran clics al mundo.
- [ ] Comparar el acabado de los controles con el menú real de Claude. Los mockups no sustituyen
  esa prueba. La comparación con el juego original y publicar la demo continúan aplazados.

Codex no ha modificado los archivos de implementación ni ejecutado builds sobre el trabajo
activo de Claude. Su entrega es arte, valoración y pautas para la integración posterior.
