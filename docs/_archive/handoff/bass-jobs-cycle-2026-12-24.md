# BASS: checkpoint de la ronda de Hobbins (subfase 1d)

Registro principal: [bass-full-progress.md](../../handoff/bass-full-progress.md). Fecha: 2026-12-24.
Anterior: [bass-alarm-2026-12-24.md](bass-alarm-2026-12-24.md).

## Hecho

- `bass-full/cycle.ts` (`installBassWorkshop`): traducción de JOBS_S4 4258 en la cola `bass.jobsworth`.
  Variables originales: `knob_flag`, `lazer_flag` y `cupb_flag` son `LATHE_ON`, `LASER_ON` y `CUPBOARD_OPEN`.
  `jobs_loop` y `place` son locales. `fnRandom` es una máscara de bits sobre 0..65535; el test la sustituye.
  - Ronda de 1–3 vueltas: cierra el armario si está abierto, mira los monitores (`rnd&3==2`), vigila el
    torno (`rnd&3<2`) y a veces se rasca (`rnd&7==2`, con pausa de 5 ciclos si `rnd&1==0`).
  - Tras la ronda: con el torno en marcha empuja la palanca (solo con el láser parado) o pulsa los
    botones para arrancar o parar el láser. Con el torno parado tira de la palanca y a veces arranca el láser.
  - Puntos de parada de la tabla getTo de `sc4_floor` con el modo de Hobbins: armario 112,104; palanca
    168,104; torno 192,128; monitores 104,112; botones 136,104.
- Palanca (4232): fx276 (banco 1, muestra 7) solo en la sala 4: el arranque entero y, después, el tramo en
  bucle desde el byte 2096 (`section-1-7-loop.wav`). Láser (4234): `lazer_s4-fx` reproduce el arranque y
  la parada y vuelve a ocultarse; `lazer_s4` sigue siendo el bucle de `LASER_ON`.
- Clips nuevos `jobs_look_scrn` y `jobs_buttons` (`workshop-actors.mjs`). Se quitan los `idleVariants`
  de Hobbins: la ronda ya reproduce el rascado y la mirada al torno.
- Hablar con Hobbins lo detiene en el acto (el original cambia su script con fnInteract). La ronda vuelve
  al terminar el guion de la conversación. No empieza otra tarea con un diálogo abierto o con la entrada
  bloqueada (saludo, armario, palanca de Foster). La alarma la interrumpe y Hobbins la retoma al volver.
- **Motor (renderer)**: una petición de `act.animate` a un sprite de escena que deja de dibujarse (su `when`
  pasa a falso o se queda en la sala anterior) se da por terminada (`orphanedSpriteRequests`). Antes quedaba
  pendiente para siempre: salir del taller con el láser arrancando dejaba `data-animating` a true.
- Diagnóstico: `[data-testid="bass-player"]` añade `data-npc-motion` (posición y animación de los NPC
  guiados por el reloj).

## Simplificaciones conocidas

- La ronda solo corre con Foster en el taller; fuera, Hobbins se queda donde estaba. El original procesa
  su lógica en toda la sección.
- ~~Al llegar a un puesto no se aplicaba el `fnTurnTo` del original~~: corregido con `npcWalkTo`
  `facing` (armario, palanca y botones al norte; torno al este; monitores al oeste).

## Joey se coloca cerca de Foster (lógica 44)

- Antes seguía a Foster a 2,6 unidades por el camino y se paraba entre él y la cámara. El original, cada
  10 ciclos, si Foster se ha movido (o una vez de cada cuatro), elige un sitio al azar a ±32 px en x y
  ±16 px en y de Foster. Si ese sitio no está en `joey_list_s2/s4`, prueba alrededor de sí mismo; al llegar,
  `fnFaceId` lo gira hacia Foster. En esas listas gana la última caja: el centro de las salas está prohibido.
- **Motor**: `GameSceneNpc.follow.park` (`spread`, `zones`, `everyMs`). La lógica pura está en el core
  (`followPark.ts`) y `useNpcFollow` solo la invoca. Contenido: `JOEY_PARK_ZONES` en `joey.ts`.
- El margen en z se toma en la fila 136, porque la profundidad no es lineal.

## Pendiente (hecho después: [bass-machine-furnace-2026-12-24.md](bass-machine-furnace-2026-12-24.md))

1. Pasar el taller a `hotspotPick: "listOrder"` con el orden de `sc4_mouse(_open)`.
2. Bloque 2: reparación del transportador por Joey, horno y descenso.

## Validación

Commits: `f6c95dd` (renderer), `cf6d8c7` (ronda). Typecheck y lint correctos (cuatro avisos previos).
Tests: core 941, renderer 339, demo 367 (cuatro nuevos de la ronda con `random` fijado). Build de producción
correcto. Smoke `BASS_FULL=1` cuatro veces seguidas en producción: tras la alarma espera en el taller y
registra la ronda (vistas: monitores, torno, rascado, palanca y botones; láser arrancado por Hobbins).
Smoke del comienzo correcto. El smoke pulsa a Hobbins donde está y espera a que no tape un objeto antes
de pulsarlo: va primero en la lista de ratón, como en el original. Sin comparación visual con el original.
