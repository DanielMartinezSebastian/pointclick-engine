# Capacidades del renderer R3F

Paquete `@pointclick-engine/engine-renderer-r3f`. Snapshot: [estado general](README.md).
Contrato exportado: [src/index.ts](../../packages/engine-renderer-r3f/src/index.ts).
Necesita React/ReactDOM, Three, R3F, Drei, Zustand y postprocessing según sus peer dependencies. Rapier es
opcional ([ADR-0024](../decisions/0024-swappable-physics.md)): `physics={rapierPhysics}`, de la entrada `/physics`.

## Viewport e integración

- Escenas con volumen ([guía](../authoring/15-floor-areas-and-volume.md)): cámara propia, decorado y personajes de mallas, sombras,
  escaleras y rampas, y física intercambiable. Se mezclan con sprites.
- `GameViewport` integra el juego; `useGameViewportController` y `GameViewportView` permiten
  separar controlador y presentación. `GameCanvasCore` ofrece una composición de nivel inferior.
- Runtime recibido del host, registro de personajes, escena inicial, configuración de audio,
  interfaz de verbos, conversaciones y globos de texto sustituibles.
- Disposición en contenedor o pantalla completa, adaptación de cámara y ventana de píxeles
  para pantallas pequeñas. Modo pixel art con resolución nativa y orden de pintado coherente.
- Bucle R3F y adaptador de teclado. Ratón, clic para caminar, teclado y gestos táctiles con
  semántica de botón principal/secundario; la aplicación puede aportar joystick e inventario.
- `useGameState`, `useGameActions`, hooks de escena, transiciones, inventario, audio e idioma.
- Precarga de imágenes de escenas/personajes; cálculo de escenas alcanzables para precarga.
  No es un sistema general de streaming, descarga offline o empaquetado de toda la aventura.

Ver [viewport](../../packages/engine-renderer-r3f/src/viewport),
[adapters](../../packages/engine-renderer-r3f/src/adapters) y
[tests de viewport](../../packages/engine-renderer-r3f/src/__tests__/gameViewport.test.tsx).

## Personajes y animación

| Capacidad | Configuración o componente |
|---|---|
| Personaje propio | `CharacterDefinition`, `CharacterSprite`; David como valor histórico por defecto |
| Andar y detenerse mirando | Clips por dirección, `stand`, selección de dirección, espejo horizontal |
| Hablar orientado | `speaking`, `speakingByDirection`; jugador y NPCs |
| Actuar | `actions`, `act.animate`, `useActionClip`, fin de animación para continuar el guion |
| Reposo | `idleLoop`, `idleVariants` con peso, `idlePause` aleatoria; interrupción al hablar/actuar |
| Profundidad | Escala por profundidad y por escena, altura fija de NPC y orden por los pies |
| Superficie | Normales por fotograma, intensidad de normales, luz de borde y volumen aproximado |
| Ítem en mano | `HeldItem`, agarre, espejo y anclajes por fotograma |

`NpcSprite` y `SceneNpcs` representan el estado lógico de NPCs, rutas, poses y habla.
Los compañeros usan rutas que respetan la navegación de la escena. La posición planificada
fuera de pantalla procede del core; el renderer presenta el estado al volver a la sala.
`drawnWhen` separa la presencia interactiva de la representación gráfica alternativa.

Ver [character](../../packages/engine-renderer-r3f/src/sprite/character.ts),
[tests de NPC](../../packages/engine-renderer-r3f/src/__tests__/npcs.test.ts),
[animación del jugador](../../packages/engine-renderer-r3f/src/__tests__/usePlayerWalkAnimation.test.ts),
[rutas](../../packages/engine-renderer-r3f/src/__tests__/npcPath.test.ts).

## Interacción y conversaciones

- Hotspots visibles por condiciones, prioridades de selección, menú de verbos y zonas de uso
  de ítems. Acercamiento y orientación antes de ejecutar la interacción.
- Suelo, muros rotados con huecos y colisión; paredes condicionadas por el estado.
  Movimiento por camino y eventos de final/aborto, deslizamiento junto a paredes.
- Transiciones con requisitos y bloqueos; zonas de drop e ítems colocados en la escena.
- Globos con speaker, posición del personaje, composición de texto y avance/cierre de línea.
  El cierre notifica al core para que los guiones puedan continuar.
- `DialogueChoices`: opciones de conversación, ratón y teclado (flechas, Enter/Espacio, 1–9).
- Textos de interfaz del motor en español/inglés sustituibles por el host; provider y selector de idioma.

Ver [hotspots](../../packages/engine-renderer-r3f/src/__tests__/hotspots.test.ts),
[diálogo](../../packages/engine-renderer-r3f/src/__tests__/dialogue.test.ts) y
[inventario](../../packages/engine-renderer-r3f/src/__tests__/inventoryRuntime.test.ts).

## Escenas y efectos visuales

- Fondo y overlays condicionados; sprites de escena animados; planos 2.5D con profundidad,
  parallax, máscaras poligonales y recortes para puertas y ventanas.
- Oclusión de personajes, orden de sprites por base/pies, descarte de profundidad en píxeles
  transparentes y grupos de cortina para cambios entre encuadres.
- Luces de escena y del jugador, perfiles de luz, halos, oclusión, mapas de normales y profundidad,
  receptores y sombras de sprites/planos. Materiales de ítems y personajes reciben esas luces.
- Foco y desenfoque por capas, cámara fija o de seguimiento, ajustes de encuadre y efectos.
- Capas vivas con rutas y estado, partículas y atmósfera, niebla y efectos meteorológicos;
  composición probada en laboratorios y demos de exterior, bosque, ciudad y mina.
- Selección de calidad, límite de luces y utilidades para presupuesto de rendimiento.
  La tasa de fotogramas depende de escena, dispositivo y recursos; no hay una cifra universal garantizada.

Ver [iluminación](../../packages/engine-renderer-r3f/src/lighting),
[escena](../../packages/engine-renderer-r3f/src/scene),
[tests visuales de lógica](../../packages/engine-renderer-r3f/src/__tests__/lighting.test.ts),
[rendimiento](../../packages/engine-renderer-r3f/src/__tests__/performance.test.ts).
`LayeredScene` es un compositor experimental independiente del runtime global; su presencia
exportada no significa que todas sus opciones estén integradas en `GameViewport`.

## Audio y secuencias

- `attachAudioSystem` conecta eventos, música por escena/estado y un `AudioPort` del host;
  `useAudioSystem` gestiona ese enlace en React. El adaptador Web Audio concreto vive en la demo.
- `CutscenePlayer`: secuencias normalizadas de pantallas, fundidos, animaciones por hoja o parches,
  voces con subtítulos, música/sonido, esperas y salto. Es reproducción de datos importados,
  no compatibilidad directa con todos los formatos de juegos clásicos.
- Las cinemáticas de actores dentro de una escena usan rutas y utilidades de cámara/iluminación;
  la composición y el control del coche de la demo de ciudad pertenecen al host.

Pruebas: [audio](../../packages/engine-renderer-r3f/src/__tests__/attachAudioSystem.test.ts),
[voces](../../packages/engine-renderer-r3f/src/__tests__/cutsceneVoice.test.ts),
[cámara](../../packages/engine-renderer-r3f/src/__tests__/cameraFollow.test.ts).
