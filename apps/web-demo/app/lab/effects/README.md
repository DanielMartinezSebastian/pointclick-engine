# Laboratorio de efectos nuevos

Ruta `/lab/effects`. Junta en una sola vista los efectos de ADR-0022 y ADR-0023 sobre las láminas de la
cinemática urbana (`/demos/city-cinematic`), con el mismo coche y el mismo reloj:

- **Clima de pantalla** (ADR-0023): siete climas de partida (despejado, bruma nocturna, lluvia, tormenta, nieve,
  ceniza, haces de luna) y deslizadores para bruma, altura, precipitación, intensidad, viento, haces, relámpagos y
  velo. Los colores son de noche: la bruma y la lluvia no reciben la luz de la escena.
- **Luz** (ADR-0022): «en el mundo» (3D, sobre la geometría de la lámina) o «en la imagen» (2D, como las escenas
  pintadas) y la intensidad del ambiente. Con el coche en la esquina se ve la diferencia: en el mundo el haz se
  queda en el asfalto y sigue el giro.
- **Coche**: faros, su intensidad, el brillo de las lentes (anclado al dibujo de cada fotograma) y los halos de la
  escena (farolas, neón), tapados por la carrocería, las columnas y los árboles.
- **Cámara**: viñeta y grano.

No guarda nada ni toca la cinemática: los ajustes viven en la página (`lab-content/effects/model.ts`, puro y
probado). `e2e/smoke-lab-effects.mjs` recorre climas, espacio de luz y faros, y comprueba que cada cambio cambia la
imagen.
