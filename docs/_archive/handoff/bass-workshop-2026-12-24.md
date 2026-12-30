# BASS: checkpoint del taller 4 (subfase 1b)

Registro principal: [bass-full-progress.md](../../handoff/bass-full-progress.md). Fecha: 2026-12-24.
Commit de implementación comprobada: `7f2532c`.

## Hecho

- `/demos/bass` conecta nave 2 ↔ taller 4. Se puede entrar antes de reactivar a Joey.
- Sala importada con `room.mjs`: fondo 131, máscaras 132/136, rejillas 137/138,
  paleta s4_pal, sc4_floor, listas sc4_mouse y sc4_mouse_open.
- Se amplió **el importador local existente**, sin crear otro decodificador, para admitir
  `grids: [137,138]`. Las configuraciones antiguas con un solo `grid` conservan su comportamiento.
- Spawn nativo 48,120 y entrada hasta 112,120. Primera charla hasta 152,120.
  Vuelta a nave: rs_foster_4_2 = 296,120; getTo(0), guion 4157 = 224,120.
- Pasillo de puerta: corridors `[40,112,64,136]`; los dos planos de oclusión están importados.
- Hobbins/Jobsworth grande: andar, reposo y habla por dirección; reposo al azar reutiliza
  `idleVariants` del motor (rascarse y examinar torno). No es todavía su ciclo completo de trabajo.
- Foster reutiliza sus clips del comienzo y añade acciones originales del taller.
- Los recursos nuevos del taller suman 386 PNG, aproximadamente 836 KiB; los iconos y
  el cuerpo de Joey siguen compartidos con bass-ref.
- Conversación JOBS_SPEECH: Consejo/LINC, salida, transportador, guardias y taller,
  con subopciones originales, bienvenida única y comentario sobre Joey cuando está presente.
  El diagnóstico del transportador requiere haberlo examinado en sala 2.
- Armario, llave, bocadillo, palanca, torno, botones, postal, aviso, monitores, TV y láser.
  Textos españoles extraídos del CD; estados de armario/torno y objetos recogidos persisten
  al cambiar de sala y en snapshots. Hobbins impide abrir/robar mientras esté presente.
- La palanca enciende/apaga el torno, pero se bloquea si el láser está activo, como en 4231.
- Llave/bocata reutilizan sus **iconos ya versionados** de bass-ref. No regenerarlos encima.
- Joey sigue por el suelo del taller y analiza llave/bocata con sus líneas originales.
- Se portaron las conversaciones al mostrar llave/bocata a Hobbins sin consumirlos.
- El shell compartido admite el mapa de personajes de salas nuevas. No se duplicó UI ni intro.

## Límites deliberados y próximo trabajo

**Aún no se pueden obtener la llave y el bocadillo en una partida normal.** Falta enlazar
la alarma que hace salir a Hobbins del taller. No eliminar la condición de presencia para
simular que el puzle está terminado. La rama de recogida está implementada y se prueba con
un snapshot explícito del futuro estado de ausencia; eso no equivale a un recorrido jugable.

Los flags `jobs.away` y `workshop.laserOn` tienen consumidores, pero aún no hay guiones que
los activen. El validador avisa de ello; no ocultar los avisos con escrituras ficticias.
`loader.diagnosed` prepara el siguiente puzle. La fase 1 completa sigue ligada a estas dependencias.

Siguiente subfase, antes de ampliar más fondos:

1. Portar TOP_LIFT_ACTION=4166 y la alarma de la nave 2. Hacer que Hobbins salga del taller,
   vaya al panel de alarma, la apague y vuelva, mientras Foster puede actuar en el taller.
2. Leer JOBS_ALARMED=4257: si empieza en 4, sale hacia 2; va a light_one, pausa 10 ciclos,
   hace jobs_key_seq dos veces con pausas de 5, mata alarm_flash, limpia vars123/121,
   pasa al panel, pausa 40 y vuelve al taller. Un ciclo original dura 80 ms.
3. **No usar una espera larga en el secuenciador principal**: es FIFO y dejaría las acciones
   del jugador detrás del temporizador. Revisar las capacidades existentes antes de añadir
   una capacidad genérica del motor para guiones de NPC en paralelo, si hace falta.
   No meter un temporizador React específico del puzle ni una ausencia permanente falsa.
4. Completar el recorrido real: activar alarma → entrar al taller vacío → abrir armario →
   coger llave y bocata → regreso de Hobbins. Añadir prueba de perder la ventana de oportunidad.
5. Portar el ciclo de trabajo completo JOBS_S4=4258 (cambiar de puesto, torno y láser),
   reutilizando la misma capacidad de NPC. Las animaciones ya están extraídas, pero el
   reposo actual solo es visual. El láser no debe activarse por pulsar botones al azar:
   BUTTON_ACTION=4249 solo muestra la frase sobre una combinación secreta.
   El hover de Hobbins todavía usa su posición fija del taller; al hacerlo caminar se
   debe resolver su caja desde la posición viva, reutilizando lo que ya hace Joey.
6. Seguir con reparación del transportador por Joey, horno y descenso del bloque 2.

Audio: se conserva la música del comienzo. La selección original de música 3 de Hobbins y
el bucle del torno (efecto 276) quedan para el pase de audio; no afirmar fidelidad sonora nueva.
La comparación visual con el original sigue aplazada por instrucción del usuario.

## Archivos

- Contenido: `apps/web-demo/demo-content/bass-full/`:
  `workshop.ts`, `jobsworth.ts`, `ids.ts`, `visuals.ts`, `rooms.json`, `actors.json`, `texts.json`.
- Composición y Joey: `index.ts`, `joey.ts`. Assets nuevos: `public/assets/demos/bass-full/`.
- `BassAdventure.tsx` registra el Hobbins grande y el Foster del taller en el shell anterior.
- `e2e/smoke-bass-opening.mjs` comparte el recorrido anterior y añade el taller con `BASS_FULL=1`.

## Herramientas locales persistentes (fuera de git)

Raíz: `C:/COMPARTIDO/bass-ref-local/`. Datos en `bass-dl/bass-cd-1.2/`, fuentes en `sky-src/`.
Herramientas en `tools/`: `rooms-full.json`, `room.mjs` actualizado, `workshop-actors.mjs`,
`full-texts.mjs` actualizado. `workshop-actors.mjs` reutiliza los lectores y helpers de
`opening-actors.mjs`. Exporta actores sobre lienzos comunes de 48×56 píxeles nativos.

Comandos desde la raíz del repo (PowerShell; usar `node` y rutas locales de esta máquina):

```powershell
node C:/COMPARTIDO/bass-ref-local/tools/room.mjs C:/COMPARTIDO/bass-ref-local/bass-dl/bass-cd-1.2 C:/COMPARTIDO/bass-ref-local/sky-src/hufftext.cpp C:/COMPARTIDO/bass-ref-local/tools/rooms-full.json apps/web-demo/public/assets/demos/bass-full /assets/demos/bass-full apps/web-demo/demo-content/bass-full/rooms.json C:/COMPARTIDO/pointclick-engine/node_modules/sharp
node C:/COMPARTIDO/bass-ref-local/tools/workshop-actors.mjs C:/COMPARTIDO/bass-ref-local/bass-dl/bass-cd-1.2 C:/COMPARTIDO/pointclick-engine/apps/web-demo/public/assets/demos/bass-full C:/COMPARTIDO/pointclick-engine/apps/web-demo/demo-content/bass-full/actors.json C:/COMPARTIDO/pointclick-engine/node_modules/sharp
node C:/COMPARTIDO/bass-ref-local/tools/full-texts.mjs C:/COMPARTIDO/bass-ref-local/bass-dl/bass-cd-1.2 C:/COMPARTIDO/bass-ref-local/sky-src/hufftext.cpp apps/web-demo/demo-content/bass-full/rooms.json apps/web-demo/demo-content/bass-full/texts.json
```

Scripts de procedencia: 4165/4225 puertas; 4224/4157 puntos de entrada/salida;
4231 palanca; 4232 torno; 4234 láser; 4236 descripción del láser; 4237 armario;
4238 reprimenda; 4239 armario/robo; 4245 llave; 4246 bocata; 4249 botones; 4250 postal;
4252 aviso; 4253 torno; 4254 monitores; 4255 TV; 4259 primera bienvenida.

**JOBS_SPEECH=4265 para al primer exit del análisis de objetos.** Continuar con `1:13709`.
Diálogo inicial del taller en PC15579; menú en PC14425; opciones en PC14699.
Vars117/118/119 son los progresos de Consejo/salida/guardias+taller. Otros flags con nombre
en el port no son IDs de variables del original: leer el guion para concretar nuevos usos.

La tabla de ratón abierta comprueba sarnie/spanner antes de cupboard. Se conservó esa prioridad
en el hover y se adelantó la caja de clic de los objetos para que la puerta no los intercepte.
Las cajas de TV y monitores se fijan en ejecución: se corrigieron desde sus secuencias,
en lugar de usar el compact sin inicializar (-128,-136).

## Validación de este checkpoint

- Typecheck correcto; 359 tests de la app + 7 de Node correctos.
- Lint sin errores; cuatro avisos anteriores en generadores.
- Build de producción correcto; no se han modificado paquetes del motor.
- Tests nuevos cubren entrada sin Joey, bienvenida única, reacción de Joey al reciclaje,
  árbol de Hobbins, armario vigilado, torno, persistencia, recogida bajo estado de ausencia
  futuro, análisis y préstamo de objetos, ambos planos y posiciones transitables.
- Smoke de producción ampliado **correcto**: desde la huida y Joey hasta bienvenida del taller,
  árbol de Hobbins (incluidas las subopciones alternativas a las de los tests headless), armario
  vigilado, palanca, botones y vuelta 4→2→4 sin repetir la bienvenida. Sin errores JS ni HTTP.
- No se ha ejecutado comparación visual ni validación de la intro completa en este pase.
