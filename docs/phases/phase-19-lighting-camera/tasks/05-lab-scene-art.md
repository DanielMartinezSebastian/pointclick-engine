# Task 19.05 — Arte del laboratorio de luz

**Modelo**: opus (orquesta Codex `imagegen`) | **Blocks**: 06 | **Blocked by**: — (puede ir en paralelo con 01–04)

**Archivos permitidos**: `apps/web-demo/assets-src/generated/**`, `apps/web-demo/public/assets/lab/**` (nuevo).

## 🎯 Objetivo

Un fondo pensado para la luz, con sus tres capas: iluminado, oscuro pintado y máscara emisiva.

## 📝 Instructions

1. Prompt `prompts/bg-lab.md` en el estilo aprobado de la Fase 18: un sótano o archivo con rincones, una lámpara de techo apagada, una pantalla encendida y una vela, para que haya emisivos de distintos colores.
2. `bg-lab` (iluminado, como cualquier fondo) → aprobar.
3. `bg-lab-dark`, por **edición** de `bg-lab`: el mismo encuadre de noche, con las luces apagadas salvo las emisivas, pintado (no un simple oscurecido).
4. `bg-lab-emissive`, por edición: negro salvo las fuentes que brillan solas, con su halo.
5. Postproceso a 1920×1080; comprobar que las tres capas están alineadas píxel a píxel (diferencia visual solo en la luz).
6. Ítem `flashlight` a 64×64, con el bloque de sprite.

## ✅ Success Criteria

- [ ] Tres capas alineadas y el ítem en `public/assets/lab/`.
- [ ] La versión oscura sigue leyéndose (siluetas visibles), no es negro plano.

## On Complete

Marca en `tracking.md`.
