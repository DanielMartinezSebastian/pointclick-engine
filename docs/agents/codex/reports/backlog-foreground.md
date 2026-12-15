# Backlog — cajas con libros y estantería del motor

**Estado**: hecha, pendiente de revisión artística del owner.
**Origen**: petición directa del usuario, sobre el selector de escenarios recién preparado.
Sin ficha nueva en la cola de opus, commit ni push.

Actualización posterior: la frontal se conserva, pero la vista activa usa la variante trasera
abierta y desplazada al borde derecho; ver [backlog-shelf-back.md](backlog-shelf-back.md).

## Archivos

- `apps/web-demo/lab-content/foreground/backlog.ts` (nuevo).
- `apps/web-demo/lab-content/foreground/{gallery.ts,mine.ts}` (catálogo y ajustes compartidos).
- `apps/web-demo/app/lab/foreground/{ForegroundLab.tsx,README.md}`.
- `apps/web-demo/public/assets/lab/foreground/backlog/{boxes-books-v1.png,library-shelf-v1.png,README.md,prompts.md}`.
- `apps/web-demo/assets-src/generated/raw/backlog-foreground-{left,right}/v1.png` (fuentes ignoradas por Git).
- `e2e/smoke-backlog-foreground.mjs` (nuevo), `e2e/smoke-foreground-gallery.mjs` (estado de Backlog).
- Este informe y aviso en `docs/agents/codex/NOTES.md`.

## Qué hace

`/lab/foreground?scene=adv-backlog` muestra dos nuevos grupos de primer plano sobre el fondo
existente: cajas abiertas/cerradas con libros, archivadores y rollos de papel a la izquierda;
estantería de madera a la derecha con manuales CORE/R3F/API, cursor, joystick, engranajes,
disquetes, diagramas, cajas, archivadores y cables. El centro queda libre.

Los dos grupos siempre ocultan a David cuando se solapan con él, aunque camine hacia la cámara.
Se pueden activar/desactivar juntos o por separado y probar con parallax. Los presets colocan
a David tras las cajas, tras la estantería o en el centro. Se exponen PNG y datos de planos.

## Arte y decisiones

- Skill imagegen, modo integrado; dos llamadas, una por asset, ambas con transparencia.
- Referencia única de estilo: `public/assets/sprites/david/david_idle.png`, vista antes de generar.
  El personaje no aparece en los resultados. Se consultó la biblia de estilo y el fondo de Backlog.
- No se editó el fondo ni se usó como referencia de generación de sprites. Paleta violeta,
  madera/cartón cálidos e iluminación direccional elegidas para integrarlos en el escenario.
- Cajas: 1536×1024 RGBA. Estantería: 1024×1536 RGBA. Alfa del generador conservado, sin recortes,
  retoques ni redimensionado. Cada archivo se copió a raw y a una carpeta pública nueva.
- Prompts completos reales, no solo resúmenes: [prompts.md](../../../../apps/web-demo/public/assets/lab/foreground/backlog/prompts.md).
  Procedencia y SHA-256 en el README junto a los PNG.
- `ScenePlane.rect`: izquierda `[0,0.65,0.3,0.35]`, derecha `[0.78,0.42,0.22,0.58]`. Alfa propio,
  sin máscaras geométricas ni fondo limpio adicional: la imagen base ya tiene suelo debajo.
- Sin `baseZ`, con `depth` positivo incluso con cámara fija o parallax a cero. Bypass de oclusión
  solo para comparar en el laboratorio. El catálogo distingue ahora las capas de Mina y Backlog.
- Sin cambios en paquetes, fondo original, cola de arte, `next.config.ts` ni recorrido de la aventura.

## Validación

- `npm.cmd run typecheck`: salida 0.
- `npm.cmd run lint -w apps/web-demo`: salida 0, sin avisos.
- `node e2e/smoke-backlog-foreground.mjs`: salida 0.
- `node e2e/smoke-foreground-gallery.mjs`: salida 0, los siete fondos/editor/retorno siguen funcionando.
- `node e2e/smoke-foreground.mjs`: regresión de Mina al cerrar esta ampliación, salida 0.

Salida del smoke de Backlog:

```text
PASS left: oclusión de David (3959 píxeles)
PASS right: oclusión de David (4142 píxeles)
PASS grupos independientes y centro intacto; PNG con alfa transparente
PASS primer plano con parallax a cero, móvil y cero errores de consola/red
```

La comparación por píxeles comprueba oclusión en ambos lados, visibilidad independiente de los
grupos, centro intacto y transparencia del PNG. También valida el orden con profundidad cero
en el deslizador, layout móvil 390×844 y ausencia de errores de consola/red. Se esperó a la
posición real de David antes de comparar.

Durante el desarrollo se corrigió la inferencia de `rect` a una tupla `ScenePlane[]` y el smoke
se ajustó para abrir «Datos de planos» antes de leer el textarea que está dentro del details.
No se amplió ningún timeout para esos casos.

## Capturas

`.playwright-mcp/backlog-foreground/`: `complete.png`, `desktop.png`, `mobile.png`,
`left-on.png`, `left-off.png`, `right-on.png`, `right-off.png`, `without-left.png`, `without-right.png`.
Revisadas visualmente composición completa, transparencia, oclusión y escala de los objetos.

## Pendiente

Revisión artística y ajustes de posición/tamaño que indique el usuario. Las capas son visuales;
no tienen colisiones ni interacciones. Están montadas en el laboratorio, pendientes de integración
en `/adventure`. No se repitió el gate completo de la historia: no se modificó su contenido ni
el renderer. No probado en dispositivos físicos.
