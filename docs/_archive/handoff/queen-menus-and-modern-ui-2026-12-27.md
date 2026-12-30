# Queen: menús y presentación moderna

**Actualización 28-12:** parte de estas tareas ya está implementada por Claude. Para
el acabado pendiente y los recursos nuevos, leer primero
[la revisión del 28-12](queen-ui-assets-review-2026-12-28.md). Respetar la fila única
de acciones en móvil acordada posteriormente; prevalece sobre la lámina inicial.

Revisión de diseño del 27-12-2026 para continuar con Claude. Petición: aplicar a
`/demos/queen` el criterio de BASS, conservando las funciones y gráficos originales.
Este documento propone trabajo; no acredita funcionalidades nuevas implementadas.
No modifica los archivos de la demo ni el trabajo en curso de Claude.

## Aprobación y siguiente acción

**El usuario ha aprobado el diseño el 27-12-2026**, después de revisar la galería:
https://queen-menus-review-20261227.dualacorn64.chatgpt.site

Claude: al finalizar el trabajo que tengas en curso, revisar el estado actualizado
de Queen e implementar este diseño y las tareas siguientes reutilizando lo ya hecho.
No hace falta volver a pedir aprobación de esta dirección visual. La aprobación
no convierte la lámina en un asset original ni acredita que las funciones propuestas
ya estén implementadas. Mantener los recursos y controles nativos, y resolver la
integración del diario sin perder partidas. La publicación de la demo queda para
otro momento; esta aprobación corresponde al diseño y su implementación.

## Resultado de la revisión

Queen **sí tiene interfaz propia**: ocho verbos, inventario, línea de órdenes,
conversaciones y un diario (`JOURNAL`) para gestionar partidas y otras opciones.
La referencia local `C:/COMPARTIDO/queen-ref-local/src/journal.cpp` carga la sala
`journal`, las imágenes `journal.BBK` y ejecuta guardar/cargar. El diario no se
debe redibujar con IA ni sustituir permanentemente por un menú inspirado en BASS.
Su port está pendiente según `queen-port-study.md`.

La demo ya ofrece lo siguiente; reutilizarlo:

| Capacidad actual | Referencia |
|---|---|
| Inicio, continuar, nueva partida, pausa, volver al inicio y confirmaciones | `apps/web-demo/app/demos/queen/Queen.tsx` |
| Seis slots manuales y autoguardado local | `apps/web-demo/app/demos/queen/saves.ts` |
| Componentes compartidos de menú y slots | `apps/web-demo/app/components/game-menu/GameMenu.tsx` |
| Texto español/inglés y controles separados de voz, música, efectos y silencio | `Queen.tsx`, `strings.ts`, `language.ts` |
| Logo, panel y objetos originales; texto de mapa de bits | `queen.module.css`, `GameScreen.tsx`, `GameText.tsx` |
| Cámara para salas anchas, seguimiento y arrastre táctil | `GameScreen.tsx`, `createPixelCamera` |
| Información del juego y enlace al readme | Panel «Acerca de» en `Queen.tsx` |

Los datos de guardado usan `pointclick-queen:v1:`. Mantener compatibilidad y no
mezclar partidas con BASS. La traducción es de texto; no anunciar voces españolas.
No confundir que exista un panel de créditos con que incluya ya la autoría del motor.

## Dirección visual

Conservar la base actual: gris piedra y azul violáceo del panel nativo, fondo oscuro,
selección ámbar y texto claro. La demo ya tiene variables `--menu-*` e imágenes SVG
de biseles: ajustar ese tema compartido, sin crear otro sistema de menús ni importar
las texturas industriales de BASS.

El logo se reutiliza desde los datos originales. Fondos originales con oscurecido
solo en portada o menús abiertos. Las etiquetas nuevas deben ser texto real, con
traducciones y accesibilidad; no texto incrustado en PNG. Los controles geométricos
pueden reutilizar los SVG existentes: no necesitan un atlas nuevo generado con IA.

El mockup en `../design/queen-game-menu/proposal.png` es una **propuesta conceptual**,
no una captura ni un recurso de juego. Su dirección visual está aprobada; falta implementarla.
Sus dibujos y tipografía no reemplazan ningún asset original. No usarlo como atlas.

## Trabajo propuesto, en orden

1. **Diario original.** Revisar sus datos, zonas, teclas y opciones. Portar su pantalla
   y comportamiento con los recursos originales. Conectarlo al guardado existente
   mediante una adaptación explícita: la referencia contempla más entradas que las
   seis de la demo. Resolver ese mapeo sin perder partidas ni presentar ranuras falsas.
   Mantener acceso a las ayudas del navegador y al menú moderno como capa opcional.
2. **Completar créditos.** Conservar autores y avisos originales; añadir un bloque
   separado para el port y «Pointclick Engine — Daniel Martínez Sebastián», con
   `https://github.com/DanielMartinezSebastian/pointclick-engine`. Conservar el readme
   y aviso de versión modificada. No atribuir el juego original al autor del motor.
3. **Unificar controles auxiliares.** Aplicar el mismo bisel y estados que el menú a
   pausa, ayuda de nombres y saltar escena. Eliminar glifos emoji como acabado final.
   En móvil situar nuestros botones abajo a la derecha, en una franja reservada con
   safe-area; no encima de diálogos, respuestas, inventario o verbos originales.
   Queen ya tiene inventario visible: no añadir un segundo inventario como el de BASS.
4. **Presentación de escritorio.** Marco discreto exterior a toda la interfaz nativa;
   mantener proporción del píxel, sin estirar la imagen. La demo calcula 150 filas de
   sala + 12 de orden + 40 de panel; verificar las medidas con los datos antes de cambiar
   geometría. Las escenas de pantalla completa usan otra composición. No enmarcar
   solo la sala y dejar fuera el panel de verbos.
5. **Modo nativo.** Botón y tecla reversible propuesta `H` para ocultar únicamente
   nuestra capa de presentación. Comprobar conflictos: los verbos ya usan O/C/M/G/L/P/T/U.
   Permanecen panel, textos, cursor, inventario y respuestas originales. Mantener una
   vía de pausa y regreso a los ajustes. Preferencia separada de las partidas.
6. **Cursor original en PC.** Actualmente `.touch` declara `cursor: crosshair` y los
   botones usan `pointer`: falta verificar y extraer el cursor nativo. Reutilizar ese
   recurso, nunca uno generado. Ocultar cursor del sistema dentro de toda la página
   del juego, incluidos márgenes y menús, y dibujar el original con hotspot correcto
   en una capa sin captura de eventos. Ocultar nuestra UI no debe quitar el cursor.
   No afecta a la barra del navegador ni al resto del sistema.
7. **Llenar ventana y gestos.** Como alternativa a «Original», ampliar uniformemente
   la sala con cámara asistida, arrastre y seguimiento del jugador/diálogo. Mantener
   accesibles el panel nativo y las respuestas en su zona fija. Reutilizar las ayudas
   de cámara existentes; considerar salas de 640 px y escenas de pantalla completa.
   En móvil añadir pellizco con anclaje en el punto medio y límites de zoom; combinarlo
   con pan. El código leído maneja un solo dedo: arrastre no equivale a soporte pinch.
   Un gesto no debe caminar, usar objetos, saltar frases ni activar botones al terminar.
   Excluir de los gestos los menús, verbos, inventario y controles auxiliares.

## Validación de la implementación futura

- Guardar/cargar los seis slots y el auto, cancelar sobrescritura, recargar navegador,
  tratar datos corruptos y localStorage no disponible. Validar también la adaptación
  del diario, si añade entradas. Guardar durante una secuencia sigue bloqueado.
- Cambiar idioma y audio desde inicio y pausa; verificar créditos y navegación por
  teclado/foco. Al cerrar un menú recuperar el juego y audio sin avanzar su lógica
  mientras estaba pausado.
- Probar PC con UI visible/oculta y cámara original/ampliada, cursor por todo el área
  del juego, y retorno a presentación original sin perder selección ni partida.
- Probar móvil vertical/horizontal, safe-area, conversaciones largas, panel completo,
  pellizco, arrastre, segundo dedo, cancelación y ausencia de acciones involuntarias.
- Verificar sala ancha, sala normal, cinemática y cambio de traje. No afirmar fidelidad
  visual al original sin esa revisión; la comparación visual completa queda para después.

## Límites de esta entrega

Revisión de código, datos gráficos locales y referencia local del diario. No se ha
hecho una partida manual ni una validación de navegador en esta entrega. No se ha
publicado la demo ni cambiado el motor, renderer o implementación de Queen.
Los cambios concurrentes de Claude quedan fuera de esta entrega.
