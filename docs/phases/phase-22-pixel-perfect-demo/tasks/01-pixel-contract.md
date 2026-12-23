# 01 — Contrato de píxel y fixtures

## Prerequisites

Adventure cerrada por el owner. Leer arquitectura de capas y contrato de API.

## Action

Definir resolución lógica, píxeles por unidad, escalas enteras, DPR, encuadre,
bandas, pivotes y política de cámara. Usar 320×180 y 32 px/unidad como primera
hipótesis, no como constantes universales del motor. Preparar fixtures nativos:
cuadrícula, personaje pequeño, objeto con normales y fondo con líneas de un píxel.
Separar movimiento físico continuo del ajuste visual a la cuadrícula.
Proponer ADR/migración antes de cambiar una API pública.

## Success Criteria

Reglas reproducibles y fixtures sin reescalado previo. Se documenta qué significa
pixel perfect en pantalla y en el buffer lógico; `nearest` no se considera prueba.

## On Complete

Marcar tracking y enlazar contrato/fixtures. No modificar Adventure para adaptarla.
