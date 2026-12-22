# Pendientes

Lo que queda abierto fuera de la fase activa (fase 21, el editor). Actualizado el 2026-12-22, tras llevar a `main`
las fases 18–21.04. Cada punto se convierte en tarea o fase propia cuando se empiece.

## Librería limpia para su uso

| # | Pendiente | Notas |
|---|-----------|-------|
| L1 | **Instancias en vez de singletons** | `createGame()` con sus stores (zustand *vanilla*) y el renderer por contexto; instancia por defecto para no romper la API. Toca la API pública: issue + migración ([CLAUDE.md](../CLAUDE.md)). Antes de las vistas múltiples del editor (21.08–21.09). [Revisión](reviews/2026-12-22-engine-review.md), punto 5. |
| L2 | **`dist` para Node ESM** | Extensiones `.js` en las importaciones o empaquetar con tsup. Requisito del servidor MCP (revisión, punto 7) y de usar el core desde Node. |
| L3 | **Versión y contrato** | `CLAUDE.md` y los paquetes siguen en 0.6.0; las fases 18–21 añaden luz, planos, sombras, `sceneProjection`, `sceneAuthoring` y `sceneSpace`. Decidir la versión (0.7.0) y repasar `LIBRARY_API_CONTRACT_V1.md` y `LIBRARY_CONSUMPTION_GUIDE.md`. Publicar en npm lo hace el owner. |
| L4 | **Escena entera como datos + JSON Schema** | Hoy el JSON es la colocación y la lógica va en TS (ADR-0018). Condiciones y acciones ya son datos: pasarlas al JSON y generar el schema desde los tipos (revisión, punto 4). |
| L5 | **Servidor MCP del motor** | `list_scenes`, `get_scene`, `patch_scene`, `validate_scene`, `render_scene`, `what_is_at(px)`, `play_path` (revisión, punto 7). Tras L2 y 21.00d. |

## Motor

| # | Pendiente | Notas |
|---|-----------|-------|
| M1 | **Salidas que dependen del fps** | Una salida se cruza antes de llegar a la diana o el jugador no se detiene a tiempo con render lento: `smoke-adventure` falla entre 19/20 y 21/26 con y sin los últimos cambios. Revisar cómo se disparan las transiciones (por tiempo de juego, no por fotograma). |
| M2 | **Reloj determinista (21.00d)** | En la rama local `wip/21-00d-deterministic-clock` (1557704): funciona, pero `smoke-flashlight-adventure` baja de 12 a 10 y no se aísla con un solo archivo. Falta pasar las esperas de `smoke-adventure` a tiempo de juego. Resolvería también M1 en las pruebas. |
| M3 | **Fallos de movimiento antiguos (por verificar)** | Anotados en octubre: `approach` de un hotspot devolvía al jugador al inicio; `spawnPosition` de una transición se ignoraba en el renderer; el jugador no pasaba de z ≈ 23.8. Comprobar si siguen. |
| M4 | **Rendimiento de sombras y luz** | Hornear máscaras de sombra de luces estáticas y acumular la luz una vez por pantalla (revisión, punto 8). Medir antes en GPU real de móvil. |

## Contenido y laboratorios

| # | Pendiente | Notas |
|---|-----------|-------|
| C1 | Sombra del marco de la ventana de la habitación | Necesita la luz de la ventana fuera, detrás del cristal. |
| C2 | Niebla del exterior en `adv-town` | `smoke-exterior` falla en la niebla; ya fallaba antes de subir los límites de luces. |
| C3 | Ajustes guardados del afinador | Los rigs del navegador anteriores a `hallway-spill` y `monitor` las recuperan con «Recuperarlas». `lighting/mine.json` duplica la luz de la mina que ya está en `layout/adv-mine.json`: unificar al retirar los laboratorios (21.18). |
| C5 | **Oclusión y respuesta a la luz por asset y por plano** (pedido del owner, 2026-12-22) | En el backlog, la librería de la derecha (un plano sin `castShadow`) tapa el halo de la linterna pero no su luz: la linterna ilumina el suelo por delante de la librería. Hace falta, por plano e ítem: tapar la luz (hoy `castShadow`, como mucho 4 piezas por escena: subir el límite u ocluir sin sombra proyectada) y decidir si le afectan las luces (`receivesLight` / grupos por pieza, equivalente a `affects` del lado del receptor). Editable en el inspector. |
| C4 | Móvil y Safari sin verificar | Temblor del sprite, opciones de diálogo, arrastre en la mochila; Safari/iOS. |
