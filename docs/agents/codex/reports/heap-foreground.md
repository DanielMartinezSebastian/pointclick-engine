# Heap — rocas originales recortadas en primer plano

**Estado**: hecha, pendiente de revisión artística del owner.
**Origen**: petición directa del usuario de cortar las rocas de Heap y ponerlas delante como en Mina.
Sin ficha nueva en la cola de opus, commit ni push.

## Archivos

- `apps/web-demo/lab-content/foreground/heap.ts` (nuevo).
- `apps/web-demo/lab-content/foreground/{gallery.ts,presets.ts}`.
- `apps/web-demo/app/lab/foreground/{ForegroundLab.tsx,README.md}`.
- `apps/web-demo/public/assets/lab/foreground/heap/{clean-v1.png,README.md,prompt-clean-v1.md}`.
- `apps/web-demo/assets-src/generated/raw/heap-foreground-clean/v1.png` (fuente ignorada por Git).
- `e2e/smoke-heap-foreground.mjs` (nuevo), `e2e/smoke-foreground-gallery.mjs` (estado de Heap).
- Este informe y aviso en `docs/agents/codex/NOTES.md`.

## Qué hace

`/lab/foreground?scene=adv-heap` recorta los dos grupos de roca de las esquinas inferiores del
fondo original mediante máscaras UV nativas. Conserva sus píxeles, incluida la cara de damero
magenta/negro de la izquierda. Las rocas siempre quedan delante de David, también al avanzar
hacia la cámara. Cada grupo se puede mostrar/ocultar por separado y usar con parallax.

Dos planos de suelo reconstruido cubren las rocas pintadas debajo, evitando duplicados al mover
u ocultar los grupos delanteros. El resto del fondo conserva la imagen original. Se incluyen
presets al fondo/cerca de la cámara en ambos lados y se exponen los datos de `ScenePlane`.

## Arte y decisiones

- Skill imagegen, modo integrado; una edición opaca del fondo servido `bg-heap.jpg`, visto previamente.
  Única referencia/objetivo: ese fondo. Se pidió retirar solo los grupos de roca inferiores y
  reconstruir el basalto agrietado, conservando el resto de elementos y la luz naranja/violeta.
- La salida fue 1672×941, pese a solicitar 1920×1080 como la referencia. Se conserva nativa,
  sin redimensionar. Las imágenes comparten el encuadre completo por UV normalizadas; solo se
  usa el suelo generado dentro de las máscaras y su margen, sin sustituir el fondo original.
- [Prompt exacto](../../../../apps/web-demo/public/assets/lab/foreground/heap/prompt-clean-v1.md), procedencia
  y SHA-256 junto al asset. Fuente raw y copia pública nuevas, sin sobrescribir variantes.
- Las rocas toman su textura de `bg-heap.jpg` (1920×1080), con máscaras trazadas sobre ese fondo.
  Cobertura de 2 px para antialias en roca y 8 px en el suelo. Mismo método de composición que Mina.
- Las rocas no llevan `baseZ`, con `depth` positivo incluso con cámara fija o parallax a cero.
  El bypass del lab usa `baseZ: 0` únicamente para comparar con el personaje dibujado encima.
- La geometría original de Heap bloquea ambas esquinas: los primeros presets eran expulsados
  por esas colisiones. El laboratorio retira esos dos bloqueadores para comprobar el paso tras
  las rocas y conserva la pared lateral. No se toca la geometría ni el contenido de `/adventure`.
- No se modifican paquetes, `next.config.ts`, fondo original ni cola de arte.

## Validación

- `npm.cmd run typecheck`: salida 0.
- `npm.cmd run lint -w apps/web-demo`: salida 0, sin avisos.
- `node e2e/smoke-heap-foreground.mjs`: salida 0.
- `node e2e/smoke-foreground-gallery.mjs`: salida 0, siete escenarios y sus editores.

Salida del smoke de Heap:

```text
PASS left back: oclusión de David (3860 píxeles)
PASS left front: oclusión de David (6135 píxeles)
PASS right back: oclusión de David (1817 píxeles)
PASS right front: oclusión de David (4073 píxeles)
PASS las rocas siguen delante al caminar hasta el borde de la cámara
PASS rocas independientes y centro intacto; suelo limpio bajo ambos grupos
PASS parallax, profundidad cero, móvil, partidas intactas y cero errores de consola/red
```

Compara píxeles reales del canvas después de esperar la posición de David. Comprueba oclusión
en cuatro posiciones y tras caminar hacia la cámara, ambos grupos independientes, centro
intacto, cambio de composición con seguimiento/parallax, orden de primer plano a profundidad
cero, layout móvil 390×844 y localStorage intacto. Sin errores de consola/red.

La primera pasada se detuvo al detectar que los colliders originales expulsaban los presets;
se ajustó solo el contenido del laboratorio, sin ampliar timeouts ni modificar el motor.
Se revisaron visualmente el suelo al ocultar las rocas, la ausencia de restos/duplicados y el parallax.

## Capturas

`.playwright-mcp/heap-foreground/`: `complete.png`, `desktop.png`, `mobile.png`, `clean-floor.png`,
`left-back-on.png`, `left-back-off.png`, `left-front-on.png`, `left-front-off.png`, equivalentes
`right-*`, `walk-camera-on.png`, `walk-camera-off.png`, `without-left.png`, `without-right.png`,
`parallax-left.png`, `fixed-left.png`.

## Pendiente

Revisión artística y ajustes de contorno si el owner los solicita. Las capas están montadas
en el laboratorio, pendientes de integración en `/adventure` y de decidir sus colisiones allí.
No se repitió el gate completo de la historia: su contenido y el renderer no cambian.
No probado en dispositivos físicos. Sin commit ni push.
