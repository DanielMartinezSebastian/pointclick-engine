# Backlog — estantería vista desde atrás con huecos transparentes

**Estado**: hecha, pendiente de revisión artística del owner.
**Origen**: petición directa del usuario de guardar la frontal, generar una trasera sin fondo,
ver a David por los huecos y llevarla a la esquina derecha. Sin commit ni push.

## Archivos

- `apps/web-demo/public/assets/lab/foreground/backlog/{library-shelf-back-v1.png,prompt-shelf-back-v1.md,README.md}`.
- `apps/web-demo/assets-src/generated/raw/backlog-foreground-right-back/v1.png` (ignorado por Git).
- `apps/web-demo/lab-content/foreground/backlog.ts`.
- Datos y enlaces del visor, ahora reunidos en `apps/web-demo/lab-content/foreground/presets.ts`.
- `apps/web-demo/app/lab/foreground/{ForegroundLab.tsx,README.md}`.
- `e2e/smoke-backlog-foreground.mjs`, helper `e2e/foreground-visibility.mjs`.
- Este informe, referencia desde `backlog-foreground.md` y nota de coordinación.

## Qué hace

Conserva `library-shelf-v1.png` y su fuente raw sin cambios, accesibles desde «Frontal original
guardada». Usa como vista activa `library-shelf-back-v1.png`: reverso del mismo mueble, sin
panel trasero, con menos carga y huecos amplios. Se ven páginas, cajas, archivadores, cables
y la parte trasera del joystick. La madera y los objetos ocultan a David; el aire deja verlo.

El rectángulo se desplaza de `[0.78,0.42,0.22,0.58]` a `[0.81,0.42,0.22,0.58]`, pegado al borde
derecho, con parte del extremo fuera de encuadre. Mantiene la altura, controles y orden permanente
de primer plano. No requiere cambios de renderer: usa el alfa real del PNG.

## Generación

Skill imagegen integrada, una edición con transparencia activada y única referencia/objetivo:
la frontal existente, vista previamente. Variante nueva 1024×1536 RGBA, alfa original conservado,
sin retoque, recorte ni redimensionado. Guardada en raw y public, sin sobrescribir variantes.

Prompt exacto: [prompt-shelf-back-v1.md](../../../../apps/web-demo/public/assets/lab/foreground/backlog/prompt-shelf-back-v1.md).
SHA-256 nuevo: `4e358cbb793720ffba4e3342e205a62d672b7c1beac40cf8b0fbca9e6e962b11`.
La frontal sigue con `58ead479c240420d38015fe194aca32bde5083e95c0b638dbcbcac1609135f45`.

## Validación

- `npm.cmd run typecheck`: salida 0.
- `npm.cmd run lint -w apps/web-demo`: salida 0, sin avisos.
- `node e2e/smoke-backlog-foreground.mjs`: salida 0.
- La prueba confirma el SHA de la frontal y alfa cero en cuatro aberturas interiores.
- Compara la misma posición con oclusión, sin oclusión y con David alejado: 7259 píxeles
  de David visibles a través del aire, 5456 ocultos por estructura/objetos, cero diferencias
  en los huecos al cambiar el orden de oclusión. No basta con comprobar las esquinas del PNG.
- También comprueba ambos grupos independientes, posición al borde derecho, centro intacto,
  parallax a cero, móvil y ausencia de errores de consola/red.

## Capturas y pendiente

`.playwright-mcp/backlog-foreground/`: `right-on.png`, `right-off.png`, `complete.png`,
`desktop.png`, `mobile.png`. Revisada la cara y el cuerpo de David visibles por los huecos,
con baldas/objetos delante. La frontal se conserva y no se tocó el fondo original.

Pendiente: revisión artística e integración futura en `/adventure`. Capas visuales sin
colisiones ni nuevas interacciones. Sin cambios en paquetes, cola de arte ni recorrido jugable.
