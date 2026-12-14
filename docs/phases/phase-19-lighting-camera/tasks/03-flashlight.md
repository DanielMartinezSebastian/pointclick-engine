# Task 19.03 — Linterna del jugador

**Modelo**: sonnet | **Blocks**: 06 | **Blocked by**: 02

**Archivos permitidos**: `packages/engine-renderer-r3f/src/**`, `packages/engine-core/src/**` y sus tests.

## 🎯 Objetivo

Que `playerLight` (19.01) siga al jugador y apunte hacia donde mira su sprite (decisión del owner: dirección por sprite, igual en táctil).

## 📝 Instructions

1. Posición = posición del jugador + `offset` (a la altura de la mano), cada frame.
2. Dirección = `facingToDirection` del clip actual (norte, sur, este, oeste). Al cambiar, gira con un suavizado de unos 150 ms. En reposo conserva la última dirección.
3. El cono se dibuja como `spot` en el shader del fondo (19.02) y cuenta para el tinte de los NPCs.
4. Parpadeo opcional (`flicker?: number` en `playerLight`): variación pequeña de intensidad con ruido determinista y un `ClockPort` inyectado, para que los tests no dependan del tiempo real.
5. Encendido por `when`, reevaluado al cambiar el estado (p. ej. `all(hasItem("flashlight"), flag("flashlight.on"))`).
6. Tests puros: dirección por clip, suavizado del giro y parpadeo con reloj falso.

## ✅ Success Criteria

- [ ] Gate técnico y smoke verdes.
- [ ] Capturas caminando en las cuatro direcciones: el cono apunta hacia donde mira David.

## On Complete

Informa a opus (`pointclick`). Sin commit.
