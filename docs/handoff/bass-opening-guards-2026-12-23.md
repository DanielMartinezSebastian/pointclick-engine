# BASS: vigilante, Jobsworth y desenlaces del comienzo

Continuación solicitada por el usuario tras `bad216f` y `8420a52`.
Alcance: los guardias de las pantallas 0–1 y sus consecuencias en el recorrido hasta reactivar
a Joey en la pantalla 2. La comparación visual con el original sigue aplazada.

## Comportamiento implementado

1. Foster aparece en la planta inferior, sube y se agacha en la pasarela.
2. El vigilante pequeño y Jobsworth caminan por el suelo inferior y conversan: 14 líneas,
   ids 4296–4309, con el hablante, color y animación de hablar de la tabla original.
3. Jobsworth se retira. El vigilante sigue debajo con sus animaciones de fumar y mirar.
   Foster escucha, pronuncia su monólogo y se incorpora. Se devuelve el control al jugador.
4. Forzar la puerta con la barra produce el ruido original. El vigilante advierte a Foster
   (4310–4311) y se dirige a la escalera. Foster sale y se esconde en la cornisa.
5. Se muestra la persecución con la versión grande del vigilante: puerta, patada, salida
   al exterior, mirar hacia abajo y líneas 4278–4279 («Debe haber saltado…»). Regresa y cierra.
6. Foster se descuelga, vuelve a la cornisa y dice 4178 («Conseguí escapar»). El vigilante
   ha desaparecido: ya se puede regresar a la fábrica y bajar con seguridad hacia Joey.
7. Si se intenta bajar antes de distraerlo, se reproducen el disparo y la caída. Se emite
   `bass-opening.death`; la UI ofrece Reintentar y vuelve al título.

Los estados de las puertas persisten al cambiar de planta o volver de la cornisa. El
flag de vigilancia, la persecución y la postura de Foster se restauran en una partida nueva.
Mientras el guion tiene el control, la UI oculta cursor/inventario e impide seleccionar o
usar objetos; el clic sigue llegando al canvas para saltar una frase.
No se ha ampliado el juego más allá del final ya existente al reactivar a Joey.

## Fuentes y regeneración

- Guiones originales: 39, 4104, 4107–4109, 4112–4113, 4116, 4118 y 4145.
- Textos: `opening-texts.mjs`, ampliado con 4296–4311, 4178 y 4278–4279.
- Gráficos: `opening-actors.mjs`, ampliado con `guard`, `jobsworth`, `full_guard`, acciones
  de agacharse/incorporarse y sacar/usar/guardar la barra, disparo, caída y escondite.
- Hablar: la tabla `CPT_TALK_TABLE_LIST` selecciona `smljobs_talk`, `smlguard_talk` y `big_ss_talk`.
- Sonidos: muestras 3 (forzar puerta, efecto 284) y 12 (láser) de la sección 1.
- Herramientas y datos permanecen en `C:/COMPARTIDO/bass-ref-local/`, fuera de git.
  Los comandos están en el README del contenido; no depender del temporal de Claude.

Las rutas y esperas las ejecuta el motor; no se ha contrastado la temporización ciclo a ciclo
ni el resultado gráfico con ScummVM. Esa revisión sigue pendiente por instrucción del usuario.

## Capacidades añadidas al motor

- `act.npcWalkTo` también mueve un NPC sin `follow`; después se queda en el destino.
- `navigationGround` permite que camine por otra planta del mismo fondo.
- `navigationPadding` evita sumar dos veces el margen de una rejilla ya expandida por el importador.
- `moveSpeed` fija la velocidad por guion; `height` fija su altura independientemente del jugador.
- La caja de interacción por defecto se adapta a `height` y sigue respetando `clickBox`.
- El renderer mantiene al jugador sobre el mínimo de suelo autorado si una carga de texturas
  retira momentáneamente el colisionador. El diálogo largo permitió detectar la caída anterior.

API documentada en `docs/authoring/09-classic-animation.md` y `LIBRARY_API_CONTRACT_V1.md`.

## Validación

- Tests completos en verde: core 932, renderer 334, demo 349 y Node 7.
- Build de producción y lint correctos; lint conserva cuatro avisos anteriores en generadores.
- Regresión del ejemplo mínimo en producción: 8/8 comprobaciones correctas.
- Comprobación adicional del arranque: intentar seleccionar la placa durante el bloqueo
  no deja un objeto sostenido al recuperar el control; los clics siguen saltando las 14 frases.
- `e2e/smoke-bass-opening.mjs`: conversación, postura agachada, posición de Foster sobre
  el suelo, persecución y textos, cornisa y regreso, escalera en ambos sentidos, Joey,
  reinicio desde el final y derrota al bajar antes de escapar, con Reintentar.
- Para esta regresión se salta la cinemática inicial con `BASS_OPENING_SKIP_INTRO=1`.
  La reproducción completa de sus 88 voces se validó antes y no se ha modificado.
- No se ha repetido el smoke general de `/adventure`; su timeout anterior en `adv-town`
  no se considera resuelto por estos cambios.
