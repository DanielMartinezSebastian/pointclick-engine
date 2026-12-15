# Sala de máquinas — panel trasero abierto y cables

**Estado**: hecha, pendiente de revisión artística del owner.
**Origen**: petición directa del usuario de preparar cables/paneles de control vistos desde atrás.
Sin ficha nueva en la cola de opus, commit ni push.

## Archivos

- `apps/web-demo/lab-content/foreground/{engine.ts,presets.ts}` (nuevos).
- `apps/web-demo/lab-content/foreground/gallery.ts`.
- `apps/web-demo/app/lab/foreground/{ForegroundLab.tsx,README.md}`.
- `apps/web-demo/public/assets/lab/foreground/engine/{control-panel-back-v1.png,cable-coils-v1.png,README.md,prompts.md}`.
- `apps/web-demo/assets-src/generated/raw/engine-foreground-{panel,cables}/v1.png` (fuentes ignoradas por Git).
- `e2e/smoke-engine-foreground.mjs`, helper `e2e/foreground-visibility.mjs` (nuevos).
- `e2e/smoke-backlog-foreground.mjs` (usa el helper), `e2e/smoke-foreground-gallery.mjs` (estado de la sala).
- Este informe y aviso en `docs/agents/codex/NOTES.md`.

## Qué hace

`/lab/foreground?scene=adv-engine` monta dos grupos nuevos de primer plano: un bastidor de control
por detrás en el lateral izquierdo, con módulos, bornes, placas y cables; y bobinas con conectores
bajos en la esquina inferior derecha. El panel tiene huecos abiertos con alfa cero para ver
a David. La estructura y componentes lo ocultan donde se solapan.

Controles independientes, presets para colocar a David detrás de cada grupo y parallax opcional.
Los planos siempre quedan por delante, incluso al poner la profundidad a cero en el deslizador.
La consola central y la trampilla HEAP siguen sin cubrir por los nuevos assets.

## Arte y decisiones

- Skill imagegen, modo integrado; dos llamadas, una por asset, con transparencia activada.
- Referencia única de estilo: David idle, inspeccionado previamente. No aparece el personaje.
  Se vio el fondo de la sala para elegir colocación y colores; no se adjuntó al generar sprites.
- Panel: 1024×1536 RGBA, metal azul oscuro, conectores de latón, reflejos cian/cálidos. Muestra
  conexiones y módulos por detrás, sin pantalla, botones frontales ni etiquetas.
- Cables: 2172×724 RGBA, dos bobinas bajas con conectores y ramales cian, burdeos y cobre.
- Alfa del generador conservado, sin recortes, retoques ni redimensionado. Nuevas rutas raw/public,
  sin reemplazar fondos ni variantes existentes. Prompts exactos y SHA-256 junto a los PNG.
- [Prompts completos](../../../../apps/web-demo/public/assets/lab/foreground/engine/prompts.md).
- Panel `rect: [0,0.5,0.2,0.5]`; cables `[0.82,0.89,0.2,0.11]`. Suelo ya existente debajo:
  no requiere generar fondo limpio. Sin `baseZ`, profundidad mínima positiva.
- Datos de cada caso preparado reunidos en `presets.ts` para compartir el visor sin mezclar
  controles, assets, posiciones ni textos de Mina, Backlog y Sala de máquinas.
- Sin cambios en paquetes, fondo original, `next.config.ts`, cola de arte ni recorrido jugable.

## Validación

- `npm.cmd run typecheck`: salida 0.
- `npm.cmd run lint -w apps/web-demo`: salida 0, sin avisos.
- `node e2e/smoke-engine-foreground.mjs`: salida 0.
- `node e2e/smoke-backlog-foreground.mjs`: salida 0 tras compartir visor/helper; frontal archivada
  intacta y personaje visible por los huecos de la variante trasera.
- `node e2e/smoke-foreground-gallery.mjs`: salida 0 (siete escenarios y sus editores).

Salida del smoke de Sala de máquinas:

```text
PASS panel: oclusión de David (10000 píxeles)
PASS cables: oclusión de David (623 píxeles)
PASS huecos: David visible en 8396 píxeles; estructura/objetos lo ocultan en 8463; 0 diferencias en aire transparente
PASS grupos independientes, consola y HEAP intactos
PASS alfa real, parallax a cero, móvil y cero errores de consola/red
```

Las comparaciones usan imágenes reales del canvas con/sin oclusión y con el personaje alejado.
El alfa del PNG se proyecta sobre el canvas para distinguir aire interior de estructura opaca.
Se comprueba que las aberturas dejan ver al personaje y que cambiar el orden de oclusión no
modifica esos píxeles. También se comparan consola y HEAP al ocultar cada grupo, y se verifica
layout móvil 390×844, visibilidad independiente y profundidad cero. Sin errores de consola/red.

## Capturas

`.playwright-mcp/engine-foreground/`: `complete.png`, `desktop.png`, `mobile.png`,
`panel-on.png`, `panel-off.png`, `cables-on.png`, `cables-off.png`, `without-panel.png`, `without-cables.png`.
Revisadas visualmente composición, transparencia, huecos, escala y lectura de la trampilla/consola.

## Pendiente

Revisión artística y ajustes de tamaño/posición que indique el usuario. Capas visuales sin
colisiones ni nuevas interacciones. Montadas en el laboratorio, pendientes de integración en
`/adventure`. No se repitió el gate completo de la historia: su contenido y el renderer no cambian.
No probado en dispositivos físicos.
