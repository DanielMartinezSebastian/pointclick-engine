# Afinador de escenas

`/lab/scene-tuner` copia las cinco escenas de `ADVENTURE_CONTENT` en un runtime
temporal. Conserva fondo, paredes, overlays, escala, planos, NPCs e ítems. Quita
guiones, hotspots, transiciones y música; no activa persistencia de la aventura.
David se mueve con clic en el suelo o teclado. Solo se guardan borradores del
editor en `pointclick.scene-tuner.v1.<id>`.

## Ajustar y exportar

- Añadir, duplicar o borrar luces, seleccionar una en la lista y arrastrar su
  marcador. El arrastre mantiene su z; los campos X/Y/Z permiten cambiarla.
- Cambiar tipo puntual/foco/área, perfil, color, intensidad, radio, dirección,
  apertura, suavidad y tamaño. El desplegable de variación permite editar
  strength, speed, jitter y seed.
- Ajustar color e intensidad ambiental. Si existen archivos con dark/emissive
  en el directorio de fondos, aparecen los selectores de esas capas.
- Los gizmos muestran el alcance, el cono o el rectángulo de área y las dos
  líneas del suelo que definen depthScale. La posición es la base antes de
  aplicar la oscilación del perfil.
- Editar las filas y alturas de la escala. Se conserva el tope maxHeight de la
  escena, si existe. El bloque de escala se exporta por separado del de luz.
- «Cargar iluminación de la escena» recupera los datos originales de luz y
  escala. No modifica `adventure-content`.

JSON y TypeScript exportan posiciones redondeadas a dos decimales. El comentario
de cada luz en TypeScript indica el píxel correspondiente del fondo en reposo.
JSON admite el bloque `{ lighting: ... }` o el objeto SceneLighting directamente.
Solo se interpreta JSON: no se evalúa código TypeScript importado. Se validan
identificadores únicos, vectores, colores, intensidades, radios y parámetros.
La importación sustituye el bloque de luz completo y conserva la escala actual.

La proyección usa la cámara ortográfica de `adventure-content/layout.ts`
(1920×1080, altura 19.28, posición 0/5.4/25, inclinación −0.24). La conversión de
arrastre incluye el desplazamiento real de la cámara; los gizmos siguen esa
misma proyección. Los tests comparan el resultado con standOn y floorZ.

## Estructura y verificación

- `lab-content/scene-tuner/model.ts`: copias, validación, exportación y geometría
  puras, sin React ni Three.
- `TunerScene.tsx`: GameViewportView y runtime sin guiones. La telemetría escribe
  una referencia desde useFrame; el panel la lee fuera del bucle de render.
- `LightGizmos.tsx`: SVG sobre el canvas, con captura de puntero y zonas táctiles
  de 44 px. Los cambios de escena liberan el runtime y los observadores.
- `SceneTuner.tsx`: controles y almacenamiento protegido por try/catch.

`npm run smoke:scene-tuner` requiere la demo en localhost:3000 (o una URL como
argumento). Prueba arrastre, persistencia, intercambio, cambios en píxeles,
foco/área, cinco escenas y móvil. Capturas en `.playwright-mcp/scene-tuner/`.
El texto 3D del renderer puede necesitar acceso al CDN de fuentes; véase el
diagnóstico de C-003 para ejecuciones dentro del sandbox.

Documentación consultada: guías locales Next 16.2.6 de páginas y componentes
cliente, [useEffect](https://react.dev/reference/react/useEffect),
[hooks R3F](https://r3f.docs.pmnd.rs/api/hooks) y las implementaciones locales de
`/lab/lighting`, `/lab/planes` y `adventure-content/layout.ts`.
