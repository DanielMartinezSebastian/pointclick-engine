# BASS: checkpoint de la alarma (subfase 1c)

Registro principal: [bass-full-progress.md](bass-full-progress.md). Fecha: 2026-12-24.
Commits: motor `7f256c7` (colas de NPC en core), `7482987` (renderer), `b6a3442` (`hotspotPick`);
demo `5fad689` (hover/clic de BASS) y `054b13c` (alarma).

## Hecho

- `alarm.ts`: TOP_LIFT_ACTION 4166 y JOBS_ALARMED 4257 en la cola `bass.jobsworth`, con fases
  persistidas en `alarm.phase` (1 sale del taller, 3 repara, 4 vuelve, 5 cierra el armario, 0 fin).
  Restaurar una partida reanuda el inicio de la fase guardada. Sirena: fx273 en bucle en sala 2.
- Recorrido real comprobado: ascensor → Hobbins sale → taller vacío → armario → llave y bocadillo →
  Hobbins vuelve y cierra el armario. Si la ventana se pierde, la alarma se puede repetir.
- La ventana es corta, como en el original (ciclo de 80 ms, `gameSpeed` de `sky.cpp`). El smoke repite
  la alarma si no le da tiempo; normalmente necesita dos.
- **`hotspotPick: "listOrder"`** (motor, opcional por escena): entre cajas solapadas gana la primera de
  `hotspots`, como las listas de ratón. Lo usan las salas del comienzo. Arregla el agujero de la sala 2,
  que tapaba al ascensor. El taller no lo usa todavía: adelanta sus cajas a mano (ver checkpoint 1b).
- Joey tiene su caja de ratón original (`clickBox`: 20×25 px, de 24 px sobre los pies a 1 px por
  debajo). Con la altura del sprite tapaba los objetos del armario abierto. El hover de BASS proyecta
  ahora la caja del hotspot del NPC (la misma que el clic del motor) para cualquier NPC.
- Listas de ratón reales (`sky.cpt`): `sc4_mouse_open` = jobsworth, joey, postal, aviso, láser,
  torno, monitores, TV, salida, suelo, bocadillo, llave, armario, palanca, botones. Joey va antes que
  los objetos: su prioridad es fiel. El importador filtra por la pantalla estática del compact y por eso
  no lista a Joey ni a Jobsworth en la sala 4.

## Pendiente (siguiente subfase)

1. Ciclo de trabajo completo JOBS_S4=4258 (puestos, torno y láser) con la misma cola de NPC.
   El hover de Hobbins ya sale de su hotspot vivo.
2. Seguimiento de Joey: se para entre Foster y la cámara (sigue el camino a 2,6 unidades). El original
   lo coloca al lado; revisar su lógica (44) antes de tocar `follow`.
3. Pasar el taller a `hotspotPick: "listOrder"` ordenando sus hotspots como `sc4_mouse(_open)` y quitar
   el adelanto manual de cajas.
4. Reparación del transportador por Joey, horno y descenso (bloque 2).

## Diagnóstico

`[data-testid="bass-player"]` expone `data-flags`, `data-inventory`, `data-scripts` (colas activas),
`data-requests` (animaciones) y `data-events` (últimos eventos del runtime). Los tests headless usan
`instantWalk` y **no ejercitan las esperas de animación del renderer**: un bloqueo solo visible en el
navegador se diagnostica con esos atributos.

## Validación

Typecheck y lint correctos (cuatro avisos previos). Tests: core 941, renderer 337, demo 363.
Build de producción correcto. Smokes en producción correctos: `BASS_FULL=1` hasta la alarma y el
comienzo (`/demos/bass-opening`) con su final, reinicio y muerte. Sin comparación visual con el original.
