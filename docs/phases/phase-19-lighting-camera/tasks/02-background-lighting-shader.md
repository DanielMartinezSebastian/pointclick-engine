# Task 19.02 — Shader de luz del fondo y tinte de sprites

**Modelo**: sonnet | **Blocks**: 03, 06 | **Blocked by**: 01

**Archivos permitidos**: `packages/engine-renderer-r3f/src/**` y sus tests. Sin dependencias nuevas.

## 🎯 Objetivo

Pintar en R3F el modelo de capas de [ADR-0012](../../../decisions/0012-layered-lighting-and-camera-effects.md).

## 📝 Instructions

1. `SceneBackgroundPlane` pasa a un `ShaderMaterial` cuando la escena tiene `lighting`; sin `lighting`, el material de siempre (ningún cambio visual ni de rendimiento).
2. Uniformes: textura `lit` (el fondo), `dark` (o, si falta, `lit` multiplicada por `ambient`), `emissive` (o negra), hasta 8 luces (posición proyectada a pantalla, color, intensidad, radio en píxeles, dirección, ángulo y suavidad). Composición: `mix(dark, lit, clamp(luz + emisivo, 0, 1))`, con la misma fórmula que `evaluateLight` del core.
3. Las luces se proyectan de mundo a pantalla cada frame con la cámara fija. El radio se escala con la profundidad, como los sprites (`depthScale`).
4. Las capas `overlays` (ADR-0011) reciben la misma composición, para que no brillen en la oscuridad.
5. Sprites (jugador y NPCs): uniforme de tinte = `evaluateLight` en sus pies, sin coste por píxel.
6. Niveles de calidad (`low`: 2 luces; `medium`: 4; `high`: 8), prop del viewport con `medium` por defecto.
7. Tests de la parte pura: proyección de luces, empaquetado de uniformes y selección por nivel.

## ✅ Success Criteria

- [ ] Gate técnico y `npm run smoke` verdes: sin `lighting` nada cambia.
- [ ] Captura de una escena de prueba con `ambient` bajo y una luz puntual: se ve el fondo iluminado dentro del círculo y oscuro fuera, y el sprite se tiñe al salir de la luz.

## On Complete

Informa a opus (`pointclick`). Sin commit.
