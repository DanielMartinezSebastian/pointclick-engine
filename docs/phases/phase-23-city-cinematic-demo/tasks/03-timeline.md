# 03 — Timeline y recorrido

## Prerequisites

Luz validada y estrategia de reloj determinista resuelta con el trabajo activo
del proyecto. `sequence-v1.json` es previs, no API estable.

## Action

Definir datos de pistas y evaluación absoluta en segundos. Implementar coche por
segmentos/curvas, orientación tangente y ruedas según distancia. Incluir cámaras,
focos y señales de plano. Pausar, buscar tiempo y reiniciar sin efectos acumulados.
Conservar core libre de Three/React. Dividir definición/evaluador y adaptación
visual en tareas independientes si el alcance excede cuatro horas.

## Success Criteria

Un mismo tiempo produce posiciones y luces iguales con cualquier tasa de render.
Seek/replay no duplica eventos. No afecta al reloj ni la partida de Adventure.

## On Complete

Marcar tracking, probar el evaluador sin navegador y documentar el contrato aprobado.
