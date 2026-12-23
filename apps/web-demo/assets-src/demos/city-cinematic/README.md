# Kit inicial: cinemática urbana

> **Siguiente trabajo para Codex: [PENDIENTES-CODEX.md](PENDIENTES-CODEX.md)** (lo que necesita Claude, por prioridad).

**Ampliación de movimiento:** [coche v2, ruedas y rig](motion/README.md). Versión
independiente con pasos de rueda, dirección, cinco clips de muestra y 16 cámaras;
conserva los archivos v1 que pueda estar utilizando la demo.

Preproducción del ejemplo solicitado por el owner el 2026-12-22. No está servido
en la app, no modifica Adventure y no incluye todavía un reproductor de cinemáticas.
Plan: [fase 23](../../../../../docs/phases/phase-23-city-cinematic-demo/README.md).

## Archivos

| Recurso | Uso y estado |
| --- | --- |
| `references/city-night-concept-v1.png` | Referencia de dirección artística; tiene iluminación pintada. No es un fondo que demuestre luz dinámica. |
| `references/car-turnaround-v2.png` | Ocho vistas de referencia iteradas. No es aún un atlas con recortes/pivotes validados ni una animación de ruedas. |
| `textures/brick-albedo-v1.png` | Borrador de albedo de ladrillo, aplicado a las mallas. Validar costuras y densidad al repetir. |
| `textures/concrete-albedo-v1.png` | Borrador de albedo de hormigón para columnas, aceras y fachadas. Validar a la resolución final. |
| `models/city-block-v1.glb` | Mini ciudad autocontenida con texturas: pórtico, cinco edificios, calles, coche, tres cámaras y dos focos. |
| `models/car-blockout-v1.glb` | Coche separado, sin las texturas de ciudad que no utiliza, con sus dos focos. |
| `models/*.gltf` y `*.bin` | Versiones legibles con texturas externas relativas, equivalentes a los GLB. |
| `models/build-manifest.json` | Conteos y tamaños del blockout. |
| `sequence-v1.json` | Propuesta de 26 segundos, ruta y cuatro planos; datos de previs sin evaluador. |
| `prompts.json` | Prompts de generación/edición y procedencia. |
| `manifest.json` | Dimensiones, alfa y hashes de los PNG seleccionados. |

Se pueden abrir los GLB en Blender o un visor compatible. Metros, Y arriba y
coche hacia +X. El pórtico tiene huecos y siete columnas reales. Los demás edificios
son volúmenes de cajas con ventanas superpuestas y tejados, sin interiores.
El coche es una maqueta geométrica: refinar su silueta y UVs antes de presentarlo
como el coche final del turnaround.

Los extras `render.castShadow` / `receiveShadow` son metadatos de autoría; el
importador debe convertirlos a propiedades del renderer. Las luces usan
`KHR_lights_punctual`; glTF no fija sombras. Ajustar su pitch, exposición y alcance
con la cámara real. El brillo emisivo de ventanas no crea luces por sí mismo.

El generador comparte geometría, pero no fusiona/instancia todos los objetos:
38 mallas compartidas y 248 nodos no equivalen a 38 draw calls. Optimizar después
de aprobar la composición. No se ha medido rendimiento ni validado visualmente el
GLB en un visor 3D. Las comprobaciones actuales son estructurales offline.

## Reproducción

Desde la raíz del repo, sin levantar el servidor:

```sh
node apps/web-demo/assets-src/generated/city-cinematic.mjs
node apps/web-demo/assets-src/generated/city-cinematic-manifest.mjs
```

El primer script regenera modelos a partir de primitivas Three y los PNG existentes.
Comprueba buffers, índices, normales unitarias y referencias. El segundo registra
los PNG y valida transparencia del turnaround y continuidad temporal del guion.
También abre ambos GLB con GLTFLoader y decodifica sus PNG con un adaptador offline,
verificando cámaras y que ambos focos miren hacia +X, sin usar WebGL ni navegador.
No sustituyen un validador completo de glTF ni la aprobación visual pendiente.
No se ejecutaron smokes ni se recompilaron los paquetes durante esta preparación.

## Procedencia

Imágenes generadas con la herramienta integrada `image_gen`; no se descargaron
packs de terceros. Los prompts y la iteración de dos vistas del coche quedan
registrados. La geometría y los UVs son procedurales del proyecto. No se atribuye
a estos PNG una licencia de un pack externo ni se garantiza que una nueva llamada
de IA reproduzca los mismos píxeles. Conservar los originales y su manifiesto.

Los albedos son candidatos de material, no mapas de normales ni assets certificados
de pixel perfect. Aplicar texturas de color como sRGB; usar normales de geometría
para la forma principal. Las normales de detalle y máscaras emisivas definitivas
quedan pendientes. Copiar solo los recursos aprobados a `public/assets/` cuando
se integre la demo.
