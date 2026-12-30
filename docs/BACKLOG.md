# Pendientes

Lo que queda abierto fuera de la fase activa (fase 21, el editor). Actualizado el 2026-12-22, tras llevar a `main`
las fases 18–21.04. Cada punto se convierte en tarea o fase propia cuando se empiece.

## Accesibilidad: elegir qué hace cada botón (pedido del owner, 2026-12-29)

Hoy cada juego fija el reparto, como su original: en Queen, clic o toque **va** hasta la cosa, y botón derecho o pulsación larga hace **lo propio** de ella
(abrir, coger, hablar…; si no tiene nada propio, ir). En BASS, el izquierdo mira y el derecho usa. Funciona, pero para algunas personas mantener pulsado o usar
el botón derecho es difícil. Posible ajuste, apagado de serie:

- **Un solo toque hace lo propio** de cada cosa, y mantener pulsado, ir o mirar (los dos botones, cambiados).
- **Un toque abre un menú** con lo que se puede hacer, sin mantener pulsado nada.
- **Duración de la pulsación larga** ajustable (hoy, 400 ms).

Sería del motor: una opción de `useTouchMouseButtons` y un control en los ajustes comunes (`createGameSettings`), para que valga en cualquier juego.

## Camino a la 1.0: documentación y colaboración

Tareas P1–P8 (limpiar handoffs, guía para agentes de IA, guía para colaboradores, documentación de uso, todo en inglés, README enriquecido, web de documentación y publicación): [ROADMAP-1.0, sección 8](ROADMAP-1.0.md).

## Código de las demos que debería ser del motor (28-12-2026)

BASS y Queen repiten el envoltorio de ajustes, idioma, audio, portada y «llenar ventana». Tabla, orden y criterio: [reviews/2026-12-28-demos-duplicated-code.md](reviews/2026-12-28-demos-duplicated-code.md).

## Próximas demos (pedido del owner, 2026-12-22)

1. **Cerrar Adventure**, la demo inicial, antes de activar la siguiente demo. El cierre incluye revisión funcional y visual, iluminación y editor; no basta con que una fase histórica figure como completada.
2. **[Demo pixel perfect](phases/phase-22-pixel-perfect-demo/README.md)**: resolución lógica y escalado entero configurables, como ejemplo independiente. No convertir Adventure a ese modo.
3. **[Demo de cinemática urbana](phases/phase-23-city-cinematic-demo/README.md)**: coche nocturno, focos, columnas/esquinas y sombras móviles; planos laterales, isométricos y aéreos sobre una mini ciudad 3D modular. Preproducción y assets iniciales autorizados ahora; integración del reproductor después del cierre de Adventure y coordinada con el editor.
4. **[Demo bosque nocturno con castillo](phases/phase-24-night-forest-castle-demo/README.md)** (2026-12-22): once planos de parallax (cielo, castillo, pinos, suelos con mapa de profundidad, troncos cercanos y primeros planos desenfocados) donde el castillo se descubre al andar de lado; luz, niebla, clima y partículas del motor. Plan de arte para Codex listo: pedidos **F-047..F-058** en `[-]` en `assets-src/generated/QUEUE.md` (prompts en `prompts/forest-night.md`); pasar F-047, F-048 y F-054 a `[ ]` cuando el owner autorice la preproducción. Integración tras cerrar Adventure.

La preproducción urbana está en `apps/web-demo/assets-src/demos/city-cinematic/`: referencias, texturas de ladrillo/hormigón y modelos glTF reproducibles. Todavía no es una demo ejecutable ni una ampliación de la API pública del motor.

## Librería limpia para su uso

| # | Pendiente | Notas |
|---|-----------|-------|
| L1 | **Instancias en vez de singletons** | `createGame()` con sus stores (zustand *vanilla*) y el renderer por contexto; instancia por defecto para no romper la API. Toca la API pública: issue + migración ([CLAUDE.md](../CLAUDE.md)). Antes de las vistas múltiples del editor (21.08–21.09). [Revisión](reviews/2026-12-22-engine-review.md), punto 5. |
| L2 | **`dist` para Node ESM** | Extensiones `.js` en las importaciones o empaquetar con tsup. Requisito del servidor MCP (revisión, punto 7) y de usar el core desde Node. |
| L3 | **Versión y contrato** | `CLAUDE.md` y los paquetes siguen en 0.6.0; las fases 18–21 añaden luz, planos, sombras, `sceneProjection`, `sceneAuthoring` y `sceneSpace`. Decidir la versión (0.7.0) y repasar `LIBRARY_API_CONTRACT_V1.md` y `LIBRARY_CONSUMPTION_GUIDE.md`. Publicar en npm lo hace el owner. |
| L4 | **Escena entera como datos + JSON Schema** | Hoy el JSON es la colocación y la lógica va en TS (ADR-0018). Condiciones y acciones ya son datos: pasarlas al JSON y generar el schema desde los tipos (revisión, punto 4). |
| L5 | **Servidor MCP del motor** | `list_scenes`, `get_scene`, `patch_scene`, `validate_scene`, `render_scene`, `what_is_at(px)`, `play_path` (revisión, punto 7). Tras L2 y 21.00d. |

## Tras el port de BASS (revisión del 2026-12-27)

Con dos aventuras hechas, N2, N3 y N4 pasan a la [fase 26](phases/phase-26-adventure-kit/README.md): lo que comparten y en qué orden llevarlo al motor.

| # | Pendiente | Notas |
|---|-----------|-------|
| N1 | **Dos juegos a la vez** (L1) | El estado es global: una página con dos juegos los mezcla. No impide publicar 0.7; sí la 1.0. |
| N2 | **Menús del motor** | `components/game-menu` ya no sabe de BASS, pero usa CSS modules: hace falta un paquete de interfaz o publicarlo como plantilla. Esperar al segundo port. |
| N3 | **Rutinas de personajes** | `sky/runtime.ts` (colas, avisos entre personajes, retomar al cargar). Generalizar con un segundo juego, no antes. |
| N4 | **Letra de mapa de bits** | `bassText.ts` pinta la letra original; el motor solo tiene bocadillos. |

## Motor

| # | Pendiente | Notas |
|---|-----------|-------|
| M1 | ~~Salidas que dependen del fps~~ | **Hecho** ([ADR-0021](decisions/0021-frame-rate-independent-movement.md)): salidas por el paso entero, sin pasarse del destino en ningún paso de la física, atasco por tiempo y reintento de una salida con una orden nueva. `smoke-adventure` pasa entero (61/61). |
| M2 | **Reloj determinista (21.00d)** | En la rama local `wip/21-00d-deterministic-clock` (1557704): funciona, pero `smoke-flashlight-adventure` baja de 12 a 10 y no se aísla con un solo archivo. Falta pasar las esperas de `smoke-adventure` a tiempo de juego. Resolvería también M1 en las pruebas. |
| M3 | **Fallos de movimiento antiguos (por verificar)** | Anotados en octubre: `approach` de un hotspot devolvía al jugador al inicio; `spawnPosition` de una transición se ignoraba en el renderer; el jugador no pasaba de z ≈ 23.8. Comprobar si siguen. |
| M4 | **Rendimiento de sombras y luz** | Hornear máscaras de sombra de luces estáticas y acumular la luz una vez por pantalla (revisión, punto 8). Medir antes en GPU real de móvil. |

## Contenido y laboratorios

| # | Pendiente | Notas |
|---|-----------|-------|
| C1 | Sombra del marco de la ventana de la habitación | Necesita la luz de la ventana fuera, detrás del cristal. |
| C2 | Niebla del exterior en `adv-town` | `smoke-exterior` falla en la niebla; ya fallaba antes de subir los límites de luces. |
| C3 | Ajustes guardados del afinador | Los rigs del navegador anteriores a `hallway-spill` y `monitor` las recuperan con «Recuperarlas». `lighting/mine.json` duplica la luz de la mina que ya está en `layout/adv-mine.json`: unificar al retirar los laboratorios (21.18). |
| C5 | ~~Oclusión y luz por pieza~~ (pedido del owner, 2026-12-22) | **Hecho** (`ffc7f1d`): `receivesLight: false` en planos, ítems y NPCs; la librería del backlog ya no la ilumina la linterna. Que un plano de primer plano sin `baseZ` tape la luz no hace falta: está delante de todo, y el rayo de una luz de detrás al suelo de detrás nunca lo cruza; lo que se veía era la luz alumbrando la propia pieza. Las piezas con línea de suelo tapan con `castShadow` (como mucho 4 por escena). |
| C4 | Móvil y Safari sin verificar | Temblor del sprite, opciones de diálogo, arrastre en la mochila; Safari/iOS. |

## BASS

| # | Pendiente | Notas |
|---|-----------|-------|
| B1 | ~~Mensajes de ayuda en móvil~~ | **Hecho**: `BassHelp.tsx` y `helpTips.ts`. Falta probarlo en un teléfono real. |
| B2 | ~~Andar sin animación~~ | **Hecho**: `useCharacterTextures` daba una lista nueva en cada pintado y el sprite reiniciaba su clip. Prueba en `characterTextures.test.ts`. |

## Carga (posibles mejoras, 2026-12-26)

Hoy, al entrar en una sala, el motor carga lo suyo y después adelanta en segundo plano las salas a las que se puede ir
desde ella (`useScenePreloader`). La primera carga de BASS hizo 883 peticiones y tardó unos 2 s en local.

| # | Mejora | Notas |
|---|--------|-------|
| P1 | ~~Adelantar la carga en el menú y la introducción~~ | **Hecho** (`preloadScene`). En 4G simulada: partida nueva de 6,3 s a 0,9 s; «Continuar», de 6,4 s a 2,7 s tras 12 s en el menú; introducción, de 9 s a 4,5 s. |
| P2 | ~~Juntar los fotogramas~~ | **Hecho** con paquetes de archivos (`loadImagePacks`, `apps/web-demo/scripts/bass-packs.ts`), que sirven también para los sprites de sala. De 800-1.300 peticiones a unas 90; en 4G simulada, sin esperar en el menú, de 6,3 s a 2,5 s (0,8 s en la segunda visita). |
| P3 | ~~Destinos que la precarga no ve~~ | **Hecho** (`sceneAhead`, `demo-content/bass-full/ahead.ts`): sigue las rutinas que lanza cada sala. Añade sobre todo el final (salas 81 a 85) y las salidas al andén (7 y 13). |
| P4 | ~~Adelantar música y sonidos~~ | **Hecho** (`preloadAudio`, `audioSource`), detrás de las imágenes. En 4G simulada: música al continuar, de unos 4 s a 0,05 s; voces de la introducción, de 0,14 s a 0,02 s. Como mucho, dos pistas por sala. |

- **Llegada corta con el equipo saturado**: con cinco navegadores a la vez, una de cinco veces Foster se paró 3,6 px antes del punto pulsado (`smoke-bass-menu`, «clic sin marco»). Falta ver si también pasa en móviles lentos.

- [Taller de sprites con escenarios](handoff/pixel-lab-scene-plan.md): plan para encajar el personaje del laboratorio en un escenario ajustable (29-12-2026).

- [Controlador del color general (GameLook)](handoff/color-control-and-last-light-robot.md): pendiente de decidir; hoy solo hay atmósfera por escena, efectos de cámara y pantallas antiguas (29-12-2026).

- [Puntero, cursores y ratón/táctil](handoff/pointer-and-cursors.md): la etiqueta de Last Light debe seguir al ratón y usar el cursor de Queen; el hover de hotspots está duplicado en cada demo y no está en el core (30-12-2026).

- **Cielo estrellado y estrella fugaz** (30-12-2026): **actualizado: ya hay una primera versión** (`engine-renderer-r3f/src/lighting/Stars.tsx` y `Moon.tsx`, commits `1778f9a6` y `ae66c3dd`, «a night sky with stars that fall»); revisar qué cubre antes de seguir con esta propuesta. Texto original: no existía en core, renderer ni demos. Lo más cercano son las partículas (`SceneParticleEmitter`: `dust`, `embers`, `fireflies`; máx. 128 por emisor y 4 emisores, con vaivén, sin fijarse al cielo) y los rayos (`WeatherLightning`, destello de pantalla completa). Propuesta: `SceneSky` dentro de `SceneWeather` (con `when`), determinista con el reloj vivo como los rayos: `stars` (densidad, colores, tamaño en píxeles enteros, parpadeo, zona libre del cielo con `PlaneMask` o la parte alta, `depth` negativa) y `shootingStars` (`intervalSec`, `seed`, ángulo, longitud, duración, color; trazo corto con cola que se desvanece). Tipos y validación en `engine-core/.../types/weather.ts`; dibujo en `engine-renderer-r3f/src/lighting/weatherShader.ts`. Decidir si respeta la paleta (BASS y La última luz: colores de la paleta, sin degradados). Candidata para estrenarlo: el título y el exterior de La última luz.

- **La última luz: lo que se ve de fuera desde dentro de la sala de máquinas, demasiado oscuro** (30-12-2026): se refiere a lo que se ve **desde el interior** de la sala de máquinas (`engine-room`, por la puerta abierta y las ventanas), no a estar fuera. Ese exterior debe verse algo más claro, iluminado levemente por la luna y por los relámpagos. Argumento del owner: si se cierra la puerta, la escena se oscurece, y con la puerta abierta ya entra luz por ella, así que lo de fuera no tiene sentido que esté tan, tan oscuro. Revisar el fondo/plano de lo visible a través de la puerta y las ventanas (`demo-content/last-light/index.ts`, `MOON`, atmósfera `night`) y que la luz de la puerta y la de la luna sumen; comprobar que al cerrar la puerta sí baja la luz, para que se note la diferencia.

- [Taller de sprites: cámara libre y modelos grandes](handoff/pixel-lab-camera-and-big-models.md): pan, zoom a detalle, planos de corte, formato libre, vistas guardadas, secciones contiguas y árbol de mallas para renderizar partes de modelos 3D grandes (30-12-2026).

- [Estudio de assets dentro del juego](handoff/in-game-asset-studio.md): paquete `engine-studio` cargado a demanda con `?studio`/`?debug`: importar 3D o imagen en la sala, pixelado nativo con el motor del taller, API para agentes, luces y clima apagables; empezar en La última luz (30-12-2026).

- [Óptica del faro de La última luz](handoff/last-light-lamp-model.md): la lámpara que gira no gusta; opciones para sustituirla por un modelo detallado y pasarlo por el taller (30-12-2026).
