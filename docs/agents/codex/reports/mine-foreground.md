# Mina v2 — rocas de primer plano con oclusión

**Estado**: hecha, pendiente de revisión visual del owner.
**Origen**: petición directa del usuario sobre las rocas señaladas en `mine-tunnel/v2.png`.
No se ha creado ni modificado una ficha de la cola de opus; C-007 a C-010 siguen pendientes de revisión.

## Archivos

- `apps/web-demo/app/lab/foreground/{page.tsx,ForegroundLab.tsx,ForegroundScene.tsx,foreground.module.css,README.md}`.
- `apps/web-demo/lab-content/foreground/mine.ts`.
- `apps/web-demo/public/assets/lab/foreground/mine/{original-v2.png,clean-v1.png,README.md}`.
- `apps/web-demo/assets-src/generated/raw/mine-tunnel-clean/v1.png` (copia fuente, raw ignorado).
- `e2e/smoke-foreground.mjs`.
- Este informe y aviso añadido a `docs/agents/codex/NOTES.md`.

## Qué hace

`/lab/foreground` monta la mina v2 en el renderer real. Los grupos izquierdo y derecho son
dos planos independientes con máscaras UV, recortados de los píxeles de la v2 original.
Las rocas siempre quedan delante de David, también al caminar hacia la cámara.
El suelo reconstruido cubre las rocas originales debajo, permitiendo separar las capas.

La prueba permite caminar con clic/WASD, colocar a David al fondo y cerca de la cámara, comparar
con/sin oclusión, mostrar el suelo limpio y activar seguimiento/parallax. Expone los datos
de `ScenePlane` para copiarlos. Controles de 44 px y distribución adaptada a móvil.

## Decisiones y alcance

- Se usó `mine-tunnel/v2.png`, sin las marcas verdes de la captura del usuario.
- Una edición integrada con imagegen reconstruyó el suelo. Fuente y resultado son 1672×941,
  sin redimensionar. Procedencia, resumen del prompt y SHA-256 en el README de los assets.
- Se conservaron los originales y variantes existentes. El resultado nuevo vive en
  `raw/mine-tunnel-clean/v1.png` y se copió a una carpeta pública nueva.
- Las rocas conservan la imagen original. El montaje usa la imagen generada solo bajo
  las máscaras del suelo y su margen, evitando cambios generativos en el resto del escenario.
- Se trazaron contornos específicos y se añadió cobertura de antialias: 8 px en el suelo,
  2 px en la roca, para eliminar restos de contorno al mover/ocultar el primer plano.
- Corrección solicitada por el usuario: las rocas siempre deben quedar delante. Se elimina
  `baseZ` del modo normal y se mantiene `depth` positivo, con mínimo 0.00001 incluso a cero
  parallax. La primera versión ordenaba por los pies y permitía que David atravesara visualmente
  las rocas al avanzar; ese comportamiento queda sustituido. El bypass del lab usa `baseZ: 0`.
- Se reutilizó el motor y la base de estilos del laboratorio de iluminación. Sin dependencias
  nuevas, cambios de paquetes, `next.config.ts`, cola de imágenes ni grafo de la aventura.
- Se siguió la autorización directa de montar este primer caso. La mina todavía no forma
  parte del recorrido jugable; se entrega una prueba funcional aislada y los assets reutilizables.

## Validación

- `npm.cmd run typecheck`: salida 0 (core, renderer y demo).
- `npm.cmd run lint -w apps/web-demo`: salida 0, sin errores ni avisos.
- `node e2e/smoke-foreground.mjs`: salida 0, comprobaciones de píxeles sobre el canvas real.

Salida del smoke final:

```text
PASS left back: 1676 píxeles cambian al desactivar la oclusión
PASS left front: 3306 píxeles cambian al desactivar la oclusión
PASS right back: 1116 píxeles cambian al desactivar la oclusión
PASS right front: 2712 píxeles cambian al desactivar la oclusión
PASS las rocas siguen delante tras caminar hacia la cámara
PASS ambas esquinas descubren el suelo reconstruido
PASS seguimiento y parallax cambian la composición
PASS clic para caminar y ninguna escritura de partidas
PASS móvil sin desbordamiento horizontal; cero errores de consola/red
```

Los presets esperan la posición real de David antes de comparar. Las diferencias se miden en
la franja inferior de cada esquina: tanto al fondo como cerca de la cámara aparecen partes
tapadas al desactivar la oclusión. Se camina además hacia el borde para comprobar la regresión.
El límite visible detiene los pies en z≈30.75; el smoke espera z>30.5, por delante de la antigua
línea. El primer intento esperaba z>31 y se ajustó al límite real sin modificar el motor.
También se comprueban desplazamiento de cámara, suelo limpio,
clic para caminar, localStorage intacto, objetivos de los botones ≥44 px y ausencia de errores.

Una primera ejecución del control de tamaño incluyó el botón de desarrollo de Next y falló;
se corrigió el selector para comprobar los controles del laboratorio. No se cambió ese botón.
El intento inicial de `npm.cmd run typecheck -w apps/web-demo` no encontró script; se ejecutó
el comando correcto de raíz, que verifica los tres proyectos. No se repitió el gate de la
aventura: este cambio añade una ruta aislada y no modifica su contenido ni el renderer.

## Capturas

`.playwright-mcp/foreground/`:

- `desktop.png`, `mobile.png`.
- `left-back-on.png`, `left-back-off.png`, `left-front-on.png`, `left-front-off.png`.
- Equivalentes `right-*`.
- `center.png`, `clean-floor.png`, `parallax-left.png`, `fixed-left.png`.
- `walk-camera-on.png`, `walk-camera-off.png`: regresión tras caminar hacia la cámara.

Revisadas visualmente composición, esquinas sin restos de roca y comparación de oclusión.

## No verificado / pendiente

- Revisión artística del suelo reconstruido por el owner al integrar la mina en el recorrido.
  Los planos son visuales; no añaden colisiones y siempre se dibujan delante.
- Las otras escenas requieren sus propios contornos y suelo oculto. Este caso deja el patrón
  montado, sin generar automáticamente arte para escenas no señaladas.
- No se ha medido rendimiento en una GPU nativa ni probado dispositivos físicos.

Sin commit ni push.
