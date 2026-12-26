# Para Claude: marco de PC y controles coherentes con el menú

Petición del usuario, 26-12-2026: el menú implementado gusta; los botones periféricos no parecen
de la misma familia y las franjas de escritorio dejan el juego con aspecto poco acabado.
**Codex solo valora y prepara recursos. La integración corresponde a Claude.**
Conservar los avances actuales y cerrar su iteración antes de aplicar esta revisión visual.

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

- [ ] Capturas reales a 1366×768, 1920×1080, 2560×1440 y 3440×1440; poca altura y fullscreen.
- [ ] Proporción y tamaño interior medidos tras resize, zoom/DPR y apertura/cierre de paneles.
- [ ] Ningún solapamiento con sala, inventario, bocadillos o salidas; puntero y hitboxes alineados.
- [ ] Móvil vertical/horizontal conserva el área jugable y los accesos actuales; todos los
  botones tienen foco y nombre accesible, y no filtran clics al mundo.
- [ ] Comparar el acabado de los controles con el menú real de Claude. Los mockups no sustituyen
  esa prueba. La comparación con el juego original y publicar la demo continúan aplazados.

Codex no ha modificado los archivos de implementación ni ejecutado builds sobre el trabajo
activo de Claude. Su entrega es arte, valoración y pautas para la integración posterior.
