# Pendientes

Lo que queda abierto. **Revisado el 31-12-2026**: lo hecho se ha quitado y está al final, en una línea cada cosa. El camino a la 1.0 está en [ROADMAP-1.0.md](ROADMAP-1.0.md).

**Los ports no se tocan** (*Beneath a Steel Sky* y *Flight of the Amazon Queen*), por orden del owner del 30-12-2026. Lo que dependa de cambiarlos espera a que él lo levante.

## Antes de la 1.0

| # | Pendiente | Estado |
|---|---|---|
| A1 | **Publicar la 0.9.0 en npm** | Solo falta la cuenta del owner: `npm login` y su orden expresa |
| A3 | **Probar en teléfonos reales** | iPhone y Safari sin verificar nunca. La sala de la linterna y la vista del mar calculan la luz por píxel: medir ahí primero |
| A5 | **Quitar los nombres obsoletos** | Al congelar: `useDialogStore`, `interactions`, `onRuntimeEvent`, con su guía de migración |

## En marcha

- [Estudio de assets dentro del juego](handoff/in-game-asset-studio.md) (`engine-studio`). Hechos los pasos 1 a 6: se prueba en `/demos/last-light?studio`, guarda en un ZIP y tiene `window.__studio`. También deshacer, zoom entero, tinte con la luz de la sala e inglés.
- [**El editor del motor**](handoff/editor-plan.md) (`?editor`). Hechos: paneles, cualquier valor del juego en vivo, capas, diálogos, pintar píxeles, rendimiento, y lo mismo por CLI y MCP. Siguen assets y piezas por separado, grupos, historial por asset y guardar en los archivos.
- [Que un agente de IA juegue y compruebe una aventura solo](handoff/ai-agents-plan.md). Hechas las piezas 1 a 7: jugar sin saber la solución, comprobar si se puede terminar, en la página (`?agent`), en la línea de comandos (`engine-cli`) y capturas con datos. Queda MCP, tras la 1.0.
- [Taller de sprites con escenarios](handoff/pixel-lab-scene-plan.md). La [cámara libre y los modelos grandes](handoff/pixel-lab-camera-and-big-models.md) están hechos.

## Motor

| # | Pendiente | Notas |
|---|---|---|
| M2 | **Reloj determinista (21.00d)** | En la rama local `wip/21-00d-deterministic-clock` (1557704): funciona, pero `smoke-flashlight-adventure` baja de 12 a 10 y no se aísla con un solo archivo. Falta pasar las esperas de `smoke-adventure` a tiempo de juego |
| M4 | **Rendimiento de sombras y luz** | Hornear las sombras de las luces que no se mueven. Medir antes en un móvil real (A3) |
| M5 | **Llegada corta con el equipo saturado** | Con cinco navegadores a la vez, una de cada cinco veces el jugador se para 3,6 px antes. Ver si pasa en móviles lentos |
| M6 | **Investigar `ply2d`** | Pedido del owner (31-12-2026): https://github.com/danielwh2/ply2d. Según el owner, sirve para construir assets en 3D y girarlos capa a capa (apilado de capas 2D, como el «sprite stacking»); funciona muy bien en vistas isométricas y juegos de carreras. Mirar: licencia, formato de capas, si el giro se puede hacer a 48 vueltas como la óptica del faro, y si encaja en el estudio de assets (`engine-studio`) como otro tipo de pieza junto a modelos 3D e imágenes. Solo anotado, sin mirar aún |

## Contenido

| # | Pendiente | Notas |
|---|---|---|
| C1 | Sombra del marco de la ventana en la habitación de `/adventure` | Necesita la luz fuera, detrás del cristal |
| C3 | `lighting/mine.json` duplica la luz de la mina de `layout/adv-mine.json` | Unificar al retirar los laboratorios (21.18) |
| C6 | [Demo de cinemática urbana](phases/phase-23-city-cinematic-demo/README.md) | Preproducción hecha. Ninguna sesión la toca sin permiso |
| C7 | [Cáusticas y mar más real en La última luz](handoff/last-light-sea-caustics.md) | Investigado (31-12-2026). Decisión del owner: se montará en un laboratorio (`/lab`) para estudiarlo, no directamente en la demo; es probable que algunos de estos efectos pasen al core/renderer para que estén disponibles. Sin código aún |

## Después de la 1.0

Suman sin romper nada: escenas enteras como datos con JSON Schema, servidor MCP del motor, editor visual como producto, renderer 2D sin Three.js, importar de Aseprite y empaquetar para escritorio.

## Hecho en esta revisión

- **Textos anclados a quien habla**: la cámara llega antes y el texto no resbala. En La última luz y en el bocadillo del motor (`createSpeechAnchor`).
- **La última luz**: título y menús nuevos, créditos antes del final, mar hasta abajo en vertical, luz del agua bajo el haz, rocas en silueta, botones pintados y tarjeta para compartir.
- **Cola de Codex**: vacía; todo revisado.
- **Origen de David, la mochila y la habitación**: son obra del owner. Ya no queda arte sin aclarar.
- **Un juego hecho solo con los paquetes y la guía**: *Mist Post*, segunda plantilla de `create-pointclick-game`, entera en inglés y español, con unos pocos verbos o con los ocho de los clásicos. Destapó tres fallos del motor, ya arreglados: bocadillos ilegibles en ventanas pequeñas, idiomas registrados que se rechazaban y `act.lookAt` sin efecto en salas normales.
- **Botones a elegir** (accesibilidad): un toque puede hacer la acción principal y la pulsación larga se ajusta, en `createGameSettings`, `useTouchMouseButtons` y `<ButtonsSetting>`. El menú de verbos al tocar ya lo da el motor cuando una cosa tiene varios.
- **Puntero y cursores**: `usePointedHotspot`, `<PointerLabel>` y `<GameCursor state>`; los usan «La última luz» y `/adventure`.
- **Color general**: `<PictureFilter>`. **Cielo estrellado, luna y estrellas fugaces**: `weather.stars` y `weather.moon`.
- **Lo de fuera, desde la sala de máquinas**, más claro y con relámpagos; al cerrar la puerta la sala se oscurece.
- **Óptica del faro**: modelo de Blender con tambor de Fresnel. **Vista desde el ventanal**: escena `lookout`.
- **Niebla de `adv-town`**: funcionaba; la prueba miraba a una casa. `smoke-exterior` pasa entero.
- **Fallos de movimiento antiguos** (M3): comprobado que ya no ocurren.
- **Fondos sin licencia clara**: sustituidos por pinturas propias. **Ratón que arrastra**: cada clic llegaba dos veces al juego.
- **Colaborar**: `CONTRIBUTING.md`, código de conducta y plantillas. Las notas terminadas están en `_archive/handoff`.
- **Varios juegos en una página**, **core desde Node** (`dist` ESM) y **menús del motor** (`engine-ui`): estaban hechos y seguían apuntados.
