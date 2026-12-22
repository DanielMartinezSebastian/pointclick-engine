# Evaluación del editor (2026-12-22)

Qué edita ya `/editor`, qué del motor y del renderer falta, cómo se compara con Unity y Godot, y en qué orden
seguir. Se actualiza al cerrar cada bloque de tareas.

## Ya se puede

- Escena real (luz, planos, sombras, linterna, David) en la vista de juego, vista 3D, flags de historia.
- Jerarquía: búsqueda, ojo y candado por elemento y grupo, **Añadir** (13 plantillas), duplicar, borrar
  (bloqueado si el elemento tiene lógica en `scenes.ts`), menú contextual.
- Herramientas: **Seleccionar** (Q; clic, Mayús/Ctrl+clic, recuadro), **Mover** (W/G; arrastrar la selección),
  flechas (1 px; Mayús, 10 px), Ctrl+D, Supr, Ctrl+A, Esc. Mover varios es un solo paso de deshacer.
- Polígonos: vértices de la zona transitable (y huecos), máscaras y siluetas de planos, paredes de sombra:
  arrastrar, doble clic añade, clic derecho quita.
- Inspector: un control por propiedad, opcionales para añadir y quitar, la lógica del elemento en solo lectura.
- Iluminación: ambiente, capas, sombras de sprites; por luz, dureza, `castShadows` y `affects`; la linterna y la
  superficie de David (todo el juego).
- Marcadores filtrables por tipo (M los oculta todos). Guardar al repo con deshacer completo.

## Falta del motor y del renderer

| Prioridad | Qué | Hoy | Propuesta |
|---|---|---|---|
| Alta | **Zoom y desplazamiento** en la vista de juego, **F** para encuadrar | Encuadre fijo | Rueda y espacio+arrastrar, como Unity/Godot |
| Alta | **Tiradores de tamaño**: cajas de hotspots, salidas, muros (`halfSize`, `rotationY`); `rect` de planos y capas | Solo números | Herramienta Rect (T): esquinas y lados |
| Alta | **Tiradores de luz**: radio, dirección y ángulo del foco, tamaño del área | Solo números | Círculo y cono arrastrables |
| Alta | **Puntos secundarios**: `approach` de hotspots y NPCs, `spawnPosition`/`targetPosition` de salidas | Solo números | Marcadores enlazados con una línea al dueño |
| Media | **Orden** de planos y capas (importa al pintar) | Número de orden implícito | Arrastrar en la jerarquía |
| Media | **Recursos**: elegir imagen, oscura, emisiva, mapa de profundidad | Texto | Navegador de `public/assets` con miniaturas (21.15) |
| Media | **Capas vivas**: rutas de `flow` y `glyphs` con anchos | Números anidados | Herramienta de polilínea con ancho por punto |
| Media | **Escala de profundidad**: líneas `far`/`near` arrastrables, David fantasma en el cursor | Números | Dos líneas con la altura en px |
| Media | **Jugar** (21.12) y **estados de historia** guardables (21.13) | Flags sueltas | Play/Stop de Unity; preajustes por escena |
| Media | **Consola de validación** con clic al elemento (21.14) | Avisos de lógica huérfana | `validateContent` en vivo |
| Baja | Seguimiento de cámara en la vista (límites, parallax) | Cámara quieta | Botón «previsualizar seguimiento» |
| Baja | Cajas de clic de NPC (`clickBox`) y colisión de ítems | Números | Como las cajas de hotspots |
| Baja | Renombrar ids con lógica | Bloqueado | Renombrar en JSON y en `scenes.ts` a la vez |
| Baja | Copiar y pegar entre escenas | — | Portapapeles del editor |

## Comparación con editores de motores

| Unity / Godot | Aquí | Falta |
|---|---|---|
| Herramientas Q/W/E/R/T y atajos | Q seleccionar, W/G mover | R/T (tamaño y rect), E (rotar, solo `rotationY`) |
| Gizmos filtrables | Sí (menú Marcadores, M) | Tamaño de iconos |
| Jerarquía con crear, duplicar, borrar, arrastrar para reordenar | Crear, duplicar, borrar, contextual | Reordenar y emparentar (planos) |
| Inspector por componentes plegables, multiedición | Por propiedad, anidados plegables | Editar varios a la vez |
| Vista de escena con zoom, paneo, encuadrar, rejilla e imán | Encuadre fijo | Todo eso (prioridad alta) |
| Proyecto/Assets | — | Navegador de recursos |
| Play/Pause | — | Modo Jugar |
| Consola con enlaces | Avisos de lógica | Validación completa con clic |

## Orden propuesto

1. Zoom, paneo y F; herramienta Rect con tiradores de cajas y rectángulos; tiradores de luz; puntos secundarios.
2. Reordenar en la jerarquía; navegador de recursos; capas vivas.
3. Jugar, estados de historia y consola de validación (21.12–21.14).
4. Vistas de planta y alzado y 4 vistas (21.09); multiedición en el inspector.
