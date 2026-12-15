# Traspaso final — C-011 completada (2026-12-15)

El usuario reanudó el trabajo: revisar a Claude, continuar y dejarle nota. El
checkpoint histórico de debajo queda asumido por opus/sonnet según NOTES.md.
No repetir aquellos cambios ni el informe de placeholders.

C-011 está `[x]`, pendiente de revisión; no quedan tareas por ejecutar en TASKS.md.
Informe completo en [reports/C-011.md](reports/C-011.md). Preparados
`SpeechBubble.tsx` (Infinity: texto completo, sincroniza
Troika y cierra tras dos frames, respeta opciones persistentes), helper
`app/lib/fastTestMode.ts` y su test; conexión en AdventureGame, GameTouchCanvas,
IntroScene, PixelLoader y example-minimal. Los cuatro smokes importan `e2e/smoke-timing.mjs`:
URLs con query conservada, espera observable en demo/minimal y duración total.
El helper usa `process.env.SMOKE_FAST !== "0"` por defecto. Sin `?test=fast`,
el juego conserva su ritmo normal y no persiste este modo en la partida.

Renderer compilado; ventana de mediciones Codex finalizada y :3000 liberado.
Sonnet integró Mina/foreground en 0965539/eca11f0. Comprobar
procesos node e2e/smoke o bench antes de cada navegador, siempre uno a uno.
No tocar core, escenas, next.config.ts ni otros archivos del renderer.

Pasado: typecheck 0, lint 0, demo 113/113, renderer 246/246 con `--maxWorkers=2`;
primera pasada renderer saturada agotó timeout del import i18n (245/246).
Gate final después de PixelLoader: typecheck 0, lint 0 y app 113/113 (maxWorkers=2).
Medidos: minimal normal/fast 8/8 (27.361/9.077 s), demo normal/fast 69/69
(277.198/119.367 s), adventure normal/fast 62/62 (511.682/213.931 s), móvil normal/fast 11 grupos PASS,
2 orientaciones (172.946/47.193 s). Offline-font normal 3 PASS, cero red externa/errores.
Logs en `.playwright-mcp/c011/*-{minimal,demo,adventure,mobile}.log`.
La última prueba fue adventure normal, 62/62. Tiempos y resultados documentados
en validation-tiers y el informe. Nota final dejada en NOTES.md. Sin commit/push.

Para Claude: al revisar, incluir los NUEVOS `e2e/smoke-timing.mjs` y
`app/lib/fastTestMode.ts` con su test. HEAD 0965539 ya importa smoke-timing desde
smoke-adventure, pero el helper aún no está versionado. La repetición de minimal
que estaba pendiente en 20.14 ya queda cubierta: 8/8 en ambos modos.
Quedan fuera de C-011 el gate visual/pulido de fase 20 y los límites ya anotados
por sonnet (giro de muros en findPath y desplazamiento de luz emitida).

---

# Punto histórico — 2026-12-15 13:33 (Madrid)

El usuario pide guardar el estado y parar para que Codex pueda continuar. No empezar otra escena.
Leer este archivo después de `README.md`, `CLAUDE.md` y `TASKS.md`.

## Petición activa

1. Pueblo: sacar el PLACEHOLDER flotante del fondo, convertirlo en asset con colisión y permitir
   ver al personaje a través de él.
2. Mina: poder pasar detrás de las cajas (gris PLACEHOLDER y cian) y ver a David a través.
3. Escala de Mina: el usuario corrigió la primera propuesta; quiere a David más grande en general,
   aproximadamente la mitad o algo más de la abertura de los marcos de madera (55–60 %).

Todo está implementado. Falta cerrar las últimas comprobaciones y el informe definitivo.

## Autorización y límites

- El usuario dijo **«autorizo»** al preguntar expresamente por modificar únicamente
  `packages/engine-renderer-r3f/src/GameTouchSpriteRuntime.tsx` para corregir altura/desplazamiento
  del collider al cambiar la escala. **No volver a pedir esa autorización.** Ya se aplicó.
- No hacer commit ni push. No usar checkout/restore/stash/reset/clean.
- No tocar `apps/web-demo/next.config.ts`: cambio del owner.
- Otra sesión ha avanzado HEAD mientras trabajábamos. **Yo no he hecho commits.**
- Último `git status --short`: solo están modificados `ForegroundScene.tsx`, `next.config.ts`
  y `GameTouchSpriteRuntime.tsx`. Los demás assets/modelos/tests nuevos ya aparecen en HEAD.
  Revisar el estado actual antes de editar; no deshacer cambios ajenos.
- La cola C-001 a C-010 está toda `[✓]`. Estas son peticiones directas del usuario, no una C-011.

## Implementado: assets y contenido

- `apps/web-demo/lab-content/foreground/placeholders.ts`: prefabs TOWN_BOX y MINE_BOXES,
  máscaras de suelo, rectángulos, `baseZ`, SVG y huellas `GameSceneWall` independientes.
- `public/assets/lab/foreground/placeholders/placeholder-glass-v1.svg`: caja vectorial propia,
  caras con alfa 12–18 %, bordes y rótulo. `collision-box-v1.svg`: variante cian al 8–12 %.
  Son SVG geométricos hechos en código, no imágenes generadas.
- Tres placas opacas con **imagegen integrado**, una llamada/referencia por placa:
  `town-clean-v1.png`, `mine-clean-v1.png`, `mine-cyan-clean-v1.png` en esa misma carpeta pública.
  Eliminan la caja vieja/sombra solo bajo máscaras; el resto mantiene el fondo original.
- Todas las placas son 1672×941 nativas. Pueblo original es 1920×1080; UV normalizadas,
  sin redimensionar ni retocar. Referencias: `bg-town.jpg` y `mine/original-v2.png`.
- Fuentes en `assets-src/generated/raw/{town-placeholder-clean,mine-placeholder-clean,mine-collisionbox-clean}/v1.png`
  (ignoradas por Git). Originales conservados, sin sobrescribir variantes.
- README, prompts exactos y SHA-256 están en `public/assets/lab/foreground/placeholders/`.
- Pueblo reutiliza la colisión existente de la caja en su escena de aventura; el lab no ejecuta
  la historia. Mina tiene ahora las dos huellas de caja, permite rodearlas y llegar detrás.
- `mine.ts`: suelo extendido hasta fila 560; profundidad de David: **90 px a fila 580,
  540 px a fila 1040, máximo 560 px**. No volver a la propuesta inicial de 60/380: el usuario
  pidió aumentar el tamaño después de verla.
- Nuevos presets: Viga del fondo, Viga intermedia, detrás/delante del placeholder y detrás
  de la caja cian (esta última en `standAt(1530,725)`). Se mantienen los presets de rocas.
- `presets.ts` y `gallery.ts`: Pueblo marcado preparado, enlaces/textos de las cajas y escala.
- `ForegroundLab.tsx`: grupo «Ver cajas transparentes» en Mina; notas de orden por los pies
  para cajas, manteniendo las rocas SIEMPRE delante. Telemetría de prueba `data-player-height`
  (px de diseño) y `data-player-y` para comprobar los pies apoyados.
- Todo se monta en `/lab/foreground`; no se integró en `/adventure` ni se cambió su grafo.

## Corrección del renderer autorizada

Se detectó que el collider podía elevar a David al variar la escala. La corrección imperativa
existente del repo no bastaba: JSX seguía declarando un collider de altura fija 0.95.
Además la demo usa **dist**, y se recompiló el paquete para incorporar lo que ya estaba en src.

Se probaron candidatos **en copias ignoradas**, sin editar el paquete protegido antes de obtener
permiso. El candidato con solo `position` no bastó. El de altura + posición declarativas pasó
el smoke completo y el usuario autorizó aplicarlo. Cambio final en `GameTouchSpriteRuntime.tsx`:

```tsx
args={[0.55, sceneSpriteScale(depthScale, renderPosition[2], characterSize), 0.18]}
position={[0, sceneSpriteScale(depthScale, renderPosition[2], characterSize) - 0.95, 0]}
```

Se mantiene la actualización imperativa existente. Copia del diff de revisión (YA APLICADO):
`docs/agents/codex/reports/placeholder-collider.patch`. No volver a aplicarla encima.

**Importante:** durante la prueba otra sesión versionó temporalmente en HEAD un import hacia
`output/codex/renderer-candidate-2/index`. El archivo de trabajo `ForegroundScene.tsx` YA está
corregido para importar `@pointclick-engine/engine-renderer-r3f`. **Conservar esa corrección**;
no restaurarlo desde HEAD. El proyecto no debe depender de `output/`.

Las copias de prueba `output/codex/renderer-candidate*` pueden permanecer ignoradas. No se usan
en el código final, no hay que borrarlas ni publicarlas.

## Validación hecha

- `npm.cmd run build -w packages/engine-renderer-r3f`: salida 0, después del parche autorizado.
- `npm.cmd run typecheck`: salida 0 después del parche.
- `npm.cmd run lint -w apps/web-demo`: salida 0, sin avisos.
- `npm.cmd run test -w packages/engine-renderer-r3f`: **246/246**, 27 archivos, salida 0.
- `node e2e/smoke-placeholders.mjs`: pasó completo con el candidato de dos cambios.
  Se está repitiendo con el paquete real ya corregido: sesión exec **66989**.
  Último output recogido: transparencia y recorrido alrededor de las TRES cajas en verde;
  Viga del fondo y Viga intermedia en verde. Falta recoger centro/móvil/salida final.
- Smoke de rocas de Mina `node e2e/smoke-foreground.mjs` pasó antes de aplicar el parche final
  (con cajas y escala nuevas); repetirlo con el paquete final como regresión.

El smoke nuevo espera posiciones reales y pies en el suelo durante tres muestras, compara
píxeles con/sin caja y sin personaje, bloquea el paso directo con teclado y luego rodea el
obstáculo. No relajar la comprobación de apoyo en suelo para ocultar el fallo anterior.

Resultados esperados con el renderer corregido:

- Pueblo: 828 píxeles de David visibles, 781 teñidos por el cristal.
- Mina gris: 521 visibles, 502 teñidos.
- Mina cian: 2062 visibles, 1920 teñidos.
- Viga del fondo: 89.8 px (56 % de abertura estimada de 160 px).
- Viga intermedia: 187.6 px (57 % de abertura estimada de 330 px).
- Centro: 393.0 px (56 % de abertura estimada de 700 px).

Las aberturas son referencias artísticas aproximadas, no mediciones físicas exactas.

## Para continuar (en este orden)

1. Recoger salida de exec 66989 con `write_stdin`; si ya no existe, volver a ejecutar
   `node e2e/smoke-placeholders.mjs`. No asumir que una sesión sin salida terminó bien.
2. Comprobar que `ForegroundScene.tsx` importa el paquete normal y que no hay imports a
   `output/codex/renderer-candidate*` en fuentes finales.
3. Ejecutar `node e2e/smoke-foreground.mjs` y `node e2e/smoke-foreground-gallery.mjs`, en serie.
   La galería ya espera Pueblo preparado. No repetir el gate completo de la historia sin motivo.
4. Revisar visualmente `.playwright-mcp/placeholders/`: cajas transparentes, recorridos,
   `scale-Viga-del-fondo.png`, `scale-Viga-intermedia.png`, `scale-Volver-al-centro.png`, móvil.
5. Actualizar `app/lab/foreground/README.md` (la tabla aún dice Pueblo «Por preparar»).
   Escribir informe final `reports/placeholders-mine-scale.md` con alcance, autorización,
   assets, resultados reales, parche y capturas. Añadir nota final a NOTES.md.
6. `git diff --check` de archivos propios. Sin commit ni push. Resumir con enlaces a Pueblo/Mina.

Rutas de prueba: `http://localhost:3000/lab/foreground?scene=adv-town` y `...?scene=mine`.
Servidor compartido de desarrollo en 3000: no se reinició ni se debe matar por rutina.
Usar `npm.cmd` en PowerShell (npm.ps1 está bloqueado por política). No hay nuevas dependencias.
