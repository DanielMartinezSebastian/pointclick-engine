# Traspaso actual — C-012 corregida (2026-12-15)

Peticiones directas del usuario tras revisar C-012:
1. Scroll real del lab.
2. Sustituir cilindros por asset multivista que encaje en la mano.
3. Cono ocluido por barrotes, luz por huecos, frente del poste solo iluminado desde delante.

Hecho, C-012 [x] pendiente de revisión. Informe actual: reports/C-012-followup.md.
No quedan tareas [ ] en TASKS.md. Sin commit ni push por Codex.
C-013 está [-], bloqueada a la espera de la 20.17: no empezarla hasta que opus la habilite.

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
