# Guiones de NPC en paralelo

`runtime.runScript(script)` conserva la cola principal FIFO. Una cola con nombre permite
que un NPC actúe mientras el jugador usa objetos:

```ts
runtime.runScript([
  act.npcWalkTo("worker", [4, 1, 8], {
    sceneId: "workshop", speed: 4, wait: true,
  }),
  act.wait(800),
  act.animate("worker", "repair", {
    sceneId: "workshop", durationMs: 720, wait: true,
  }),
  act.setFlag("worker.ready"),
], { lane: "worker" });
```

Cada `lane` mantiene su propio orden. `interrupt: true` cancela solo esa cola; sin `lane`,
interrumpe la principal. `script:cancelAll` sin `lane` cancela todas; con `lane: ""`, solo
la principal. Las transiciones del jugador cancelan la principal y conservan las de NPC.
`dispose`, reiniciar o cargar una partida cancelan los guiones y movimientos anteriores.

Los eventos `script:started`/`script:finished` añaden `lane` únicamente para las colas con
nombre; sus IDs siguen siendo únicos dentro del runtime. El bloqueo de entrada se mantiene
hasta que todas las colas que lo pidieron lo sueltan. Para tareas ambientales, evitar
`lockInput`, `say` y `startDialogue`: el juego sigue teniendo un solo bocadillo/selector.

## Movimiento fuera de pantalla

Sin `sceneId`, `npcWalkTo`/`animate` mantienen el comportamiento anterior: el renderer
reproduce la orden y confirma su final; `position: null` devuelve al acompañante.

Con `sceneId`, el core dirige al NPC mediante el `ClockPort` del runtime. Usa el mismo
`planNpcPath` de los acompañantes, el suelo del NPC y los obstáculos de su escena. El
renderer dibuja la posición y dirección calculadas; el movimiento continúa aunque Foster
esté en otra sala. La ruta se calcula al recibir cada orden. Si cambian sus obstáculos,
enviar una orden nueva para recalcularla.

- El NPC debe estar declarado en `npcs` de la escena indicada.
- `from` permite fijar su entrada por una puerta. Sin él, parte de la última posición
  controlada de esa escena o de `npc.position`.
- `speed` se mide en unidades de mundo/segundo; por defecto usa `npc.moveSpeed` o 4.
- `facing` lo deja mirando hacia el puesto al llegar, también si ya estaba allí. Sin él,
  queda mirando hacia donde caminaba. Un paseo cancelado no la aplica.
- `position: null` libera el control por reloj de esa escena y permite volver al acompañante.
- `animate` con `sceneId` requiere `durationMs`; su duración también depende del reloj.
- Con `wait: true`, cancelar el guion cancela la operación pendiente y limpia su espera.
  Sin `wait`, la orden sigue hasta terminar, sustituirse o destruir el runtime.
- Las posiciones de presentación se consultan en `useNpcMotionStore`, con
  `npcMotionKey(sceneId, npcId)`. No sustituyen los flags narrativos de ubicación/presencia.

Estas colas y sus operaciones **no se serializan** como promesas en un snapshot.
El host debe guardar la fase narrativa y reconstruirla al restaurar. BASS lo hace en
`installBassAlarm`: reanuda el comienzo de la fase guardada. No conserva el milisegundo
exacto que quedaba de una espera. El menú general de guardado de BASS sigue pendiente.

## Sincronización y condiciones vivas

```ts
act.waitForFlag("worker.ready"),
act.branch(
  branch(cond.flag("worker.away"), act.giveItem("tool")),
  otherwise(act.say("worker.watching")),
),
```

`waitForFlag(name, equals = true)` escucha el estado sin sondeo y libera su suscripción al
cancelarse. `act.branch` reutiliza las ramas normales y las evalúa cuando se alcanza esa
acción. Los hotspots también reevalúan sus ramas después de caminar a `approach`: el
regreso de un vigilante durante el paseo puede impedir una recogida antes permitida.

En `createPlaythrough`, `settle()` espera solo la cola principal. Para probar tareas de
fondo, avanzar `pt.clock` explícitamente y llamar después a `pt.settle()` para procesar las
continuaciones asíncronas. Esto permite probar tanto llegar a tiempo como perder la ocasión.
