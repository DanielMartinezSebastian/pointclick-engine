# BASS: errores que se repiten y cómo detectarlos (2026-12-25)

Fallos encontrados jugando la apertura y el taller. Cada uno era un caso de un patrón general: revisar esta lista al portar o corregir una sala.

| Síntoma | Causa | Qué se hizo | Cómo buscar casos parecidos |
|---|---|---|---|
| La animación de la escalera no se ve | `SceneSprites` daba por huérfana la animación de un sprite recién mostrado (`setFlag` + `animate` en el mismo paso) porque React aún no lo había pintado | `releaseHiddenSprites` mira el estado actual, no el último render | Un guion que debía durar segundos acaba al instante |
| Foster no puede andar al entrar en una sala | El guion lo deja fuera del suelo transitable y los bordes, que son sólidos, lo encierran al otro lado | `walkableEdgesSolid`: los bordes se abren hasta que vuelve dentro | Examen de todas las salas (abajo) |
| Foster no anda mientras alguien habla de fondo | Cada clic se gastaba en saltar la frase | `registerSpeechSkip` puede devolver `false`: el clic sigue hasta la escena | Rutinas con `say` sin `lockInput` |
| Se oye a alguien que está en otra sala | `stdSpeak` no pinta el texto si quien habla está en otra pantalla | Las rutinas esperan lo que dura la frase, sin decirla (`Self.onScreen`) | Frases de quien no está en la sala |
| Un guion se queda bloqueado para siempre | `npcWalkTo` con `wait` a un punto fuera del suelo no llegaba nunca | `throughTo`: el último tramo va recto; `walkTo(..., { through: true })` para el jugador | Destinos `fnAr` en umbrales y fuera de cuadro |
| Objeto repetido al cogerlo | La secuencia de Foster ya trae el objeto dibujado y el de la sala seguía visible | Quitar el de la sala antes de la secuencia | `fnKillId` antes de `fnRunFrames` en el original |
| Contenido invisible en un mueble | Los objetos solo se dibujaban con la marca «abierto», que llega tarde | Se dibujan siempre, y la puerta los tapa por orden (`sc4_logic`) | Objetos con `when` igual al de su puerta |
| Foster tapa lo que usa | El `getTo` original tiene puntos distintos para usar (`up == 1`) y mirar (`up == 2`), y se importó el de mirar | Punto de «usar» y `approachExact` | `tools/dbg16.mjs` compara todos los puntos con el original |
| Un personaje que debía desaparecer sigue a la vista | Otra lista de dibujo (`sc0_cut_logic`) no lo incluye | Ocultarlo durante la escena | Cambios de `draw_list_no` a mitad de guion |
| Una escena con dos que hablan se congela | `EventBus.emit` recorría la lista viva: si un oyente se daba de baja al recibir el aviso, se saltaba al siguiente | Se recorre una copia | Esperas al mismo evento desde dos colas |
| Tras cargar partida, los ascensores se cierran solos | La carga cancela todos los guiones, también el reloj que sigue la posición de Foster | El reloj se vuelve a poner en marcha | Cualquier cola «permanente» |
| Una conversación se queda esperando tras cargar | El aviso lo recogía un guion ya cancelado que seguía apuntado | Cada espera lleva el número de su guion | `sky.await` y personajes que cambian de rutina |
| La puerta se cierra al ir a cruzarla | El margen de la ruta obligaba a dar un rodeo en un paseo de unos píxeles, y el rodeo salía de la zona de la puerta | `isStraightWalk`: un paseo de guion pegado al borde va recto | Guiones que miran `player_x` o `player_y` |
| Condiciones de posición que fallan por pocos píxeles | La escala se medía con un solo píxel, redondeado a dos decimales | Se mide con toda la pantalla | Constantes sacadas de una diferencia pequeña |
| Con joystick no se sale por las puertas | Las salidas solo atendían al clic | `walkInto` en cada salida | `walk-into.test.ts` comprueba que se llega andando a todas |
| Con joystick Foster sube por la pared | Los bordes del suelo se abrían al acercarse por arriba o por abajo | `stepInsideWalkable` | Andar contra los cuatro lados de la sala |
| Foster se frena en medio de una sala | Seguía activa la pared del suelo de la sala anterior | Cada suelo monta sus colisionadores | Entrar en salas de distinta forma |
| Foster anda por la pared | Un «suelo falso» que tapa la pantalla se tomaba por suelo (pisos de Lamb y de Reich) | Se descartan los `fake_floor` | Contornos que tocan el borde de arriba |
| Se pierden objetos al cogerlos | El inventario tenía nueve casillas | Treinta | `giveItem` sin su `item:pickedUp` |
| Un objeto caído no se puede coger | La zona se quedaba donde estaba antes de caer | La zona sigue a la animación (`at.<id>`) | Animaciones que cambian de sitio |
| Un muerto sigue de pie | El cambio de estado volvía a enseñar al personaje sobre su propio cadáver | Quien está tumbado sigue tumbado | `.status` después de una animación |
| La escalera al horno suelta un mensaje de depuración del original | Una marca que ponía una sala hecha a mano (`seen_lock`) no llegaba a las generadas | Se pone al salir del horno | Marcas que se leen en `sky/*.json` y nadie escribe |

## La simulación sin navegador no detecta estos fallos

En `createPlaythrough` los paseos y las animaciones son instantáneos. Estos errores solo aparecen en el navegador, así que cada sala nueva necesita además:

1. Entrar en la sala, hacer clic en varios puntos del suelo y comprobar que Foster se mueve. Se ha hecho en 72 salas y anda en todas.
2. Filmar las escenas con cambios de sprite y compararlas con el guion original.

## La salida de incendios

Orden de los guiones 4108, 4112, 4113, 4116 y 4143, portado en `bass-opening/guards.ts`: Foster fuerza la puerta y sale; cierra tras de sí y se descuelga; el vigilante la abre de una patada, sale y se asoma; vuelve a entrar por el marco y la cierra; Foster trepa.

Después la puerta queda cerrada. Como en el original, el primer clic la abre y el segundo la cruza.

Única diferencia deliberada: el vigilante cruza el umbral antes del corte a la cornisa. En el original el corte llega justo tras la patada.

## Parpadeos, animaciones descolgadas y puertas (26-12-2026)

- **Foster desaparecía al cambiar de aspecto** (agachado, escondido, otro traje): cada cambio volvía a cargar sus texturas. El
  motor las comparte ya entre aspectos; un aspecto nuevo debe figurar en `fosterVariants`.
- **Dos animaciones que en el original arrancan con el mismo aviso** (`fnSendSync` seguidos) van a la vez: la primera con
  `act.animate` sin espera y la segunda esperando. Pasaba con la puerta de la cornisa y Foster colgado de ella (guion 4112).
- **Se cruzaba el marco y no pasaba nada**: véase `walkInto` en el registro de cambios. `walk-through.test.ts` empuja hacia cada
  puerta desde cerca; `routes.test.ts` vigila que las rutas no den rodeos.
- **Salidas por el borde de la pantalla**: Foster sale entero antes del corte y entra desde fuera (`offScreen` en `sky/load.ts`).
- Para verlo: grabar fotogramas con `Page.startScreencast` y montar una tira; a simple vista un hueco de 0,3 s se escapa.
