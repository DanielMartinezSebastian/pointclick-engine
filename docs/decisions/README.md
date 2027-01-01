# Architecture Decision Records (ADRs)

Decisiones arquitectónicas registradas con contexto, decisión, y consecuencias.

## Por qué ADRs

Cuando alguien (humano o subagente) se pregunta "¿por qué se eligió X en lugar de Y?", la respuesta vive aquí. Evita re-debatir decisiones ya tomadas.

## Formato

Cada ADR es **~30 líneas**. Estructura:

```markdown
# NNNN-<slug>

**Status**: accepted | superseded by NNNN | deprecated
**Date**: YYYY-MM-DD

## Context
<3-5 líneas: el problema>

## Decision
<1-2 líneas: qué decidimos>

## Consequences
- ✅ Pro 1
- ✅ Pro 2
- ❌ Con 1

## Alternatives considered
- Alt A: por qué no
- Alt B: por qué no
```

## ADRs actuales

- [0001 — Zustand for state management](0001-zustand-for-state.md)
- [0002 — useFrame from R3F for game loop](0002-useframe-for-loop.md)
- [0003 — Monorepo with demo inside](0003-monorepo-with-demo.md)
- [0004 — Modular docs strategy (subagent-first)](0004-modular-docs-strategy.md)
- [0005 — Renderer ports design (GameLoopPort, InputPort, ViewportPort)](0005-renderer-ports-design.md)
- [0006 — Command/Event architecture (bidirectional web ↔ game)](0006-command-event-architecture.md)
- [0007 — Release strategy (npm scope, versioning, publish process)](0007-release-strategy.md)
- [0008 — Multiplayer architecture (agnostic transport + state partition)](0008-multiplayer-architecture.md)
- [0009 — El runtime vive en los paquetes, no en la demo](0009-runtime-lives-in-packages.md)
- [0010 — Modelo narrativo declarativo (flags, condiciones, acciones)](0010-declarative-narrative-model.md)
- [0011 — Capas de escena condicionales](0011-scene-overlays.md)
- [0012 — Iluminación por capas y efectos de cámara](0012-layered-lighting-and-camera-effects.md)
- [0013 — Estados recortados y animación ambiental de overlays](0013-ambient-overlay-animation.md)
- [0014 — Laboratorio de planos con profundidad (prototipo)](0014-layer-depth-laboratory.md)
- [0015 — Fuentes de luz con carácter, planos con huecos y fondos vivos](0015-ambient-lights-and-scene-planes.md)
- [0016 — Vistas al exterior por capas y atmósfera entre ellas](0016-layered-views-and-atmosphere.md)
- [0017 — Sombras proyectadas por los planos](0017-plane-shadows.md)
- [0018 — Editor de escenas](0018-scene-editor.md) — datos colocables en JSON, lógica en TS, guardado solo en desarrollo
- [0019 — Espacio de autor en píxeles](0019-pixel-author-space.md) — píxel del fondo + fila del suelo; el mundo es formato de ejecución
- [0020 — Sombras de sprites y máscara de luces](0020-sprite-shadows-and-light-masks.md) — dureza, `castShadows` y `affects` por luz; personajes e ítems proyectan sombra
- [0021 — Movimiento y salidas independientes de los fps](0021-frame-rate-independent-movement.md) — salida por el paso entero, física sin pasarse, atasco por tiempo, reintento con orden nueva
- [0022 — Cinemáticas y luz en el mundo](0022-cinematics-and-world-lighting.md) — ruta y planos con evaluación absoluta, luces del host, `lighting.space: "world"`, viewport sin jugador
- [0028 — Varios juegos en una página](0028-game-scopes.md) — cada juego, su ámbito; sin pedirlo, el común de siempre
- [0027 — API pública y avanzada](0027-public-and-advanced-api.md) — qué es estable, qué puede cambiar y qué no se exporta
- [0026 — Las escenas dirigidas se quedan en cada juego](0026-directed-scenes-stay-in-games.md) — comparación de BASS y Queen, y por qué no hay un director común
- [0030 — Los personajes 3D son contenido](0030-characters-as-content.md) — `characters`, sus clips y cómo se sabe su paso
- [0029 — Los modelos 3D y la cámara son contenido](0029-volume-as-content.md) — `scene.models`, `camera.view` y la vista 3D del editor
- [0025 — Zonas del suelo y escenas con volumen](0025-floor-areas-and-volume.md) — `ground.areas` (cerradas, con altura o con guion), cámara propia y personajes de mallas
- [0024 — Física intercambiable](0024-swappable-physics.md) — una plana de serie, sin dependencias, y Rapier aparte para escenas con volumen
- [0023 — Clima de pantalla](0023-screen-weather.md) — bruma que deriva, lluvia, nieve, ceniza, haces y relámpagos en un quad (`scene.weather`)
- [0019 — Sombras de sprites, máscara y dureza de las luces
## Cómo añadir un ADR

1. Próximo número libre (e.g., `0005`)
2. Slug descriptivo en kebab-case
3. Crear `NNNN-slug.md` desde el formato arriba
4. Añadir entrada en este README
5. Commit: `docs(adr): NNNN <título>`

## Cuándo NO crear ADR

- Para detalles de implementación (van en código o componentes/)
- Para decisiones triviales (qué nombre de variable)
- Para tareas (van en phases/*/tasks/)
