# Fase 22: demo pixel perfect

**Estado:** planificada, bloqueada hasta cerrar la demo Adventure inicial.
**Owner:** proyecto; planificación inicial de Codex, 2026-12-22.
**Objetivo:** demostrar un perfil pixel perfect reutilizable sin restringir los assets ni cambiar el estilo de Adventure.
**Estimación:** desglosar al activar la fase; cada tarea debe dividirse en bloques de 2–4 horas si excede ese alcance.

## Activación

El owner debe dar por cerrada Adventure en funcionamiento y aspecto, incluida su
iluminación y el editor necesario para mantenerla. No iniciar esta implementación
solo porque la fase 18 esté marcada como completada en la historia del proyecto.

## Propuesta

- Demo independiente; ruta propuesta `/demos/pixel-perfect`, aún inexistente.
- Resolución lógica inicial propuesta 320×180, configurable.
- Assets de ejemplo a resolución nativa; referencia inicial 32 píxeles por unidad.
- Render a resolución lógica, ampliación entera y bandas cuando hagan falta.
- DPR, tamaño de ventana y zoom definidos por una política explícita.
- Ajuste visual de cámara/sprites a la cuadrícula, separado de física/pathfinding.
- Sin FXAA, desenfoque o posprocesado que rompa la cuadrícula en el perfil estricto.
- Comparación con el perfil fluido 2.5D existente y documentación de compromisos.
- Importador avisa de mapas desalineados, pivotes o escalas incoherentes; el motor
  sigue aceptando otras resoluciones y juegos con otras reglas de arte.

## Tareas

- [01 — Contrato de píxel y fixtures](tasks/01-pixel-contract.md).
- [02 — Presentación a escala entera](tasks/02-integer-rendering.md).
- [03 — Demo, validación y guía de consumo](tasks/03-demo-and-validation.md).

## Éxito

Un píxel lógico ocupa un bloque uniforme de píxeles de salida a cada escala
entera; cámara y movimiento no introducen píxeles de tamaños alternos. Cambiar de
ventana o DPR no deforma el arte. Adventure conserva su perfil fluido. Validación
visual y pruebas se ejecutan cuando se active la fase, no durante la integración
actual de Adventure.

Ver [tracking](tracking.md) y [backlog](../../BACKLOG.md).
