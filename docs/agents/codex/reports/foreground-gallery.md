# Selector de escenarios para preparar el primer plano

**Estado**: hecha, pendiente de revisión del owner.
**Origen**: petición directa del usuario de ver otros escenarios para trabajar cada uno.
Sin ficha nueva en la cola de opus, commit ni push.

## Archivos

- `apps/web-demo/lab-content/foreground/gallery.ts`.
- `apps/web-demo/app/lab/foreground/{page.tsx,ForegroundLab.tsx,ForegroundScene.tsx,foreground.module.css,README.md}`.
- `apps/web-demo/app/lab/foreground/masks/page.tsx`.
- `apps/web-demo/app/lab/mask-editor/{MaskEditor.tsx,MaskCanvas.tsx}`.
- `apps/web-demo/public/assets/lab/foreground/hallway/{original-v1.png,README.md}`.
- `e2e/smoke-foreground-gallery.mjs`, este informe y nota de coordinación.

## Qué hace

El laboratorio `/lab/foreground` permite recorrer Mina v2, Habitación, Pueblo, Backlog,
Sala de máquinas, Heap y Pasillo v1 con selector y botones Anterior/Siguiente. La URL
conserva `?scene=...` para abrir directamente un escenario; un ID desconocido vuelve a Mina.

Los cinco escenarios de la aventura usan su geometría de paseo y escala existentes, aisladas
de guiones, objetos interactivos, transiciones e iluminación dinámica. «Ver solo el fondo»
permite revisar la imagen sin David. El pasillo se muestra como referencia visual, sin inventar
suelo ni colisiones. Las capas de Mina se mantienen. Backlog se preparó después por una
petición nueva del usuario: ver [backlog-foreground.md](backlog-foreground.md).

«Dibujar máscaras» abre el editor existente en `/lab/foreground/masks?scene=...` sobre el fondo
seleccionado. Los borradores se conservan por imagen y se pueden exportar; el enlace de regreso
mantiene la selección. Los borradores del editor no se aplican automáticamente al renderer.

## Decisiones

- El catálogo vive en el contenido de la demo; no se modifican paquetes ni el recorrido jugable.
- La ruta original `/lab/mask-editor` conserva su catálogo y selección por defecto. La nueva
  ruta usa el catálogo de siete escenarios y admite los PNG locales de Mina/Pasillo.
- Los JPG conservan los nombres y claves de borrador anteriores. Los PNG usan sus rutas servidas.
- Se añadió carga explícita de dimensiones nativas al lienzo: el evento load de una imagen SVG
  cacheada podía dejar 1920×1080 para los PNG de 1672×941. `data-ready` espera imagen y borrador.
- Se copió `raw/room-hallway/v1.png` a una ruta nueva, sin retocar ni sustituir sus variantes.
- Documentación local de Next consultada: page/searchParams (Promise), use client e Image.

## Validación

- `npm.cmd run typecheck`: salida 0.
- `npm.cmd run lint -w apps/web-demo`: salida 0, sin avisos.
- `node e2e/smoke-foreground-gallery.mjs`: salida 0.
- `node e2e/smoke-mask-editor.mjs`: salida 0 (incluidos exportación/importación de planos,
  recuperación de borradores, dibujo táctil en 390×844 y almacenamiento bloqueado).
- Regresión de la oclusión de Mina: `node e2e/smoke-foreground.mjs`, salida 0 también después
  de preparar los assets de Backlog.

Salida de la galería:

```text
PASS Mina: fondo, editor seleccionado y regreso al mismo escenario
PASS Habitación: fondo, editor seleccionado y regreso al mismo escenario
PASS Pueblo: fondo, editor seleccionado y regreso al mismo escenario
PASS Backlog: fondo, editor seleccionado y regreso al mismo escenario
PASS Sala de máquinas: fondo, editor seleccionado y regreso al mismo escenario
PASS Heap: fondo, editor seleccionado y regreso al mismo escenario
PASS Pasillo: fondo, editor seleccionado y regreso al mismo escenario
PASS siete fondos diferentes, navegación, borrador aislado recuperable, móvil y fallback; cero errores
```

Se comprueban siete capturas distintas, dimensiones nativas del editor, selección del fondo,
ida/vuelta, borrador recuperado tras recargar, ausencia de formas en otros fondos, navegación
de extremos, botones ≥44 px, ausencia de desbordamiento y errores de consola/red.

## Capturas y pendiente

`.playwright-mcp/foreground-gallery/`: `mine.png`, `adv-room.png`, `adv-town.png`,
`adv-backlog.png`, `adv-engine.png`, `adv-heap.png`, `hallway.png`, `hallway-masks.png`, `mobile.png`.
Revisadas visualmente composición y distribución móvil.

Pendiente: preparar los recortes y assets de los otros escenarios según señale el usuario;
definir el paseo del pasillo al integrarlo. No se repitió el gate completo de la aventura,
porque el cambio está aislado en las rutas de laboratorio y el editor.
