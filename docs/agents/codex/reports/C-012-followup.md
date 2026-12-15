# C-012 — Scroll, linterna multivista y sombras del cono

**Estado**: hecha, pendiente de revisión de opus.
**Origen**: correcciones directas del usuario: scroll real del lab, asset multivista
ajustado a la mano, luz que atraviesa huecos y frente del poste iluminado solo desde delante.
Este informe sustituye la descripción del marcador geométrico de la primera C-012.

## Qué hace

- Scroll propio del laboratorio (`position:fixed; inset:0; overflow-y:auto`),
  independiente del `overflow-hidden` global. `pan-y` en su canvas permite desplazar
  la página con el dedo, conservando los taps y los controles.
- Cuatro vistas PNG de la misma linterna, generadas con **image_gen integrado**
  usando `david-rotation.png` y `david_idle.png` como referencias de estilo.
  Se conserva la transparencia original; no se usa el modelo de cilindros.
- Anclaje de los 27 frames originales de idle/movimiento. Los metadatos de piel
  se preparan offline; en los frames donde la mano queda detrás del cuerpo no se
  inventan dedos visibles. Los sprites originales de David no se modifican.
- El asset se monta como hijo de la malla de David con `createPortal`. Al dibujar
  consulta el frame y la matriz actuales, compensa el espejo de oeste y superpone
  los dedos originales sobre la empuñadura. Así sigue el balanceo de la mano al
  caminar. La punta de la luz coincide con la lente de cada vista.
- Oclusión del **cono**, además de la del flare: un rayo al receptor intersecta
  el plano del poste en su `baseZ` y consulta el alfa real del panel. Los barrotes
  bloquean la luz y los huecos la transmiten. La cara visible del poste solo recibe
  el aporte de linterna/rebote si los pies de David están delante.
- Botones «Sombras desde delante/detrás» y casilla «Sombras de la linterna» para
  comparar la proyección sin confundirla con los destellos.

## Assets y procedencia

Todos en `apps/web-demo/public/assets/lab/flashlight/`:

- `flashlight-atlas-v1.png`: salida original de image_gen, **1254×1254**, RGBA.
  El prompt pedía 1024×1024; se acepta el tamaño real y se divide por sus cuatro
  celdas iguales, sin forzar ni distorsionar el contenido.
- `flashlight-{north,south,east,west}-v1.png`: recortes alfa del atlas.
- `flashlight-{north,south,east,west}-v2.png`: vistas consumidas por el lab,
  **768×768**, mismo centro de agarre `[384,384]`. Solo se añade espacio transparente:
  sin reescalar ni repintar el objeto. Filtro nearest en runtime.
- **Prompt exacto enviado**: `flashlight-atlas-v1.prompt.txt`.
- `flashlight-assets.json`: procedencia, empaquetado y SHA-256 de los nueve PNG.

La herramienta integrada generó el atlas en
`01a27699-c027-77a1-a7f5-62c422cc029e/exec-87035709-d1ac-45a2-9012-f632ecf9a294.png`,
copiado desde generated_images a este repo. No se usó CLI/API fallback.
Preparación reproducible: `lab-content/flashlight/prepare-sprites.mjs` y
`prepare-anchors.mjs`. La reproducción de sprites coincide en los nueve SHA-256.

## Archivos

- Lab: `HandheldSprite.tsx` y `ConeShadows.tsx` nuevos; cambios en `Optics.tsx`,
  `FlashlightLab.tsx` y `flashlight.module.css`.
- Modelo: `sprites.ts`, `hand-anchors.json`, preparadores y `sprites.test.ts`;
  `shadows.ts`/`shadows.test.ts`; ajustes de opciones/posiciones en `scene.ts`.
- Assets enumerados arriba; smoke ampliado en `e2e/smoke-flashlight.mjs`.
- Cola, notas, continuidad e informes Codex.

## Decisiones y alcance

- No se modifica layout/global CSS, `/adventure`, sprites originales de David,
  archivos del renderer/core existentes ni `next.config.ts`.
- Las sombras se aplican a clones de los materiales del lab. Comparten los
  uniformes nativos de luces y conservan sus variantes/calidad; se restauran los
  materiales originales y se liberan los clones al desmontar.
- Se sombrean los aportes de linterna y rebote; la baliza/ambiente se conservan.
  Los receptores son el suelo y la pared del fondo reconstruidos con la cámara
  ortográfica de esta escena. Es un prototipo 2.5D del poste, no una API global de
  sombras para cualquier geometría o cámara de la aventura.
- Para el orden de capas de los hijos se lee el orden actual del padre al construir
  la lista de dibujo, evitando que el sprite o los dedos lleguen un frame tarde.
- La primera prueba de movimiento conservaba el foco en controles: corregida al
  enfocar la escena. Una región de medida frontal quedaba tapada por David:
  se midió el travesaño superior descubierto. No se redujeron las comprobaciones.

## Validación

| Comando | Resultado |
|---|---|
| `npm.cmd run typecheck` | exit 0 |
| `npm.cmd run lint` | exit 0, sin avisos |
| `npm.cmd run test -w apps/web-demo -- --maxWorkers=2` | `Test Files 19 passed (19)`, `Tests 129 passed (129)` |
| `npm.cmd run test -w apps/web-demo -- lab-content/flashlight --maxWorkers=2` | `Tests 16 passed (16)` |
| `node e2e/smoke-flashlight.mjs` | exit 0, **13 grupos PASS**, cero errores de página/consola/recursos |
| `node e2e/smoke-flashlight.mjs --bench` | exit 0, cuatro filas PASS, SwiftShader confirmado, cero errores |
| `node .../prepare-sprites.mjs` + comprobación SHA-256 | nueve PNG reproducidos, nueve hashes coincidentes |
| `git diff --check` | exit 0 |

El smoke prueba cuatro vistas, agarre también mientras cambian frames, escala y
orden de capas, rueda real, pan táctil real empezando sobre la escena, y partidas
intactas. La comparación de imágenes mide **10866 muestras bloqueadas** y **4616
iluminadas por los huecos**. Aporte medido al poste: **72.23 desde delante / 0.00
desde detrás**. En la prueba lateral desde detrás, aporte a madera **0.00** mientras
el escenario sí recibe luz (**4.69** de diferencia media RGB).

Bench final con sprites y sombras, desktop 1280×720 y móvil 390×844 CPU×4, DPR 1,
calentamiento 2 s / muestra 5 s. Cadencia de navegador con SwiftShader, no GPU ni
móvil físico:

| Perfil | Calidad | FPS media | FPS p5 | Frames >50 ms |
|---|---|---:|---:|---:|
| Escritorio | low | 41.33 | 29.94 | 0 |
| Escritorio | medium | 36.96 | 29.94 | 1 |
| Móvil emulado | low | 37.48 | 15.02 | 16 |
| Móvil emulado | medium | 36.68 | 14.99 | 19 |

Datos: `output/perf/flashlight-2026-12-15T18-08-55-738Z.{json,md}`.
Logs: `.playwright-mcp/c012-sprites-{smoke,bench}.log`.
La medición anterior de C-012 corresponde al marcador sin estas sombras; no se
presenta como medición de esta versión. Los tiempos dependen de la carga de la máquina.

## Capturas

En `.playwright-mcp/c012/`: `direction-{north,south,east,west}.png`,
`front-plane.png`, `behind-plane.png`, `cone-bars-shadowed.png`, `cone-no-shadow.png`,
`cone-behind-panel.png`, capturas de flare visible/ocluido/hueco, `mobile.png` y
`bench-{desktop,mobile}-{low,medium}.png`. Inspeccionadas las vistas de agarre y las
proyecciones con/sin sombras.

## No verificado / pendiente

Sin validaciones solicitadas pendientes. Pendiente de revisión de opus. La
integración en otras escenas requiere adaptar el registro de oclusores/receptores
y las máscaras de cada escena; no se ha integrado esta óptica en `/adventure`.
Sin commit ni push realizados por Codex.
