# Pendiente para Claude: menús del juego y controles móviles

Petición y aprobación del usuario: **26-12-2026**. Ejecutar **cuando termine la iteración actual**,
sin detenerla ni sustituir sus cambios en curso. El usuario ha aprobado la dirección visual y
autoriza la implementación local posterior; no hace falta volver a pedir permiso para comenzarla.
La publicación de la demo sigue aplazada y publicar paquetes/push conserva su autorización separada.

## Estado y recursos disponibles

- Diseño aprobado: rama `design/bass-game-menu`, commit `8ea6a49d`.
- Kit y controles móviles: misma rama, commit `9b5c0cd8`.
- Worktree: `C:/COMPARTIDO/pointclick-engine-menu-design`.
- Mockups: `docs/design/bass-game-menu/01-menu-principal.png` a `08-mobile-inventory.png`.
- Kit: `docs/design/bass-game-menu/asset-kit/`; seis PNG con alfa y **33 regiones de arte**.
- `atlas.json`: coordenadas medidas de las piezas; `tokens.json`: colores/tamaños propuestos;
  `README.md`: uso y comportamiento; `prompts.json`: prompts de imagegen.
- Galería privada del usuario: https://bass-menus-review-20261226.dualacorn64.chatgpt.site

Codex solo ha generado recursos, mockups y documentación. No hay código de menús implementado.
El motor 0.7.0 ya está preparado en el `main` actual; no repetir la tarea de release que figura
como terminada en el registro general ni restaurar archivos del antiguo candidato sobre `main`.

## Orden de trabajo

1. Cerrar y guardar la iteración actual. Revisar `git status` y el `main` final antes de integrar.
2. Leer el README del diseño y del kit. Traer únicamente los cambios de diseño/recursos desde
   sus commits o la rama, preservando todos los avances posteriores de escenas y paquetes.
3. Implementar los menús aprobados reutilizando primero las capacidades actuales del motor.
4. Vestir los controles móviles existentes y añadir el acceso al menú de partida.
5. Validar persistencia, pausa, navegación, sonido, idiomas y táctil; documentar y commitear.

## Menús y slots

- [x] Inicio: Continuar, Nueva partida, Cargar, Opciones y Créditos. Continuar usa el último slot
  válido; sin partidas, la acción principal es Nueva partida. No borrar slots al empezar otra.
- [x] Pausa: Reanudar, Guardar, Cargar, Opciones, Créditos y Menú principal. Un subpanel vuelve
  al origen desde el que se abrió sin reiniciar la sesión.
- [x] Seis slots manuales iniciales, configurables: nombre editable, miniatura real, escena,
  fecha/hora y tiempo jugado. Guardado en localStorage, separado por juego/versión y de preferencias.
- [x] Reutilizar snapshot/guardado existentes. Conservar o migrar la partida única anterior,
  sin perderla. Cargar debe reconstruir correctamente estado narrativo, NPCs y rutinas necesarias.
- [x] Confirmar sobrescritura y carga que descarte progreso. Si falla el guardado por cuota u
  otro error, conservar el slot anterior y la sesión; no mostrar éxito ni salir al menú.
- [x] Volver al inicio: Guardar y volver abre los slots y sale solo tras persistir; Volver sin
  guardar es explícito; Cancelar conserva la partida. Esc cierra primero la capa superior.
- [x] Pausa real de la aventura: detener movimiento, reloj/temporizadores narrativos y rutinas
  fuera de pantalla, reanudándolos sin saltos temporales. No basta con un overlay o input lock.

## Opciones, idiomas y créditos

- [x] Volumen general, música, efectos y voces cuando estén disponibles; mute y prueba de sonido.
  Reutilizar el sistema de audio y definir cómo pausar/reanudar voces y sonidos activos.
- [x] Idioma de textos separado del de voces; mostrar solo traducciones/audio disponibles.
  Los idiomas y las partidas del mockup son ejemplos, no contenido ya incorporado.
- [x] Subtítulos y tamaño del texto. Preferencias persistentes independientes de los slots:
  cargar una partida no debe cambiar sin aviso el volumen o idioma elegido por el usuario.
- [x] Créditos originales completos con sus atribuciones; reutilizar los recursos/secuencias
  que ya tenga la demo. Acreditar por separado a **Daniel Martínez Sebastián**, creador de
  **Point & Click Game Engine** y de la adaptación web, con enlace a
  https://github.com/DanielMartinezSebastian/pointclick-engine.

## Móvil: reutilizar lo que ya funciona

Puntos de partida: `app/demos/bass-ref/BassRef.tsx`, `bassUi.tsx`, `bassRef.module.css`,
`useTouchMouseButtons` y `docs/authoring/10-touch-and-portrait.md`.

- [x] Objetos abre/cierra el inventario existente. Usar sus iconos originales y mantener las
  reglas de selección, uso y combinación; no crear un inventario o catálogo paralelo.
- [x] Lupa/Explorar conserva `hover`: tocar identifica sin actuar; arrastrar explora la cámara.
  Estado activo ámbar y accesible, pista breve de modo y sin tapar permanentemente la escena.
- [x] Mantener el acceso rápido de sonido y añadir Pausa, formando el grupo de objetos,
  explorar, sonido y pausa. Los controles de UI deben responder aunque la lupa esté activa.
- [x] Mostrar el objeto que llevas y una X de cancelación clara. Cancelar no consume, elimina
  ni tira el ítem: solo cancela su selección. No confundirla con salir del juego.
- [x] Aplicar la nueva piel a pantalla completa y joystick conservando entrada, zona muerta,
  arrastre, posición y cámara actuales. Base y thumb del joystick son piezas independientes.
- [x] Respetar safe areas, controles de unos 48 px CSS y foco; no permitir clics que atraviesen
  la UI hacia la escena. Probar vertical/horizontal y que no se tapen bocadillos, salidas o ítems.

## Precauciones con los recursos

- Son atlas sin texto: representar labels, porcentajes y accesibilidad mediante controles reales.
  No usar los mockups completos como fondos con zonas de clic invisibles encima.
- Usar `sourceRect` de `atlas.json`. Las cuatro filas del atlas horizontal NO son uniformes;
  los tamaños y coordenadas se han medido después de generar los archivos.
- El marco tiene centro transparente. `focus-plate` tiene interior, no es un anillo hueco.
  Los nueve cortes propuestos requieren comprobarse a tamaño de interfaz.
- En escritorio, Sonido e Idioma pueden ser secciones simultáneas; en móvil, pestañas reales.
  Retirar del producto la frase explicativa del mockup de créditos sobre autorías separadas.
- Fondos, actores e ítems originales no se sustituyen con versiones inventadas por imagegen.
  Las dos vistas móviles son composición de referencia, no prueba de fidelidad ni capturas reales.

## Validación de cierre

- [x] Tras tocar paquetes: `npm.cmd run build:packages`; tests/tipos/lint/build pertinentes.
- [x] Recorrido inicio → nueva/continuar → pausa → guardar/cargar otro slot → reanudar → inicio.
- [x] Restauración tras recargar navegador; slot vacío, corrupto, incompatible y falta de espacio;
  sobrescritura cancelada; migración de la partida previa; preferencias que sobreviven a la carga.
- [x] Un temporizador/rutina de NPC no avanza durante pausa; cargar no duplica rutinas, listeners
  ni audio. Guardar y volver no sale si se cancela o falla el guardado.
- [x] Móvil: lupa sin acciones accidentales, inventario/ítem/cancelación, gestos y cambio de
  orientación. Ratón/teclado siguen funcionando; juego, menú e inventario no duplican entradas.
- [x] Créditos, enlace y traducciones disponibles; capturas de la UI real comparadas con el
  diseño aprobado. Esto no reactiva la comparación visual con el juego original, aún aplazada.
- [x] Registrar resultado, límites y commits; separar UI genérica reutilizable del tema BASS.
  Si se amplía API pública, actualizar su documentación y evaluar versión, sin publicar por defecto.

## Resultado (26-12-2026)

Hecho en `main`. Motor: pausa, ranuras y miniatura. Demo: `components/game-menu/` (genérico), `demos/bass/` (tema y flujo),
`demos/bass-ref/` (controles y preferencias). Piezas del kit recortadas con `apps/web-demo/scripts/bass-menu-assets.mjs`
(6,4 MB → 0,3 MB). Prueba: `node e2e/smoke-bass-menu.mjs <url>`.

- Guardar y cargar tras **cada** paso de la historia: `BASS_SAVE_EVERY=1 BASS_PLAYTHROUGH=1 npx vitest run
  demo-content/bass-full/sky/playthrough.test.ts` (unos 9 minutos).
- No se puede guardar a mitad de una escena, conversación o terminal: el menú lo explica.
- Textos solo en español y voces solo en inglés y en la introducción: es lo que hay. El selector lo enseña como dato.
- No había partida anterior que migrar: BASS solo guardaba en memoria.
- La música sigue sonando en pausa, para poder ajustarla.

Cambios pedidos después por el usuario, hechos: aviso de saltar la introducción con la letra del juego, centrado abajo y
parpadeando los primeros 30 segundos; en escritorio, los mismos controles sin joystick, agrupados abajo a la izquierda.

## Hecho: mensajes de ayuda en móvil

Anotado por petición del usuario. Hay que explicar a quien juega cómo funcionan los toques, **con la tipografía original del
juego siempre que se pueda** (`BassLabel`). Hoy solo hay un recordatorio en la pausa y la pista de la lupa. Faltan:

- Al empezar: tocar mira o anda; mantener pulsado (o dos dedos) usa o habla; el anillo indica cuándo pasa a «usar».
- Arrastrar mueve la vista, y a los pocos segundos vuelve con Foster.
- Joystick: andar, y cruzar las puertas empujando hacia ellas.
- Objetos: tocar coge uno; tocar después en la escena lo usa ahí; tocar otro los combina; la X lo suelta.
- Terminal de LINC, fichas y rejillas: cómo se pulsa y cómo se sale.
- Decidir cuándo sale cada ayuda (la primera vez que hace falta), cómo se cierra y si se puede volver a ver desde el menú.

Resultado: `BassHelp.tsx` (cuándo sale cada uno) y `helpTips.ts` (textos y cuáles se han visto). Salen de uno en uno al tener el
control, se van al hacer lo que dicen, con la X o a los 14 segundos, y no vuelven. «Cómo se juega», en la pausa, los reúne y
permite repetirlos; en escritorio explica el ratón y el teclado. Con un terminal o una ficha abiertos, el móvil enseña la pantalla
entera (`wholeView`): en vertical, el teclado del terminal quedaba fuera de la vista.
