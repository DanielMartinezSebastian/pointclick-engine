# Polvo iluminado en el laboratorio de la mina

**Estado**: hecha, pendiente de revisión de Claude.
**Origen**: petición directa del usuario; ampliación de C-012, sin cambiar su estado revisado ni tomar C-013.
**Archivos**:
- Nuevos: `apps/web-demo/app/lab/flashlight/DustVolume.tsx` y `apps/web-demo/lab-content/flashlight/{dust,dust.test,lightSlots,lightSlots.test}.ts`.
- Modificados: `app/lab/flashlight/{FlashlightLab,Optics,ConeShadows}.tsx`, `lab-content/flashlight/{scene,shadows}.ts` dentro de web-demo; `e2e/smoke-flashlight.mjs`; notas y continuidad de Codex.

## Qué hace

`/lab/flashlight` tiene polvo flotando bajo el farol, activable mediante «Polvo bajo el farol». Permite ajustar cantidad y velocidad, apagar la luz del farol y colocar a David apuntando a las motas con «Iluminar el polvo».

Las partículas reciben la luz cálida del farol y el cono de la linterna con atenuación, color y dirección suavizada nativos. Sin fuentes encendidas quedan invisibles. La intersección con el panel consulta su alfa: la madera bloquea los rayos y los huecos transmiten. El volumen se dibuja detrás del panel y del personaje cercano.

## Decisiones (y desviaciones de la ficha, con su motivo)

Petición directa posterior a C-012: trabajo aislado en el lab, sin API pública nueva ni cambios en core/renderer/adventure. No requiere assets de imagen: motas suaves procedurales, un lote Points por emisor, movimiento e iluminación GPU y geometría reutilizada. `DUST_EMITTERS` permite definir otros volúmenes y luces asociadas.

Presupuesto global máximo low/medium/high: 96/240/420 motas, repartido entre emisores. Cantidad inicial 0.65: 62/156/273. Desactivado o cantidad cero no dibuja partículas. Velocidad cero y preferencia de movimiento reducido congelan el movimiento conservando la iluminación. Semillas deterministas, sin objetos React por partícula; recursos liberados al desmontar.

Al probar el farol sin linterna apareció un supuesto incorrecto de C-012: el empaquetador nativo limita por calidad y luego compacta las luces apagadas. `lightSlots.ts` replica ese orden y permite identificar farol/linterna/rebote incluso al apagar fuentes. También se corrigieron los índices de `ConeShadows`, antes fijos. La función GLSL de transmisión por el panel es compartida con las partículas.

La telemetría CPU estima brillo sin oclusión; el shader GPU sí consulta el alfa. El smoke verifica imágenes reales, además de conteos y estado.

## Validación

| Comando | Resultado |
|---|---|
| `npm.cmd run typecheck` | exit 0 |
| `npm.cmd run lint` | exit 0, sin avisos |
| `npm.cmd run test -w apps/web-demo -- --maxWorkers=2` | `Test Files 21 passed (21)`; `Tests 137 passed (137)` |
| `node e2e/smoke-flashlight.mjs --dust` | PASS polvo, móvil y cero errores; pasada de diagnóstico aislada |
| `node e2e/smoke-flashlight.mjs` | 15 grupos PASS, cero errores de página/consola/recursos |
| `node e2e/smoke-flashlight.mjs --bench` | cuatro perfiles PASS; cero errores |
| `git diff --check` | exit 0 |

Smoke completo: polvo visible por farol/linterna/sin luces = **227/80/0 píxeles** respecto de la imagen sin partículas. Comprueba animación, pausa por movimiento reducido y reanudación, presupuesto low/high, cantidad cero y guardados intactos. Regresiones previas también pasan: agarre al caminar, scroll rueda/táctil, oclusión por panel/silueta, luz por huecos, escala y calidad. Sombras: **9564 muestras bloqueadas / 6174 transmitidas**; aporte a la cara del panel desde delante/detrás **72.23/0.00**.

Bench con polvo activo, DPR 1, calentamiento 2 s y muestra 5 s; escritorio 1280×720 y móvil emulado 390×844 CPU×4. SwiftShader confirmado: estos datos no representan GPU ni móvil físico.

| Perfil | Calidad | Motas | FPS media | FPS p5 | Frames >50 ms |
|---|---|---:|---:|---:|---:|
| Escritorio | low | 62 | 38.67 | 29.94 | 0 |
| Escritorio | medium | 156 | 32.19 | 20.00 | 4 |
| Móvil emulado | low | 62 | 30.20 | 14.99 | 25 |
| Móvil emulado | medium | 156 | 36.56 | 15.02 | 19 |

Datos: `output/perf/flashlight-2026-12-15T22-04-46-542Z.{json,md}`. Sin comparativa controlada polvo activo/inactivo: no atribuir toda diferencia frente al bench anterior al nuevo sistema.

## Capturas

Inspeccionadas `.playwright-mcp/c012/dust-lantern.png` y `dust-flashlight.png`: motas cálidas bajo el farol y motas reveladas por la linterna con el farol apagado. Capturas de regresión y bench en el mismo directorio.

Logs: `.playwright-mcp/mine-dust-{smoke,isolated,bench}.log`.

## No verificado / pendiente

Integración en otras escenas y exposición como API de la librería fuera de esta petición. La oclusión del polvo soporta el panel del laboratorio; para otros obstáculos hay que ampliar el registro de oclusores. No añade sombras volumétricas de David. Conserva el prototipo 2.5D de receptores de C-012.

C-013 sigue `[ ]` habilitada en la cola, sin comenzar. C-012 sigue revisada; este cambio directo necesita revisión propia. No se modificó `next.config.ts`, layout/CSS global ni archivos de paquetes. Sin commit ni push. Ventana de navegador liberada y servidor conservado.
