# Traspaso actual — Q-039 y C-013 terminadas (2026-12-15)

## Último trabajo: cielo nocturno y laboratorio de exterior

Q-039 [x]: dos PNG originales 1914×822 en
`apps/web-demo/assets-src/generated/raw/window-sky-night/v1.png` y `v2.png`.
Dos ediciones independientes con image_gen integrado de window-sky/v1 aprobada;
prompt literal y desviaciones en QUEUE.md. V1 luna alta; v2 baja, próxima al sol
original. Sin postproceso ni publicación. Claude debe revisar y aprobar una:
Q-040 sigue [-] porque la cola exige explícitamente esa aprobación previa.

C-013 [x], pendiente de revisión. Informe [reports/C-013.md](reports/C-013.md).
`/lab/exterior`: habitación/pueblo/sala de máquinas reales; grupos exteriores,
niebla/tinte/exposición/saturación/noche, cuatro presets, fuentes exteriores y
recorrido de cámara con David usando seguimiento/parallax nativos. JSON/TS,
borrador propio y última escena recuperables; partidas intactas.

Opción local para retirar la emisiva blanca provisional que bloquea la noche.
El preset noche previsualiza la última Q-039 sin aprobar mediante una ruta con
lista permitida; se puede seleccionar otra o usar el oscurecimiento automático.
Esas opciones de arte son temporales y no se guardan/exportan con la atmósfera.
No modifica aventura/core/renderer/otros labs ni next.config.ts. El catálogo
incluye fallback de pasillo con/sin arte, cubierto por tests de datos.

Gate final: typecheck/lint exit 0, demo 143/143 en 22 archivos (6 tests propios).
Smoke completo 11 grupos PASS y cero errores; cámara, importación, guardados y
táctil incluidos. Píxeles exterior/interior: niebla habitación 68.23/0.00,
pueblo 32.79/0.15; noche 22.23/0.00 y 30.66/0.15. Capturas de cuatro presets en
dos escenas, Q-039, cámara, engine y móvil en `.playwright-mcp/c013/`.
Logs `.playwright-mcp/c013-{typecheck,lint,tests-final,editor,smoke-final}.log`.

Sin commit ni push. Navegador liberado y servidor conservado sin reinicios ni
procesos ajenos detenidos. No quedan tareas [ ] de programación ni de imágenes;
Q-040 continúa bloqueada a la espera de la revisión de Q-039.

## Historial: polvo de la mina

Hecho el sistema de partículas opcional en `/lab/flashlight`: polvo bajo el farol,
iluminado también por la linterna, cantidad/velocidad ajustables, movimiento reducido,
presupuesto por calidad y rayos ocluidos por el alfa del panel. Botón «Iluminar el
polvo» para probarlo. Un lote GPU por emisor configurable en DUST_EMITTERS.

Informe vigente de esta ampliación: [reports/mine-dust.md](reports/mine-dust.md).
Incluye archivos, decisiones, limitaciones, capturas y resultados. Corregido además
el índice de las luces al apagar fuentes: el renderer compacta sus uniformes;
lightSlots.ts se comparte entre polvo y ConeShadows. No volver a asumir índices fijos.

Validación: typecheck/lint exit 0; demo 137/137 en 21 archivos; smoke completo 15
grupos PASS, cero errores. Polvo farol/linterna/sin luces: 227/80/0 píxeles.
Bench con 62/156 motas low/medium: escritorio 38.67/32.19 fps; móvil CPU×4
30.20/36.56 fps. SwiftShader, sin medición comparativa activo/inactivo.
Datos `output/perf/flashlight-2026-12-15T22-04-46-542Z.{json,md}`;
logs `.playwright-mcp/mine-dust-{smoke,isolated,bench}.log`.

Para Claude: revisar esta ampliación, todavía sin commit/push. No hay cambios en
core/renderer/adventure ni next.config.ts del owner. Navegador liberado y servidor
conservado sin reinicios ni procesos ajenos detenidos. C-012 ya está revisada;
C-013 está habilitada `[ ]` y sigue pendiente: no se empezó durante esta petición.

## Historial anterior: correcciones de C-012

Peticiones directas del usuario tras revisar C-012:
1. Scroll real del lab.
2. Sustituir cilindros por asset multivista que encaje en la mano.
3. Cono ocluido por barrotes, luz por huecos, frente del poste solo iluminado desde delante.

Hecho y ya revisado por Claude. Informe: reports/C-012-followup.md.
La ampliación de polvo se documenta arriba. Sin commit ni push por Codex.

## Resultado y archivos

/lab/flashlight tiene scroll local fijo y pan-y en su canvas (rueda y dedo probados).
Cuatro PNG v2 transparentes, generados con image_gen integrado usando a David como
referencia. Atlas original, prompt exacto y hashes en public/assets/lab/flashlight/.
Anclajes de los 27 frames originales en lab-content/flashlight/hand-anchors.json;
prepare-anchors.mjs y prepare-sprites.mjs son los preparadores offline.
HandheldSprite.tsx monta el asset como hijo de la malla con createPortal, sigue
su textura/matriz al dibujar, compensa el espejo y superpone los dedos originales.
No se editan los PNG ni los clips originales de David.

ConeShadows.tsx clona SOLO los materiales de este lab y mantiene sus uniformes de
luz nativos. Intersección con el poste a baseZ y muestreo alfa: barrotes bloquean,
huecos pasan; frente recibe linterna/rebote solo con David delante. Reconstrucción
2.5D de suelo/pared; no API global de sombras. Helpers/tests en shadows.ts.
Botones Sombras desde delante/detrás y control Sombras de la linterna para comparar.

## Validación final

Typecheck/lint 0, sin avisos. Demo 129/129; lab 16/16. Smoke 13 grupos PASS,
incluidos agarre al caminar y rueda/pan táctil reales. Comparación de imágenes:
10866 muestras bloqueadas, 4616 iluminadas por huecos; panel delante/detrás
72.23/0.00 de aporte de linterna. Cero errores de página/consola/recursos.
Bench low/medium escritorio 41.33/36.96 fps, móvil emulado CPU×4 37.48/36.68 fps,
SwiftShader confirmado. Datos output/perf/flashlight-2026-12-15T18-08-55-738Z.{json,md}.
Logs .playwright-mcp/c012-sprites-{smoke,bench}.log; capturas .playwright-mcp/c012/.
Empaquetado reproducido: coinciden los nueve hashes PNG.

## Para Claude

Revisar el conjunto y la nota final en NOTES.md. No se ha tocado aventura, layout
ni global CSS, ningún archivo existente de core/renderer, ni next.config.ts.
Conservados los cambios ajenos actuales de depthMap/Shader/aventura.
Antes de integrar en otras escenas, adaptar oclusores, receptores y máscaras.
La versión antigua de C-012 con cilindros queda histórica; usar el seguimiento.
Ventana de navegador Codex liberada; servidor :3000 conservado sin reinicios.
