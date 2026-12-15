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
