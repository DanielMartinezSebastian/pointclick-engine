# Claude: añadir seis presentaciones temáticas al lab de monitores

Petición explícita del usuario, 28-12-2026: «crea más y alguno que sea algo más
temático de cada juego, varias pruebas y dile a Claude que lo añada al lab».
La incorporación al lab está autorizada; no necesita otra aprobación de diseño.
Son variantes para comparar, no una orden de cambiar los valores por defecto de las demos.

## Entrega

Galería privada para revisar todas las opciones:
https://queen-menus-review-20261227.dualacorn64.chatgpt.site/renderer-presentation-layouts/review.html

Seis imágenes nuevas con imagegen, originales y decorativas. Están en
`docs/design/renderer-presentation-layouts/`; las medidas y nombres están en
`layouts.json`, y los prompts en `thematic-prompts.json`.

| ID del recurso | Nombre | Tema |
|---|---|---|
| `bass-foundry-real` | BASS · Terminal industrial | Acero, ciudad fabril, luz ámbar; realista |
| `bass-workshop-pixel` | BASS · Taller de reciclaje | Terminal y herramientas; pixel art |
| `bass-skyline-pixel` | BASS · Ciudad elevada | Torres y pasarelas; pixel art |
| `queen-expedition-real` | Queen · Mesa de expedición | Madera, brújula, selva; realista |
| `queen-temple-pixel` | Queen · Templo en la selva | Piedra violácea, musgo, luz cálida; pixel art |
| `queen-cockpit-real` | Queen · Cabina del aviador | Instrumentos, latón, cuero; realista |

No son escenas, objetos ni interfaces oficiales del juego. No reemplazan el panel,
diario, cursor, inventario o texto originales. La fila única de acciones de Queen
en móvil se mantiene. Las seis nuevas imágenes son fondos opacos con pantalla negra;
se usa la misma composición de `MonitorScene`, con el juego encima.

## Integrar en lo existente

Ya existe `/lab/monitors`, con `MonitorsLab.tsx`, selección de juego, encaje de imagen,
ambiente, controles de tubo y «Jugar con este monitor». No crear otro lab ni rehacer
el prototipo de tubo. El CRT del lab se aplica a una captura, no a una partida real.

1. Añadir los seis recursos al catálogo de
   `apps/web-demo/app/components/monitor/monitors.ts`, usando el mismo directorio
   público y procedimiento de entrega que los cuatro monitores anteriores. Preservar
   los IDs ya guardados y el fallback a `simple`. Las IDs propuestas pueden conservarse
   para evitar confusión entre la galería y el lab.
2. Copiar `screenRect` como `[x,y,width,height]`; no usar el rectángulo pedido en el
   prompt. Las medidas del manifiesto se obtienen del PNG realmente generado. Verificar
   el encaje final con ambas capturas, imagen entera y varios niveles de ambiente.
   Si cambia la resolución al exportar, escalar también las coordenadas.
3. Marcar `pixel: true` solo en las tres variantes de pixel art y completar los nombres
   en los idiomas que ya admite el catálogo, con el fallback actual. «Tema BASS/Queen»
   es una recomendación visual: permitir usar cualquiera con ambos juegos.
4. El lab ya recorre `MONITORS`, así que aprovechar esa enumeración. Con diez opciones,
   revisar tamaño del selector y agrupación General / BASS / Queen, sin crear una gran
   fila horizontal ni perder los controles del lab. Se puede filtrar, pero mantener
   accesibles todas las variantes.
   Evitar descargar todos los PNG de resolución completa para pintar los selectores:
   reutilizar el mecanismo de assets del catálogo y cargar el ambiente elegido cuando
   haga falta. Los originales nuevos suman 9,19 MB; no añadirlos al bundle JavaScript.
5. Mantener el encaje guardado por pareja monitor/juego, controles de tamaño y posición,
   botones Entero/Sin bandas y presets del tubo. No sobrescribir ajustes anteriores.
6. Comprobar «Jugar con este monitor»: si añadir al catálogo compartido lo expone también
   en las demos, debe seguir siendo una elección voluntaria. No cambiar el monitor
   actual del usuario, ni las reglas de móvil, modo nativo o llenar ventana.

## Validación pendiente de Claude

Comprobar seis assets sin errores de carga, selección de las diez variantes, encaje
de BASS (192 filas) y Queen (202), transparencia/bandas, controles del tubo y regreso
a los juegos. No recortar interfaz nativa para hacerla caber. Si el marco exige una
perspectiva no corregible con un rectángulo plano, dejarlo como estudio en el lab.

Esta entrega prepara arte, galería y documentación. No edita los componentes de
Claude ni incluye validación del lab en navegador. La tarea queda registrada en el
repositorio; no se ha enviado un mensaje externo ni interrumpido la sesión de Claude.
