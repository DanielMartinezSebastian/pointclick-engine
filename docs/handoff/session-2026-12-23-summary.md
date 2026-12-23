# Jornada del 2026-12-23: aventuras clásicas sobre el motor

Objetivo del día: validar el motor con un juego tipo SCUMM. Se usó como referencia *Beneath a Steel Sky* (BASS,
freeware de Revolution) en `/demos/bass-ref`, y se llevó al motor lo que hiciera falta. Trabajaron Claude y Codex.
La evaluación de qué falta está en [`engine-evaluation-classic-adventures-2026-12-23.md`](engine-evaluation-classic-adventures-2026-12-23.md).

## Demos nuevas

- `/demos/observatory`: miniaventura original («El observatorio apagado»).
- `/demos/bass-ref`: Anchor y Travelco de BASS, con fondos, máscaras, rejilla de paso, Foster, Joey, Trevor y Billy,
  textos en español, cursores, barra de objetos, selector de diálogo, efectos y música. Arte extraído con
  herramientas propias (`C:\COMPARTIDO\bass-ref-local\tools`). Errores ya cometidos y cómo evitarlos:
  `apps/web-demo/demo-content/bass-ref/README.md`.

## Motor: core (`engine-core`)

- **Escena:** sprites con animaciones (`GameScene.sprites`), `act.animate` (jugador, NPC o sprite) y `pixelArt`
  (rejilla de píxel del fondo).
- **NPCs:** acompañantes (`npc.follow`), `act.npcWalkTo` con ruta y reposo aleatorio con pesos.
- **Llegada:** `approachFacing` y `act.face`; el personaje llega y se gira como con `fnTurnTo`.
- **Arreglo:** el paseo en curso se descarta al cambiar de escena (Foster ya no se queda trabado).

## Motor: renderer (`engine-renderer-r3f`)

- **Personaje:**
  - reposo por dirección (`stand`), acciones de un solo pase (`actions`) y hablar por dirección
    (`speakingByDirection`);
  - bocadillo enchufable (`speechBubble`);
  - `PixelArtCharacters`, para que los personajes caigan en la rejilla de píxel.
- **Táctil (`useTouchMouseButtons`):**
  - toque = clic izquierdo; pulsación larga o dos dedos = derecho;
  - arrastre para mover la vista;
  - modo lupa: el toque solo apunta, como el hover.
- **Pantalla completa en el móvil:** `pixelWindowLayout`, `pixelWindowOffset` y `clampPixelWindow`, para escalar de
  forma uniforme, recortar y seguir al jugador.
- **Canvas:** prop `dpr`, para resolución exacta en móviles de 3x.
- **Rayo:** el de los toques reenviados usa su posición en pantalla. En Android, cada toque caía en el mismo sitio.
- **Carga:**
  - precarga de la escena actual y de las vecinas (`useScenePreloader`, `scenePreload.ts`), con la caché de
    imágenes de three.js;
  - la cortina se baja al montar el visor y en cualquier cambio de escena, también los de un guion, y solo sube
    cuando la escena está entera.
- **Audio:** la música de la escena inicial suena aunque la escena se fije antes de conectar el audio.

## Plataforma web (`apps/web-demo/app/lib`)

- **Audio desbloqueado de verdad en el móvil.** Con el dedo, `pointerdown` no cuenta como gesto: la música se
  rechazaba y no volvía a intentarse.
  - se escuchan todos los gestos válidos;
  - la música se reintenta hasta que suena;
  - la URL que se guarda es la pedida, así que un fundido cruzado ya no reinicia la pista.
- **Joystick:** sin el modo flotante cuando la pulsación larga es «usar» (`floating`) y con la zona táctil del tamaño
  de su base (`centered`).

## Pruebas e infraestructura

- **Smoke de la aventura:** espera a que termine el paseo (`data-walking`).
  - Queda intermitente en la plaza: un paseo hacia un destino inalcanzable no termina.
- **Test de forest:** los generadores de `assets-src` se prueban con `node --test`, fuera de Vitest.
- **Herramientas de prueba en móvil:** con Playwright, toques y joystick por CDP y WebKit instalado. Viven en el
  scratchpad de la sesión.

## Pendiente

- Confirmar con el dueño qué le parece incompleto de Joey: los datos del juego están completos (ver la evaluación).
- Comparación visual con ScummVM: aparcada por decisión del dueño.
- Lo que propone la evaluación.
