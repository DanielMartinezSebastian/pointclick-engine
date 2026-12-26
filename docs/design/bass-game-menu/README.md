# Propuesta visual: menús de BASS

26-12-2026. **Mockups para evaluar; no hay implementación ni cambios de código.**
Rama `design/bass-game-menu`, worktree `C:/COMPARTIDO/pointclick-engine-menu-design`.
La rama y el servidor de la sesión de Claude se mantienen intactos.

## Aprobación y siguiente entrega

El usuario aprobó esta dirección visual el 26-12-2026 y autorizó su implementación por Claude al
terminar su iteración actual. Se añadió el [kit de recursos](asset-kit/README.md): seis PNG con
transparencia, 33 regiones, coordenadas y tokens, más dos vistas de los controles móviles.
La [galería privada](https://bass-menus-review-20261226.dualacorn64.chatgpt.site) permite evaluar
las imágenes desde el teléfono. Esta rama sigue sin modificar código del juego.

## Pantallas

| Mockup | Qué permite evaluar |
|---|---|
| [01 · Menú principal](01-menu-principal.png) | Continuar, nueva partida, cargar, opciones, créditos y acceso al proyecto |
| [02 · Partidas](02-partidas-slots.png) | Seis slots, pestañas guardar/cargar, nombre editable, miniatura y metadatos |
| [03 · Opciones](03-opciones.png) | Volumen general/música/efectos/voces, textos, voces, subtítulos y tamaño del texto |
| [04 · Pausa y confirmación](04-pausa-confirmacion.png) | Reanudar, guardar/cargar y volver al inicio con protección del progreso |
| [05 · Créditos](05-creditos.png) | Juego original y autor del motor/adaptación; enlace al proyecto |
| [06 · Slots en móvil](06-slots-movil.png) | Lista en una columna, selección y controles táctiles |
| [07 · Explorar en móvil](07-mobile-hover.png) | Lupa activa, identificación sin actuar, sonido y pausa |
| [08 · Inventario táctil](08-mobile-inventory.png) | Barra de objetos, selección y cancelación del objeto en mano |

## Dirección visual

Terminal industrial sobrio: grafito, acero envejecido, texto marfil, selección ámbar y etiquetas
verde azulado apagado. Paneles rectangulares con esquinas recortadas, biseles de pocos píxeles
y decoración contenida. Fondos originales oscurecidos, espaciado y jerarquía más legibles.
El menú se siente parte del mundo de BASS, con una composición más cómoda en pantallas actuales.

Se propone reutilizar los fondos, sprites y gráficos disponibles del juego; los marcos, botones,
sliders y pequeños iconos de interfaz se diseñan de nuevo con una misma familia visual.
Las imágenes son composiciones de imagegen basadas en referencias: pueden reinterpretar detalles.
No son capturas funcionales ni garantizan la conservación exacta de cada píxel original.
Al implementar se usarán los recursos originales directamente y miniaturas reales de la partida.

## Flujo propuesto

- Inicio: Continuar recupera el último slot válido. Sin partidas guardadas, Nueva partida es
  la acción principal y Continuar se oculta o deshabilita con explicación.
- Nueva partida no borra slots. Si ya hay una sesión activa sin guardar, pide confirmación.
- Pausa: Reanudar, Guardar, Cargar, Opciones, Créditos y Menú principal. Al cerrar un subpanel
  se vuelve al origen: inicio o pausa, según desde dónde se abrió.
- Guardar: elegir uno de seis slots manuales, escribir un nombre y confirmar. Sobrescribir un
  slot ocupado exige confirmación; un slot vacío no. Mostrar éxito solo después de persistir.
- Cargar: misma lista y selección, sin editar el nombre ni permitir cargar slots vacíos.
  Durante una sesión, avisar si la carga descarta progreso no guardado.
- Volver al inicio: Guardar y volver abre los slots y sale solo tras guardar correctamente;
  Volver sin guardar requiere elección explícita; Cancelar conserva la sesión.
- Opciones: cambios de sonido inmediatos y preferencias persistentes. Ajustes separados de las
  partidas: cargar un slot no debería restaurar un volumen o idioma anterior.
- Créditos: volver al origen sin reiniciar la sesión. El enlace al proyecto abre otra pestaña.

## Guardado local: expectativas del diseño

Inicialmente las partidas y preferencias residen en localStorage, separadas por juego y versión.
Cada slot presenta nombre, escena, fecha/hora, tiempo jugado y miniatura pequeña; sus valores en
los mockups son ejemplos, no partidas existentes. Seis slots es la propuesta inicial, configurable.

El texto visible es «Guardado en este navegador». No se promete nube o sincronización entre equipos.
La miniatura debe tener un tamaño acotado y el guardado debe manejar falta de espacio, datos
corruptos e incompatibilidad sin destruir el último slot válido. Exportar/importar copias puede
valorarse más adelante; no forma parte del alcance visual inicial.

La restauración debe recuperar el estado narrativo y las rutinas necesarias usando las APIs
actuales del motor, no limitarse a cambiar de fondo. Al implementar habrá que contrastar el
snapshot y la reconstrucción de NPCs/guiones con el `main` final de Claude.

Abrir pausa debe congelar realmente la aventura, incluidas las rutinas de fondo, persecuciones
y movimiento. Un overlay o pausar un guion al acabar su acción no basta. Mantener el estado de
la sesión al entrar/salir de los menús y evitar que el clic de cierre llegue al mundo del juego.
Estas son condiciones de comportamiento para la implementación futura, no funciones añadidas aquí.

## Sonido e idiomas

- Volumen general, música, efectos y voces; silenciar todo y probar sonido.
- Idioma de textos separado de idioma de voces; solo ofrecer traducciones y audio disponibles.
- Español, English y Français ilustran el selector, no certifican contenido completo en esos idiomas.
- Subtítulos y dos tamaños de texto, con soporte de acentos y caracteres de cada idioma.
- Teclado, ratón y táctil: foco visible, navegación ordenada, botones táctiles amplios y safe areas.

## Créditos y enlace

Juego original: **Beneath a Steel Sky / Revolution Software**, en colaboración con **Dave Gibbons**.
El botón de créditos originales debe mostrar los créditos completos del juego, conservando las
atribuciones existentes. El resumen de este mockup no sustituye al listado original completo.

Motor y adaptación web: **Point & Click Game Engine**, creado por **Daniel Martínez Sebastián**.
Destino de «Ver proyecto en GitHub»:
[DanielMartinezSebastian/pointclick-engine](https://github.com/DanielMartinezSebastian/pointclick-engine).
El diseño mantiene las autorías diferenciadas y no atribuye la creación del juego original al autor del motor.

## Recursos de referencia y piezas por preparar

Referencias locales, relativas a la raíz del proyecto:

- `apps/web-demo/public/assets/demos/bass-opening/rooms/s0.png`: fábrica del inicio y fondo del menú.
- `apps/web-demo/public/assets/demos/bass-full/s4.png`: taller para pausa/opciones.
- `apps/web-demo/public/assets/demos/bass-ref/foster/foster_0001.png`: Foster.
- `apps/web-demo/public/assets/demos/bass-ref/actors/joey/down_001.png`: Joey.
- `apps/web-demo/public/assets/demos/bass-opening/intro/screen-01.png`: logotipo original de Revolution.

Piezas nuevas para preparar **tras aprobar la dirección visual**:

- Marco escalable de panel y textura de metal discreta; reutilizable en todas las pantallas.
- Botones normal, foco/hover, pulsado y deshabilitado; pestañas, campos, sliders y toggles.
- Iconos coherentes para guardar, cargar, audio, idioma, cerrar, aviso y enlace externo.
- Tipografía de interfaz legible y compatible con los idiomas, conservando el carácter del juego.
- Captura de miniatura real y adaptación del layout a escritorio/móvil.

Los mockups completos no deben convertirse en imágenes de fondo con botones invisibles encima:
la interfaz final tendrá controles y texto reales, traducibles y accesibles. Se preservarán las
licencias y atribuciones de los recursos originales.

## Ajustes finos que resolver al convertir el concepto en interfaz

- En escritorio, presentar Sonido e Idioma como secciones simultáneas; la imagen muestra ambas
  para evaluación. Reservar pestañas reales para móvil, donde solo se ve una sección cada vez.
- En créditos, retirar la frase explicativa «Juego original y motor acreditados por separado»;
  la disposición ya lo comunica. Es una aclaración del mockup, no texto necesario del producto.
- Esc cancela primero la confirmación superior; otro Esc cierra pausa. No descartar ni reanudar
  directamente desde una confirmación. Ajustar el pie del mockup de pausa a esa jerarquía.
- Nombres largos de slots, acentos, tamaños reducidos y porcentajes de sliders deben revisarse
  con controles reales. La proporción móvil es una referencia, no un test de accesibilidad.

## Generación

Se usó la herramienta integrada **imagegen**, sin CLI/API externa. Los prompts y referencias
están registrados en [prompts.json](prompts.json). Se conservan las imágenes originales generadas
y se han copiado estos seis resultados a la rama del proyecto. No se modificaron assets originales,
paquetes, escenas, servidor, versiones, guardado ni comportamiento del juego. No se ha desplegado.

## Revisión de coherencia y acabado en PC

El usuario conserva el menú implementado por Claude y pide unificar sus controles y dar un
marco al juego en escritorio. La [propuesta v2](desktop-finish-v2/README.md) prepara cinco PNG,
15 regiones y tres mockups, con límites para conservar el viewport y los gráficos originales.
Es una preparación de assets para Claude; no una implementación ni un reemplazo del menú aprobado.
