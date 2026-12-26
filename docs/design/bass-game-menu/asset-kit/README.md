# Kit de recursos para menús y controles móviles

26-12-2026. Dirección visual aprobada por el usuario. Recursos generados con **imagegen integrado**;
la implementación en el juego se delega a Claude **después de su iteración actual**.
No se han modificado código, escenas, versiones ni servidor del juego.

## Entrega

Seis PNG con transparencia real y **33 regiones de arte**. [atlas.json](atlas.json) registra sus
medidas reales y coordenadas; [tokens.json](tokens.json) propone colores y tamaños de interacción.
Los prompts están en [prompts.json](prompts.json).

| Archivo | Contenido |
|---|---|
| [panel-frame.png](panel-frame.png) | Marco sin texto, centro transparente, con propuesta de nueve cortes |
| [button-states.png](button-states.png) | Fondo horizontal normal, seleccionado, pulsado y deshabilitado |
| [touch-button-states.png](touch-button-states.png) | Los mismos cuatro estados para botones cuadrados táctiles |
| [mobile-icons.png](mobile-icons.png) | Doce símbolos: explorar, inventario, pausa, sonido, silenciar, pantalla completa, cancelar, usar, anterior, siguiente, opciones y guardar |
| [option-controls.png](option-controls.png) | Track/relleno/thumb de slider, toggle apagado/encendido, checkbox y fondo de foco |
| [joystick-parts.png](joystick-parts.png) | Base y palanca separadas, en normal y activo |

Vistas de composición con estos criterios:
[Explorar en vertical](../07-mobile-hover.png) y [objetos en horizontal](../08-mobile-inventory.png).
Son mockups de referencia, no capturas del juego funcionando ni comparaciones con el original.

## Uso del atlas

- Coordenadas en píxeles de los PNG originales, origen arriba a la izquierda. `sourceRect` identifica
  la región de muestreo; `alphaBounds` describe el contenido y `cellRect` su zona de análisis.
- Se pueden usar UVs o recortes visuales por CSS/canvas. No es obligatorio crear un PNG por pieza.
- **No dividir los botones horizontales en cuatro filas iguales.** El generador no respetó esa rejilla
  exactamente: el primer botón cruza el límite teórico de 256 px. El manifiesto usa filas medidas.
- Los tamaños de los distintos PNG varían. No asumir 1024 px ni tomar coordenadas del prompt como
  medidas finales. El manifiesto deriva de los archivos reales y se ha comprobado contra sus bordes.
- Los símbolos se mantienen proporcionales. Los botones/marcos pueden usar cortes de bordes para
  adaptarse al texto. Los insets de nueve cortes son una propuesta a revisar en el tamaño real de UI.
- El centro del marco está vacío: poner el relleno del panel con un color o material separado.
- `focus-plate` es un fondo seleccionado con interior; no es un anillo hueco. Para foco de teclado,
  usar también un contorno real independiente de la imagen.
- Los PNG pueden contener bordes semitransparentes y un halo suave. Se ha comprobado que tienen
  alfa y píxeles totalmente transparentes; no se ha aplicado recorte, reescalado ni edición de imagen
  por código. No confundir la previsualización sobre negro con un fondo negro incrustado.
- No hay texto incrustado en los recursos funcionales. Etiquetas, nombres y porcentajes deben ser
  elementos reales y traducibles. El aspecto pulsado/deshabilitado también debe reflejar estado real.

## Móvil: qué se conserva y qué se viste

Se conserva la base actual de `BassRef.tsx`, `bassUi.tsx` y `useTouchMouseButtons`:

- **Objetos**: abre/cierra el inventario existente. La bolsa es el símbolo estable de acceso; el
  objeto seleccionado se representa con su icono original y puede mostrarse además en un chip.
- **Explorar**: lupa con estado activo ámbar; tocar apunta y muestra el nombre sin ejecutar acciones.
  Arrastrar sigue permitiendo explorar la cámara. No convertir la lupa en un verbo de acción.
- **Sonido**: conservar el acceso rápido que ya existe, con icono y nombre accesible de silenciar/activar.
- **Pausa**: nuevo acceso al menú de partida aprobado, independiente de la barra de objetos.
- **Cancelar objeto**: X visible mientras se lleva un ítem; solo suelta/cancela el ítem de la mano,
  no lo elimina del inventario, no cierra el juego ni consume el objeto.
- **Pantalla completa**: conservar su acción actual y situarla lejos del chip y de los gestos del sistema.
- **Joystick**: cambiar su piel con base/thumb separados sin reinventar la entrada, zona muerta,
  arrastre, posición ni movimiento que ya están resueltos.

Las imágenes ilustran una fila superior de cuatro controles: objetos, explorar, sonido y pausa.
Adaptar el espaciado a las zonas seguras. Objetivo inicial: 48 px CSS por control, icono 28 px,
8 px de separación; comprobarlo en pantallas pequeñas y con texto ampliado.

La lupa activa no debe bloquear sus propios botones ni los controles del inventario. Ningún toque
sobre una capa de UI debe filtrarse al mundo. Mostrar la pista de explorar solo cuando sea útil;
no dejar una instrucción grande tapando permanentemente la escena o un bocadillo.
La semántica de seleccionar y usar objetos debe conservar la lógica actual, con estado visible claro.

## Implementación posterior y procedencia

Claude debe revisar primero el `main` actualizado y reutilizar las APIs existentes. Los datos,
iconos de inventario, personajes, fuente y fondos originales permanecen en la demo. Este kit
no sustituye objetos o actores con arte nuevo ni añade puzles o mecánicas.
Las miniaturas de partidas se capturarán del estado real, no se tomarán de estos mockups.
Los recursos originales conservan sus atribuciones; el kit nuevo toma como referencia el diseño
aprobado y no incluye música o voces generadas.

Ver la tarea pendiente en `docs/handoff/bass-menus-mobile-2026-12-26.md` de `main` para el alcance
funcional, pruebas y orden de implementación. Preparar e integrar localmente está autorizado;
la publicación de la demo sigue aplazada.
