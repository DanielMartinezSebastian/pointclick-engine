# Ajustes móviles: controles abajo a la derecha y zoom de cámara

Peticiones adicionales del usuario, 26-12-2026. **Afectan a la disposición y cámara móvil**, no a
la alineación de la barra de PC ni a los slots. Se registran por separado para
preservar la tarea anterior que Claude está cerrando y sus comprobaciones ya realizadas.

- [x] Mover nuestros botones de objetos, explorar/lupa, sonido y pausa de arriba a la **zona
  inferior, alineados a la derecha**. Retirar el grupo superior; no dejar copias en ambos sitios.
- [x] Respetar safe areas y las áreas reales del joystick, objeto en mano/cancelar y fullscreen.
  Si el joystick ocupa esa esquina, situar el grupo por encima o junto a su área reservada,
  conservando alineación derecha y separación suficiente. No superponer controles o hitboxes.
- [x] Una pista moderna de Explorar, si hace falta, es breve y acompaña al grupo. No mantener
  mensajes modernos arriba cortando la conversación.
- [x] No mover, sustituir ni rediseñar los bocadillos, textos o barra de objetos originales por
  esta petición: solo se recolocan nuestros accesos auxiliares.
- [x] Comprobar vertical y horizontal, pantallas pequeñas y diferentes posiciones de diálogo:
  texto completo, controles accesibles y sin bloquear joystick, salidas, ítems o gestos del sistema.
- [x] Mantener estilos/estados, gestos y comportamiento actual; no se necesitan assets nuevos.

## Pellizco para acercar y alejar la cámara del juego

- [x] Permitir zoom con dos dedos sobre la superficie de juego: **cambia la cámara/vista del
  juego, no el zoom de la página del navegador**. Escala uniforme, sin deformar el arte.
- [x] Anclar el zoom al centro del gesto y permitir desplazar la vista mientras se pellizca.
  Aplicar límites de escala y posición para no salir de la escena ni perder la posibilidad de
  volver a una vista general útil. Los límites deben revisarse a tamaño real en móvil.
- [x] Reutilizar el sistema móvil de ventana, seguimiento, arrastre y enfoque de interlocutores.
  Conservar el zoom elegido al seguir un diálogo y al retornar a Foster, sin reiniciarlo a cada línea.
- [x] Un pellizco no emite mirar, usar, caminar, consumir objetos, pulsación larga ni clic derecho
  al empezar o terminar. Resolver **antes de emitir eventos** el conflicto con el gesto actual de
  segundo dedo que puede simular botón derecho. No intentar deshacer una acción ya disparada.
- [x] Al entrar el segundo dedo, cancelar candidatos a clic/pulsación larga y coordinar el arrastre
  de un dedo. Pasar de uno a dos dedos y volver no debe provocar saltos ni clics residuales.
- [x] Capturar el gesto solo en la zona de juego, no sobre nuestros botones, joystick, campos,
  menús o sliders. No desactivar globalmente el zoom/accesibilidad del navegador.
- [x] Mantener textos, bocadillos, inventario y cursor originales y sus reglas de ajuste al área
  visible. Nuestra botonera conserva su tamaño táctil y posición, no crece o mengua con la escena.
- [x] Tras zoom y pan, actualizar de forma coherente la transformación del puntero, los hotspots
  y la posición visible del diálogo. No mover físicamente actores o datos de navegación.
- [x] Comprobar acercar/alejar y desplazar, diálogo fuera de encuadre, cambio de sala, pausa,
  rotación de pantalla y gesto con un objeto seleccionado. Sin duplicar listeners o cambiar slots.

La posición superior de los mockups previos queda superada. El zoom es una capacidad de cámara,
no necesita gráficos nuevos. No rehacer por ello menús o funciones de PC ya resueltas;
reutilizar lo existente y extender solo lo necesario. Codex no modifica implementación.

## Resultado (26-12-2026)

- **El usuario cambió la posición**: abajo a la izquierda, junto a pantalla completa, para no estorbar al joystick. Objetos y
  Explorar, los más usados, grandes y abajo; sonido, pausa y pantalla completa, más pequeños encima.
- Pellizco: `onPinch` de `useTouchMouseButtons` y `pixelWindowZoom`. De la sala entera a tres veces la vista normal. Dos
  dedos que se levantan sin moverse siguen siendo «usar».
- Prueba: `e2e/smoke-bass-menu.mjs`, en vertical y apaisado (emulado; falta un teléfono real).
