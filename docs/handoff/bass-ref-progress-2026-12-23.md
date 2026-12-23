# BASS: continuación de Codex

Fecha: 2026-12-23. Complementa `bass-ref-next-steps.md`, que se conserva intacto.

## Copia persistente fuera de git

`C:\COMPARTIDO\bass-ref-local\` contiene `tools`, `bass-dl`, `sky-src`, `bass-out` y `shots`.
El SHA-256 de `sky.dsk` coincide con el de la carpeta temporal original.
`README.md` en esa carpeta explica cómo regenerar los assets y las correcciones de los extractores.
Los datos y las herramientas ya no dependen de la sesión temporal de Claude.

El arte y los WAV siguen en `apps/web-demo/public/assets/demos/bass-ref/`, ignorado por git.
No se han añadido assets al índice ni se ha publicado la demo.

## Pasos realizados

1. Tests del renderer para `speakingByDirection`, incluido el fallback y el espejo. El paso de
   movimiento se ha extraído a `npcMotion.ts` y tiene pruebas de orientación, llegada, velocidad,
   altura, delta largo y reposo.
2. `npcPath.ts` usa `findPath` con el mismo suelo, walkmesh, agujeros, muros condicionales y objetos
   con colisión que el jugador. El acompañante recorre los puntos y recalcula al cambiar destino
   u obstáculos. No declara llegada a un destino inaccesible por alcanzar una ruta parcial.
   Su entrada elige un punto cercano transitable, evitando superponerse al jugador.
3. `createIdleScheduler` en el core, con azar inyectable, pesos y pausas. `idleVariants` / `idlePause`
   en `CharacterDefinition`; `NpcSprite` interrumpe los gestos al hablar, andar o actuar.
   Trevor y Billy usan esta capacidad en lugar del bucle fijo.
4. Joey tiene diálogo en ambas salas con textos extraídos de `JOEY_BELLEVUE` (`0x313b`), puede
   analizar revista, ancla y billete, y permite pedir la soldadura desde su conversación.
   El store conserva posiciones móviles y desplaza sus hotspots sin modificar el contenido.
5. Se ha añadido `sounds.mjs` a las herramientas locales: exporta el PCM mono de 8 bits con su
   tasa original a WAV. Se conectan puerta, soldadura y caída del ancla al puerto web existente.
   También se ha reparado el cableado genérico que faltaba: `act.playSfx` despachaba un comando
   sin executor y `attachAudioSystem` no escuchaba `audio:sfxRequested`.
6. API documentado en `docs/authoring/09-classic-animation.md`, su índice y el contrato v1.
7. Recorrido visual con `play.mjs`: Billy sale, Joey suelda, se recoge el ancla, Billy vuelve;
   revista por billete, recogida del billete, clic derecho sobre el globo y menú de Joey.
   Las capturas muestran billete y ancla en el inventario al terminar.

## Corrección encontrada durante la validación

El extractor fijaba las coordenadas de todos los frames de `hook_seq` al compact inicial,
como si fuera `fnRunFrames`. El original usa `fnRunAnimMod`, que mueve el objeto con cada frame.
Se ha corregido `actors.mjs`, regenerado `actors.json` y desplazado la caja de recogida del ancla.
La caída ahora va de la fila 101 a la 158 y termina dentro de la caja clicable del suelo.
Un test verifica esta regresión.

## Validación

- Core: **925 tests** pasan.
- Renderer: **309 tests** pasan.
- Contenido: **20 tests** pasan, incluidos **7 de BASS**.
- `npm run build:packages`: pasa; las demos consumen los `dist` regenerados.
- `npm run typecheck`: pasa.
- Build de producción de Next.js: pasa con red disponible para descargar las fuentes.
  Avisos existentes de trazado amplio de archivos en `/lab/exterior` / `next.config.ts`.
- `npm run lint`: sin errores; cuatro avisos en generadores de city-cinematic / night-forest.
- `npm test`: suites de paquetes pasan; en la app pasan 334 tests en la ejecución global,
  pero falla `assets-src/generated/forest-lib.test.mjs` por no contener una suite de Vitest.
  Es el fallo ajeno al trabajo ya indicado en el relevo original.
- `npm run smoke`: demo principal **69/69**, mínima **8/8**; aventura **17/19**.
  La aventura no consigue volver desde la casa noreste del pueblo a la habitación y después
  agota el tiempo esperando un menú. No se han modificado sus escenas ni sus scripts.
- Recorridos de BASS sin errores de consola.
- WAV de puerta verificado en Chromium: promesa de `HTMLMediaElement.play()` resuelta, duración
  de 0,187416 s. Se dispara una vez al cruzar la transición, también con teclado.
- WAV de soldadura y caída verificados en Chromium: 0,447151 s y 0,583733 s.
  La instrumentación de audio detectó que `BassVerbs` lanzaba dos guiones al repetir su efecto
  React Strict Mode; ahora la elección automática solo se despacha una vez por montaje.
  La repetición final registra exactamente **15 disparos de soldadura y una caída**, todos
  con reproducción iniciada, sin errores de consola.
- Comparación a **1600×1152** con fondos originales extraídos: error medio de canal **1,76**
  en Anchor y **1,46** en Travelco; **2,49 %** / **2,06 %** de píxeles superan diferencia 12.
  Estas cifras incluyen personajes y objetos añadidos sobre el fondo, por lo que no son una
  afirmación de igualdad exacta del juego completo.

Las capturas, mapas de diferencias y scripts de repetición están en `output/bass-ref/` (ignorado)
y se conservan también en la copia local `bass-ref-local/validation/`.

## Pendiente real

- **Música reproducible**: `sounds.mjs` preserva `section-3-music-gm.bin`, pero es un banco de
  secuencias GM/MT-32, no PCM ni un archivo MIDI estándar reproducible por el navegador.
  Falta convertir sus secuencias y sintetizarlas; no se ha sustituido por música inventada o remasterizada.
- **Comparación dinámica con el ejecutable original**: se han comparado fondos y recursos
  extraídos y recorrido los puzles en el motor. No se ha ejecutado ScummVM ni grabado el mismo
  recorrido del original para contrastar tiempos, poses y trayectorias fotograma a fotograma.
- El globo permanece silencioso: su script original no dispara un efecto de sonido.
- `act.npcWalkTo` con espera debe apuntar a una región accesible; un destino permanentemente
  aislado no notifica llegada. El movimiento de NPC sigue requiriendo `follow` y el renderer.

## Commits por paso

- `21344ef` tests y función pura de movimiento.
- `885e00c` navegación de acompañantes.
- `1905a6e` reposo aleatorio del motor y personajes de la demo.
- `1a62047` diálogos de Joey y targets móviles.
- `28e589e` efectos originales y cableado de audio.
- `2505ec3` documentación del API.
- `12e4b48` correcciones encontradas al validar: caída, caja de recogida, aparición del NPC,
  efectos de transición sin duplicación y ajustes de lint en los componentes de BASS.
- `bef384d` selección automática de verbos una sola vez bajo React Strict Mode.

Los cambios previos del owner y el documento de relevo original no se han modificado ni incluido
en estos commits. No se ha hecho push.
