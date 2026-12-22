# Phase 21 — Editor de escenas

**Objetivo**: un editor único y sencillo para colocar todo lo que admiten el motor y el renderer, con la vista final del juego y vistas 3D a la vez.
**Duración estimada**: 4–6 semanas
**Estado**: active (2026-12-22). Arquitectura en [ADR-0018](../../decisions/0018-scene-editor.md). El owner pidió empezar sin responder a las decisiones: se siguen las recomendadas (abajo)
**Owner**: Daniel Martínez Sebastián

---

## Por qué

El owner (2026-12-22): «un editor de la aventura pudiendo usar todas las herramientas al estilo Blender
simplificado mezclado con Unity, pero solo para las opciones que tiene disponibles el engine y el renderer…
muy sencillo para posicionar bien los elementos en la escena, además de otras cosas útiles, en una interfaz
amigable que permita combinar vistas 3D a la vez que la vista final». Hoy hay que saltar entre seis
laboratorios, cada uno con su guardado, y la interfaz de `/lab/scene-tuner` «es penosa para trabajar»
(pendientes en su [README](../../../apps/web-demo/app/lab/scene-tuner/README.md#pendiente-la-interfaz)).

## Resultado esperado

- `/editor`: abrir cualquier escena, seleccionar cualquier elemento en cualquier vista, moverlo con
  flechas o arrastrando, editar sus propiedades y guardar al repo (en desarrollo) con deshacer y rehacer.
- Vistas combinables: juego (resultado final), perspectiva 3D, planta (desde arriba) y alzado (cámara del juego).
- Modo «Jugar» como el Play de Unity: David recorre la escena editada; al parar, todo vuelve al punto de edición.
- Las seis escenas migradas al JSON de colocación sin cambios visibles (capturas antes y después).
- Smoke del editor; los laboratorios de contenido (`scene-tuner`, `mask-editor`) redirigen al editor.

## Interfaz (resumen; detalle en las tareas 05–11)

```
┌ Barra: escena ▾ · Editar/▶ Jugar · deshacer/rehacer · calidad · historia ▾ · guardado ● ┐
├ Jerarquía ──┬ Vistas: 1, 2 o 4 (juego · 3D · planta · alzado) ─────────┬ Inspector ───┤
│ Escena      │                                                          │ propiedades  │
│  Fondo      │      selección compartida, gizmo de mover (G/flechas)    │ del elemento │
│  Planos     │                                                          │ seleccionado │
│  Luces …    │                                                          │              │
├─────────────┴ Consola: validación · recursos · estado de la historia ──┴──────────────┤
```

Atajos estilo Blender con equivalentes de Unity: `G`/`W` mover, `X`/`Y`/`Z` restringir eje, `Ctrl` imán,
`F` encuadrar, `H` ocultar, `1`/`3`/`7` vistas, `Ctrl+Z`/`Ctrl+Y`, `Ctrl+D` duplicar, `Supr` borrar.

## Qué se edita (todo lo que admite el motor hoy)

Fondo y capas (oscura, emisiva), suelo y zona transitable, paredes, escala de profundidad, cámara y su
seguimiento, atmósfera por grupos, planos (imagen, rect, máscara, profundidad, línea de suelo, foco,
capas vivas, sombra y silueta), paredes de sombra, luces de escena, luz del jugador y superficie de David,
partículas, hotspots, salidas, NPCs, ítems colocados, capas de estado, punto de inicio y llegadas.
**Fuera**: diálogos, acciones y condiciones (se ven, se editan en código), audio, i18n.

## Decisiones del owner (pendientes)

1. **Guardar al repo** con una ruta solo de desarrollo (recomendado) o solo navegador + exportar.
2. **Mínimo viable**: luces, partículas, planos y zona transitable primero (recomendado); después hotspots,
   salidas, NPCs e ítems.
3. **Atajos**: Blender por defecto con los de Unity a la vez (recomendado), o elegir uno.
4. **Migración**: escena a escena empezando por la habitación (recomendado), o todas de golpe.

## Antes de empezar

La [revisión del motor del 2026-12-22](../../reviews/2026-12-22-engine-review.md) propone ajustar ADR-0018
(escena entera como datos con JSON Schema) y hacer antes la proyección única de cámara, el espacio de autor en
píxeles y las instancias en vez de singletons. Decidir eso cambia las tareas 01, 03, 08 y 09.

## Tareas

Ver [tracking.md](tracking.md). Modelo puro y datos (01–04), interfaz (05–11), herramientas (12–16),
integración y cierre (17–20).
