# ADR-0015: Fuentes de luz con carácter, planos de escena con huecos y fondos vivos

**Status**: accepted (el owner aceptó las cuatro decisiones de la Fase 20 el 2026-12-14)
**Date**: 2026-12-14

## Context

Con luz por capas (ADR-0012), capas recortadas y animadas (ADR-0013) y el laboratorio de planos (ADR-0014), el owner pide aprovecharlo de forma recurrente:

1. Luces colocadas donde el fondo pinta sus fuentes (lámparas, farolas, pantallas, lava), con el ambiente más bajo para que destaquen.
2. Fuentes con carácter: bombillas que parpadean, llamas (fuego, velas, candiles) con un vaivén aleatorio, y paneles LED.
3. Huecos en puertas, muros y ventanas, con varias capas, por los que el personaje pasa y que dejan ver zonas ocultas.
4. Fondos vivos detrás de los huecos: en el heap, el río de magma recortado y sustituido por una capa con desplazamiento, letras hexadecimales que corren por el magma e iluminan la escena.

Más adelante: niebla entre capas o por distancia, lens flare (linterna y soles, con un árbol delante que lo tamice) y neones como formas y materiales.

## Decision

1. **Perfiles de luz como dato** (`SceneLight.profile`), con su fórmula pura en el core, igual que `flickerFactor`, para que otro renderer la reproduzca:
   - `steady`: sin variación (lo de hoy).
   - `bulb`: casi estable, con caídas breves y raras y un zumbido muy leve.
   - `flame` (fuego, vela, candil): ruido de baja frecuencia suma de 2–3 octavas sobre la intensidad, pequeño temblor de posición y del radio, y color que se calienta al bajar. Parámetros: `strength`, `speed`, `jitter`.
   - `led`: estable y frío, con un parpadeo de PWM muy sutil opcional.
   Todo determinista con una semilla por luz y el tiempo del `ClockPort`.
2. **Luz de área** (`kind: "area"`): un rectángulo con caída suave desde sus bordes, para paneles LED, pantallas y ventanas.
3. **Planos de escena** (`planes`), sobre las conclusiones del ADR-0014:
   - Cada plano es una imagen con transparencia (el recorte define el hueco), con una profundidad que fija su parallax y su radio de foco automático.
   - **Orden frente al jugador según sus pies**: un plano tiene una línea de suelo (`baseZ`). Si el jugador está detrás de ella, el plano se pinta delante de él (marcos de puerta, columnas, muros). Así pasa por un hueco y queda enmarcado.
   - Hotspots, zonas e ítems pueden pertenecer a un plano y se mueven con él.
   - Las luces se proyectan sobre cada plano con su desplazamiento.
   - La cámara sigue siendo ortográfica; el parallax lo da un seguimiento suave y limitado del jugador (opcional por escena).
4. **Capas vivas**: un plano puede ser un shader en vez de una imagen.
   - `flow`: textura que se desplaza siguiendo un mapa o una dirección (el magma).
   - `glyphs`: corriente de caracteres de un atlas que recorre una polilínea, con su velocidad y su brillo (las letras hexadecimales del río).
   - Una capa viva puede **emitir luz**: un conjunto de luces que la acompañan (puntos que se mueven por la polilínea o una luz de área que late con ella), para que el magma ilumine la escena.
5. **Máscaras como polígonos normalizados en datos** (portables a cualquier renderer), o PNG con transparencia cuando el borde es complejo. El arte de detrás (lo que se descubre por un hueco) se pinta aparte y limpio, con márgenes para el parallax.

## Consequences

- Campos opcionales nuevos (`profile`, `kind: "area"`, `planes`): cambio aditivo, versión menor. Las escenas sin ellos no cambian.
- El pipeline de arte crece: versión oscura y máscara emisiva por fondo (ADR-0012), y para cada hueco un recorte y un fondo limpio detrás (ADR-0014).
- Portabilidad: perfiles y polígonos viajan como dato y fórmula; las capas vivas son shaders y cada renderer las reimplementa. En Canvas 2D se degradan a una textura que se desplaza.
- Nota (20.15): un plano puede llevar `depthMap`, un mapa de profundidad en grises (negro = con el fondo, blanco = `depth`), y entonces se desplaza por píxel en el shader (parallax de dos pasos) en vez de entero. Así el suelo de una vista trasera queda pegado al umbral del hueco y solo se mueve el fondo. Aditivo: sin `depthMap`, todo igual.
- Queda fuera, anotado para después: niebla por capas y por distancia, lens flare con oclusión, neones como formas y materiales.
