# ADR-0012: Iluminación por capas y efectos de cámara

**Status**: accepted (aprobado por el owner el 2026-12-14)
**Date**: 2026-12-14

## Context

El owner quiere que el personaje pueda llevar una linterna e iluminar la escena, y efectos de cámara con poca profundidad de campo (desenfoques controlados). Se implementa primero en three.js, pero no debe cerrar la puerta a otros renderers.

Estado del renderer R3F: todo está sin iluminar. El fondo es un plano con su imagen y los sprites usan `MeshBasicMaterial`. Las luces de three.js no sirven tal cual: un fondo pintado no tiene geometría a la que iluminar, y su profundidad en el buffer es constante.

## Decision

1. **La iluminación es dato en el core; el cómo se pinta es del renderer.** El core declara la luz de cada escena y las luces que lleva el jugador, con condiciones como el resto del contenido (`when`). El renderer decide cómo componerlo.
2. **Modelo de capas por escena** (todas opcionales; sin `lighting`, la escena se ve como hoy):
   - `ambient`: color e intensidad de la luz general (la "oscuridad").
   - `dark`: versión oscura **pintada** del fondo. Sin ella, el renderer la calcula oscureciendo el fondo con `ambient`.
   - `emissive`: máscara de lo que brilla por sí solo (lámparas, pantallas, lava) y no se apaga con la oscuridad.
   - `lights`: luces de la escena (`point` o `spot`), en coordenadas de mundo, con `when`.
   - Mapas auxiliares, a medio plazo: `depth` y `normal` del fondo.
3. **Composición de referencia**, independiente del renderer: `color = mix(dark, lit, clamp(luz + emisivo))`, donde `luz` es la suma analítica de cada fuente (caída radial; cono para `spot`). Los sprites se tiñen con la luz evaluada a la altura de sus pies. Esta función se escribe una vez como **función pura en el core**, para que la usen los tests, los renderers sin shaders y las condiciones de juego.
4. **Luz del jugador**: la linterna es una luz `spot` unida al jugador, orientada según la dirección del sprite (norte, sur, este u oeste), con un giro suavizado. Se enciende por condición (`hasItem("flashlight")` y un flag), sin código propio del juego.
5. **Efectos de cámara como dato**: `camera.effects` con viñeta, grano, aberración cromática y foco. El foco tiene dos modos:
   - `layers` (ya): desenfoque por capas. Fondo, overlays de primer plano y sprites con su radio de desenfoque; el enfoque se puede animar entre capas.
   - `depth` (a medio plazo): profundidad de campo real con el mapa `depth` del fondo.
6. **three.js**: `ShaderMaterial` propio para el fondo (capas y luces analíticas, hasta 8) y uniforme de tinte en los sprites. Para los efectos de pantalla, `@react-three/postprocessing` como dependencia nueva del renderer. A medio plazo, el shader del fondo escribe `gl_FragDepth` desde su mapa `depth`: así funcionan la profundidad de campo de la librería (que admite una textura de profundidad propia) y la oclusión de sprites detrás de objetos pintados.
7. **Calidad por niveles** (`low`, `medium`, `high`): número de luces, resolución del desenfoque y efectos activos, para móvil.

## Consequences

- Campos nuevos y opcionales en la escena (`lighting`, `camera`) y en el jugador: cambio aditivo, versión menor.
- El pipeline de arte crece. Cada fondo con luz necesita su versión oscura y su máscara emisiva (las dos por edición con imagegen). Los mapas `depth` y `normal` salen de un modelo de estimación de profundidad, no de imagegen.
- Los shaders no son portables entre plataformas (GLSL, WGSL, SkSL, el lenguaje de Godot, HLSL). Lo portable es el dato, la función pura de luz y las imágenes auxiliares. Cada renderer reimplementa unas pocas líneas de composición.
- Se abre la puerta a puzzles de luz (`cond.lit(...)`: un hotspot solo se ve iluminado) con la función pura del core.
