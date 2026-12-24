# BASS: checkpoint del bloque 2 (transportador, foso y horno)

Registro principal: [bass-full-progress.md](bass-full-progress.md). Fecha: 2026-12-24.
Anterior: [bass-jobs-cycle-2026-12-24.md](bass-jobs-cycle-2026-12-24.md).

## Recorrido jugable

1. Mirar el transportador averiado (sala 2), sacarle el diagnóstico a Hobbins (4572) y quitarle el enfado a Joey.
2. Pedírselo a Joey (4375). Según el humor y el diagnóstico, se niega, pregunta o lo arranca (4182/4183).
3. El transportador baja a la planta 0, carga un barril, lo deja en el ascensor y este baja (4263, 4194/4195).
4. Con el ascensor abajo (~7 s de cada ~55) se abre el foso: usarlo lleva al horno. No hay vuelta, como en el original.
5. Joey llega con el primer barril (4202). Tras ver la ranura, se le puede pedir que la fuerce (4381 → 4211).
6. Entra Reich, LINC lo mata (4212/4213, cámara 4206, rayos 4214). El cadáver da la tarjeta y las gafas (4217).
7. Joey queda bloqueado hasta hablarle o enseñarle algo. La puerta abierta lleva a la pantalla 6: hoy, panel final.

## Dónde está

- `bass-full/machine.ts`: etapas del transportador (`loader.phase` 1-9, cola `bass.loader`), ascensor (`bass.lift`),
  reparación y bajada. `furnace.ts`: sala 3, conversaciones, escena de Reich y maquinaria (`bass.furnace.lift`,
  `bass.eye`, `bass.joey.fly`). `machineVisuals.ts`: sprites y personajes. `room.ts`: piezas comunes de sala importada
  (`importedRoom`), que también usa el taller. Para otra sala: añadirla a `rooms-full.json` y llamar a `importedRoom`.
- Los estados de los sprites son declarativos: cada etapa monta su sprite por `when` y no hay esperas de animación.
  Así funcionan fuera de pantalla y al restaurar.
- El taller usa ya `hotspotPick: "listOrder"` con el orden de `sc4_mouse(_open)`, sin adelantar cajas a mano.
  En el motor, con `listOrder` los NPC van delante de los objetos.
- `BassOpening` oculta a Foster en cualquier sala mientras un sprite hace de él (`opening.staged`).

## Herramientas (fuera de git, `C:/COMPARTIDO/bass-ref-local/tools/`)

- **`flow.mjs <dir> <sky-src> <script|módulo:pc...>`**: decompilador que sigue todas las ramas y escribe expresiones,
  nombres de variables y textos. Sustituye a `disasm.mjs`, que se paraba en el primer `exit`.
- `machine-actors.mjs`: extractor de este bloque (`machine.json`).
- Los recursos de la sala 3 están en el banco 1: `"section": 1` en `rooms-full.json`. Lanzar los extractores con
  `MSYS_NO_PATHCONV=1` desde Git Bash: si no, convierte `/assets/...` en una ruta de Windows.
- fnRunFrames ignora las coordenadas de la secuencia; fnRunAnimMod las usa.

## Simplificaciones conocidas

- La música 4 suena una vez al hablar Foster con Reich y después queda en silencio hasta cambiar de sala.
- El transportador va en línea horizontal y luego vertical; el original usa su autoroute.
- Al irse del foso, el transportador se detiene (en el original deja de procesarse al cambiar de lista lógica).

## Pendiente (bloque 3)

- Pantalla 6 (escaleras, guion 40 a partir de 2791: Joey llega volando, textos 511 y 512) y salas 5, 7 y siguientes.
- Usos de la tarjeta y las gafas fuera del horno.

## Validación

Commits `d93cc2a` (orden de NPC en `listOrder`) y `1bc1c18` (bloque 2). Typecheck, lint (cuatro avisos previos) y
build correctos. Tests: core 946, renderer 339, demo 378. Smoke `BASS_FULL=1` cuatro veces seguidas en producción,
desde la huida hasta el panel final del horno; smoke del comienzo correcto. `SHOTS=<carpeta>` guarda capturas del
bloque 2. Sprites revisados en capturas; sin comparación visual con el original.
