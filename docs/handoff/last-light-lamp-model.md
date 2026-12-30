# La óptica del faro de La última luz: de dónde sacar el modelo (30-12-2026)

Petición del owner: investigar de dónde obtener, o si deberíamos crear, el foco y la pieza que gira, con todo el armazón de la luz del faro, para el cuarto del faro. Con el motor de pixelado del taller (`/lab/pixel-character`) y un modelo 3D detallado se podrían crear los assets. Los que hay ahora no le gustan. Solo investigación: no se ha cambiado nada.

## Lo que hay hoy

- **Un modelo hecho a mano con código**: `apps/web-demo/scripts/last-light-optic.mjs` genera un OBJ (`optic`, `cage-front`, `cage-back`) con una lente central abombada, anillos de prismas concéntricos de vidrio y un cuenco de latón por detrás, sostenido por una horquilla. Las 14 barras de la jaula de latón y su primer ángulo (`BARS`, `FIRST_BAR`) están en el script **y** en el sombreador del haz (`app/demos/last-light/Beam.tsx`).
- **Salida**: 48 giros (`OPTIC_TURNS`) en `public/assets/demos/last-light/optic/0..47.png` (128×128), la jaula delante y detrás, y la sala (`demo-content/last-light/index.ts`, `CAGE_AT`, `opticAt`). La luz del haz se calcula por píxel (ángulo respecto a la lámpara y barras de la jaula), no está pintada.
- **Por qué no gusta (a la vista de `optic/12.png`)**: es una rueda de un solo disco de frente, con casi ninguna lectura de **faro**: no se ve la colmena de prismas escalonados de una lente de Fresnel ni la montura de paneles, ni la lámpara dentro. Parece un espejo de mano. Los 48 giros están hechos girando ese disco.

## Qué hace falta que tenga (lo que reconoce el ojo)

Una óptica de faro de orden 3–4 (la «colmena»): **un cuerpo central de paneles** (cada uno una lente de Fresnel con su anillo de prismas), **anillos de prismas por arriba y por debajo** (dioptrías y catadióptricos) inclinados, **marcos de latón** entre paneles, **la lámpara** brillante en el centro, **la base** (pedestal con el mecanismo de relojería o el flotador de mercurio) y **la cúpula** con ventilación. Alrededor, la **linterna**: cristales con montantes de latón (las barras de la jaula), galería y techo.

## Opciones

### A. Usar un modelo del que ya existe (rápido, con atribución)
| Modelo | Licencia | Notas |
|---|---|---|
| [Lighthouse 1st Order Fresnel Lens (darryldmps, Sketchfab)](https://sketchfab.com/3d-models/lighthouse-1st-order-fresnel-lens-a5678ee7b33c4966ae289f06f6180565) | CC BY (atribución) | Unas 30k caras; lente de primer orden, la que más se parece a lo que se quiere. Verificar en la página que se puede descargar y los archivos que trae. |
| [Seijins Fresnel Lens (SeijinWright)](https://sketchfab.com/3d-models/seijins-fresnel-lens-free-version-0b119f8742504d88aaf08dd771a26467) | «Free Standard» (no es CC) | Más ligero. La licencia no es abierta: mejor descartarlo. |
| [Lighthouse Lamp (Laurie Annis)](https://sketchfab.com/3d-models/lighthouse-lamp-5270dfbf19ca427b973ad50556aaa857) | sin confirmar | Incluye una lente; mirar licencia. |
| [Free Old Style Lighthouse Assets](https://www.sketchfab.com/3d-models/free-old-style-lighthouse-assets-fixed-ad450ca49c0c4ef3831059039191509a) | sin confirmar | Podría traer una linterna completa; mirar licencia y contenido. |
| [Fresnel Lens (Free3D)](https://free3d.com/3d-model/fresnel-lens-for-lighthouse-2371.html) y similares de CGTrader/Superhive | «royalty-free» propio | No es CC; para un repositorio abierto, mejor evitarlos. |

- No hay una opción **CC0** clara de lente de Fresnel de faro; la más cercana es la de darryldmps (CC BY).
- Esto encaja con cómo se hizo el robot (CC0) y con lo anotado sobre licencias de arte de plantilla (CC0 frente a CC BY 4.0, pendiente): un CC BY exige **añadir la atribución** en créditos y en `public/assets/lab/pixel-character/README.md`.
- Los modelos de Sketchfab traen su propia escala y materiales PBR y no se adaptan solos al estilo: pasarlos por el taller (toon, 3 bandas, paleta del juego) y **vestirlos con latón y vidrio** del juego.

### B. Modelarla nosotros (más control, sin licencia)
- Dos vías. La primera es **mejorar `last-light-optic.mjs`**: añadir la colmena de paneles con prismas escalonados (perfiles de revolución con dientes), anillos superior e inferior inclinados, la lámpara y el pedestal. Se queda en código, reproducible y sin licencia, pero el diseño depende de mí.
- La segunda es **Blender** (hay conexión MCP, pero **no está abierto ahora**: `localhost:9876` rechaza la conexión): construir con modificadores (arrays circulares, bisel) la óptica, la jaula y la cúpula, y exportar GLB. Más fácil de afinar a ojo y con el pivote en su sitio.
- Ventaja: se hace a la medida del sprite (128×128) y de la jaula (`BARS` = 14), y los giros salen exactos.

### C. Que lo pinte Codex (la cola de imágenes)
- Un frame pintado de la óptica de frente y de tres cuartos, pero **no gira**: para 48 giros se necesita 3D. Sirve **como referencia** de diseño (qué ver en la colmena) más que como asset final. Se puede pedir una hoja de referencia (frente, tres cuartos, perfil) a Codex para guiar el modelado o para comparar con el render.

## Recomendación

1. **Modelar en Blender o mejorar el script** una óptica de orden 3 (paneles, anillos de prismas, lámpara, pedestal) y **usar la de darryldmps (CC BY) como referencia** de forma y proporciones, o como punto de partida si la licencia y el archivo lo permiten. Es lo que mejor protege el estilo y no ata la plantilla a una licencia.
2. Pedir a Codex una **hoja de referencia** del diseño (óptica y linterna en frente, tres cuartos y perfil) para fijar la forma antes de modelar.
3. Pasar el modelo por el taller (estilo toon o plano, paleta de las salas, 48 giros, lienzo 128, contorno ninguno) con `scripts/last-light-optic.mjs` adaptado (el flujo de OBJ para el laboratorio ya existe) y comprobar que las barras de la jaula coinciden con el sombreador.
4. Antes de nada, abrir Blender si se va por esa vía, o confirmar la licencia de la lente de darryldmps (CC BY) y bajarla desde el navegador con la sesión del owner.

## Dudas

- ¿Un modelo ajeno CC BY con atribución, o todo propio?
- ¿La linterna (jaula y cristales) también se cambia, o solo la óptica que gira? Hoy la jaula son 14 barras con aros y techo.
- ¿Estilo de la óptica: **realista y detallado** (colmena visible) o más **dibujado** (3 bandas y pocas piezas)?

## Hecho (30-12-2026)

- Modelada en Blender (`apps/web-demo/assets-src/blender/last-light-optic.blend` y `.glb`): ocho paneles de Fresnel con anillos de prismas, lámpara, pilares, tiers de prismas por debajo, pedestal y **cúpula de media esfera**, en **cobre viejo** (mate, oscuro, para que la luz del taller no lo lleve a marfil). Dos puntos invisibles fijan la misma caja que la jaula, así que encaja con ella.
- `scripts/last-light-art.mjs optic` usa ese GLB si existe (si no, el OBJ hecho por código) y regenera `public/assets/demos/last-light/optic/0..47.png` y la jaula. Tarda unos 2 minutos con el servidor en marcha: `node apps/web-demo/scripts/last-light-art.mjs http://localhost:3000 apps/web-demo/assets-src/blender optic`.
- La óptica mide unos 40 px de ancho frente a los 60 de la jaula (a propósito, como en un faro real). `LENS`, `CAGE_AT` y las 14 barras no han cambiado, así que `Beam.tsx` sigue valiendo; si se cambia la jaula, ajustar `glass()`, `bars()` y la exclusión de `air()`.
- Pendiente: los prismas altos se leen poco a 128 px y la simetría de 8 paneles hace que se repita cada 6 giros (la rotación se nota menos que con el disco anterior); se puede subir a 12 paneles o añadir un detalle que rompa la simetría (una banda o el mecanismo de relojería en el pedestal).
