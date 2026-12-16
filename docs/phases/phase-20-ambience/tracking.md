# Phase 20 — Tracking

> Marca `[x]` solo con Success Criteria validados. Tras cada tarea: gate técnico y todos los smokes (`smoke`, `smoke:states`, `smoke:lighting`, `smoke:depth`).
> Diseño: [ADR-0015](../../decisions/0015-ambient-lights-and-scene-planes.md). Decisiones del owner (sí a las cuatro) en el [README](README.md).

## Luces con carácter

- [x] [01-light-profiles](tasks/01-light-profiles.md) — sonnet — _core 783, renderer 217; smokes verdes_ — perfiles `bulb`, `flame`, `led` y luz de área, core + renderer + laboratorio (absorbe la antigua 02)
- [x] 03-dark-emissive-art — Codex vía QUEUE (Q-018..Q-027), revisado en edc66ed — versión oscura pintada y máscara emisiva de los cinco fondos
- [x] 04-adventure-light-design — sonnet (reasignada) — _calibrado a ojo, importable en /lab/scene-tuner; smoke-adventure 366 → 577 s con render por software_ — luces en las fuentes pintadas de cada escena (inventario del README), ambiente bajo, calibrado en `/lab/lighting`; capturas por escena

## Huecos y planos

- [x] [05-scene-planes](tasks/05-scene-planes.md) — sonnet — _core 800, renderer 224; /lab/planes y smoke:planes. Pendiente al integrar (07): cursor de /adventure, dianas de drop y approach por plano, luz sobre plano desplazado vista a ojo_ — `planes` con huecos, orden por los pies, cámara con seguimiento y parallax, interacción, luz y foco por plano; `/lab/planes` (absorbe la antigua 06)
- [x] [07-doorway-cutouts](tasks/07-doorway-cutouts.md) — sonnet — _puerta de la habitación hecha (smoke-adventure 59/59); la mina, pendiente del owner; la nota TODO sigue visible con la puerta reparada_ — puerta de la habitación y mina recortadas, con lo de detrás pintado; David pasa y queda enmarcado; una zona solo visible por un hueco

## Fondos vivos

- [x] [08-living-layers](tasks/08-living-layers.md) — sonnet — _core 811, renderer 233. Pendiente: la luz emitida se desplaza dos veces sobre su propio plano con seguimiento; perfiles de luces emitidas no se paran con movimiento reducido_ — planos shader `flow` y `glyphs` (atlas de caracteres por una polilínea), luces emitidas que acompañan a la capa
- [x] [09-heap-magma](tasks/09-heap-magma.md) — sonnet — _core 813, renderer 234, demo 108; smokes verdes. Límites: lámpara flotante y su dibujo se separan unos px con la cámara; doble desplazamiento de la luz emitida_ — río de magma vivo con letras hexadecimales que iluminan a David

## Fidelidad al dibujo y mina (decisiones del owner del 2026-12-15)

- [x] [12-faithful-collisions](tasks/12-faithful-collisions.md) — sonnet — _zona transitable poligonal; vallas del pueblo como planos; giro de muros en findPath corregido aparte (213801e)_ — zona transitable fiel al dibujo; vallas y barandillas del pueblo como piezas por delante/detrás
- [x] [13-mine-scene](tasks/13-mine-scene.md) — sonnet — _smoke-adventure 62/62_ — `adv-mine`, escena nueva entre pueblo y backlog, con las rocas de Codex
- [x] [14-foreground-into-adventure](tasks/14-foreground-into-adventure.md) — sonnet — _smoke-minimal repetido: 8/8 (el fallo era la carga de la máquina)_ — piezas de `/lab/foreground` (backlog, máquinas, heap) en la aventura, con su luz
- [x] [15-plane-depth-map](tasks/15-plane-depth-map.md) — sonnet — _el suelo del umbral se despega 5 px en vez de 32; smoke-planes, smoke-lighting y smoke-adventure 62/62. Candidatos: túnel de la mina y río del heap_ — mapa de profundidad en los planos: el pasillo de la habitación con parallax por píxel, sin despegarse del umbral (opción elegida por el owner)
- [x] [17-atmosphere](tasks/17-atmosphere.md) — sonnet — _core 836, renderer 250; smoke-planes, smoke-lighting y smoke-adventure 62/62; los sprites cuentan como interior_ — grupos de planos, atmósfera (niebla, hora del día, noche) y luces por grupo (ADR-0016)
- [x] [16-window-parallax](tasks/16-window-parallax.md) — sonnet — _cielo, montañas (grupo exterior-far, más calima) y horizonte por ventana; emisiva provisional hasta Q-040; smoke-adventure 62/62_ — las dos ventanas de la habitación con cielo y horizonte en capas, cada una a su distancia
- [x] [18-exterior-views](tasks/18-exterior-views.md) — sonnet — _sala de máquinas y pueblo con seguimiento; noche y niebla preparadas (flags exterior.night y exterior.fog); niebla en espacio lineal; smoke-adventure 62/62, móvil, planes y lighting PASS_ — puerta de la sala de máquinas, cielo del pueblo, calima del heap; nota del túnel de la mina
- [x] [19-plane-shadows](tasks/19-plane-shadows.md) — sonnet — _core 845, renderer 252; smoke-planes y smoke-lighting PASS; smoke-adventure se corta en el pueblo v6 (ajeno, en curso); con oclusor y suavidad, −38 % en software: softness 0 = una muestra_ — sombras de los planos con `baseZ` sobre el suelo, los planos de detrás y los sprites (ADR-0017)
- [x] [21-flashlight-in-adventure](tasks/21-flashlight-in-adventure.md) — sonnet — la linterna de C-012 como ítem, en la mano de David, con su cono y sus sombras
- [x] [20-mine-layers](tasks/20-mine-layers.md) — sonnet — postes como assets (iluminados y oscuros) que esconden y hacen sombra con la linterna; columnas de la mina que esconden y hacen sombra; fondo del túnel con profundidad y niebla violeta
- [x] [22-wall-shadow-receivers](tasks/22-wall-shadow-receivers.md) — sonnet — paredes laterales como receptores de sombra (`shadowWalls`, mapa de receptores horneado)
- [x] [23-mine-modular](tasks/23-mine-modular.md) — sonnet — _4 piezas con sombra (límite del motor): postes cercanos, segundo marco y cajas TODO_ — la mina sobre un fondo vacío con cada elemento como asset (vigas quietas, con sombra, sin recortar el fondo)
- Pulido acumulado (al final, decisión del owner): nota TODO de la puerta, pato con pico, botón del interfono en la emisiva, David oscuro con su linterna, glitch más marcado

## Gate

- [x] [11-performance](tasks/11-performance.md) — sonnet — _/adventure 16 → 25 fps, /lab/planes 11 → 38 (software); calidad automática; /lab/depth sigue lento (su compositor)_
- [ ] [10-ambience-gate](tasks/10-ambience-gate.md) — opus — _batería 18/18 y bench hechos (8d535b1); adv-engine en medium empeora (piezas nuevas); falta el visto bueno del owner_ — capturas de las cinco escenas, fps en `low`/`medium` (escritorio y móvil emulado), revisión con el owner

## Más adelante (no planificado)

- Lens flare (linterna, soles con oclusión) · neones como formas y materiales
