# Validación por niveles

**Desde 2026-12-15, decisión del owner.** Los smokes de navegador son lentos (render por software, recorridos completos, un servidor compartido y poca memoria). Pasarlos todos en cada tarea se comía 20–30 minutos. Ahora se valida por niveles.

## Nivel 1 — en cada tarea (lo hace el agente)

1. `npm run typecheck` y `npm run lint`.
2. Tests de los paquetes o apps tocados (`npm run test -w <paquete>`). Si la tarea toca la aventura, también el recorrido headless: `npx vitest run adventure-content` en `apps/web-demo` (resuelve todos los puzzles en segundos, sin navegador).
3. **Solo los smokes de lo que se ha tocado**, según la tabla. Con `?test=fast` cuando el smoke lo admita.

| Si tocas… | Smokes |
|---|---|
| Motor: movimiento, clics, colisiones, cámara | `smoke-minimal` + `smoke-adventure` |
| Motor: luz, capas, planos, foco | `smoke:lighting` + `smoke:planes` (+ `smoke:states` si son capas de estado) |
| Contenido de la aventura (`adventure-content`, `app/adventure`) | `smoke-adventure` (+ `smoke:adventure-mobile` si cambia la interfaz) |
| La demo `/` o sus componentes | `smoke` |
| Un laboratorio | su smoke (`smoke:magma`, `smoke:mask-editor`, `smoke:scene-tuner`, `smoke:depth`, los `*foreground*`…) |
| Bocadillos o fuentes | `smoke:offline-font` + `smoke-adventure` |
| Solo docs | ninguno |

Siempre de uno en uno, con un solo servidor en :3000 y comprobando antes que no corre otro smoke ni el bench.

## Nivel 2 — al cerrar una fase o antes de enseñar algo al owner (lo hace opus)

La batería completa: `npm run smoke` y todos los `smoke:*`, más `bench:fps` si la fase toca rendimiento.

## En el informe

Di qué nivel has pasado y qué smokes, con su resultado literal. Si un smoke de la tabla no aplica, explica por qué.

## Presentación rápida de pruebas (C-011)

`smoke`, `smoke-minimal`, `smoke-adventure` y `smoke:adventure-mobile` añaden
`?test=fast` por defecto. Conservan otros parámetros (incluido `lighting=medium`).
`SMOKE_FAST=0` desactiva este modo para comprobar el ritmo normal. En PowerShell:
`$env:SMOKE_FAST="0"; node e2e/smoke-adventure.mjs`.

Solo se acelera la presentación: texto completo, cierre tras dibujarlo y sin pausa
de lectura; las opciones de diálogo siguen esperando la elección del jugador.
No se cambia el estado, el recorrido, las colisiones ni el movimiento.
Las esperas de la demo y del ejemplo mínimo observan el cierre real del bocadillo
en modo rápido; en modo normal conservan sus esperas originales.

`smoke:offline-font` mantiene el ritmo normal: comprueba la escritura y la fuente
local en el bocadillo real. Los demás smokes de laboratorios no recorren diálogos.
Cada smoke afectado imprime `SMOKE_DURATION_MS` y `MODE` al terminar.

Mediciones C-011 (2026-12-15), :3000, Chromium headless con SwiftShader, sin otro
smoke/bench simultáneo. Una ejecución por modo, mismo código y comprobaciones;
aventura incluye la mina nueva y 21 capturas por ejecución. Tiempos totales de
estas ejecuciones; valores exactos y logs en [C-011](../agents/codex/reports/C-011.md).

| Archivo en `e2e/` | Normal (`SMOKE_FAST=0`) | Rápido (por defecto) | Reducción | Resultado en ambos |
|---|---:|---:|---:|---|
| `smoke.mjs` | 277.2 s | 119.4 s | 57 % | 69/69 |
| `smoke-minimal.mjs` | 27.4 s | 9.1 s | 67 % | 8/8 |
| `smoke-adventure.mjs` | 511.7 s | 213.9 s | 58 % | 62/62 |
| `smoke-adventure-mobile.mjs` | 172.9 s | 47.2 s | 73 % | 11 grupos PASS, vertical y horizontal |

La última pasada de C-011 fue `smoke-adventure.mjs` en modo normal (62/62).
`smoke-offline-font.mjs` también pasó con escritura normal y red externa bloqueada.

## Contar un fallo de BASS o Queen

Con `?debug` en la dirección (`/demos/bass?debug`, `/demos/queen?debug`) sale un botón con la sala y el sitio del protagonista. Abierto, salta a cualquier sala
y copia un informe con un enlace que vuelve al mismo punto (`?debug=18,150,136`); «Copiar con la partida» añade todo lo hecho hasta ahí. No toca las
partidas guardadas. Lo comprueba `npm run smoke:debug` (con `<url> all`, abre todas las salas).
