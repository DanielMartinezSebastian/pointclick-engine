# Task 20.15 — Mapa de profundidad en los planos (parallax por píxel)

**Modelo**: sonnet, revisado por opus | **Blocks**: 10 | **Blocked by**: —

**Archivos permitidos**: `packages/engine-core/src/**` (tipo `ScenePlane`, validación, `planes.ts`) y sus tests, `packages/engine-renderer-r3f/src/scene/ScenePlanes.tsx` y lo que use su shader (`lighting/` si hace falta para que la luz siga el desplazamiento), `apps/web-demo/adventure-content/**`, `apps/web-demo/public/assets/adventure/background/`, `apps/web-demo/assets-src/generated/` (el script que genere el mapa), `apps/web-demo/app/lab/planes/**` y `lab-content` de planos, `e2e/smoke-planes.mjs`, `e2e/smoke-adventure.mjs`, `docs/authoring/06-ambience.md`, ADR-0015 (añadir una nota). No toques los archivos nuevos de Codex de la C-012 (`lab/flashlight`, `lighting/lensFlare*`).

## 🎯 Objetivo

El owner (2026-12-15): el parallax del pasillo que se ve por la puerta abierta de la habitación **no cuadra con el suelo**. Causa: el plano `room-hallway` se desplaza entero (`depth: -0.5`), y su suelo en el umbral, que está a la misma distancia que la pared, debería quedarse quieto. El owner elige la opción del **mapa de profundidad**: cada píxel del plano se desplaza según su profundidad, así que el suelo queda pegado al umbral y el fondo del pasillo es lo que se mueve.

## 📝 Instructions

1. **Core**: `ScenePlane.depthMap?: string`, una imagen en grises del tamaño de `image`, donde negro = profundidad 0 (se mueve con el fondo) y blanco = el `depth` del plano. Sin `depthMap`, el comportamiento actual no cambia. Documenta en el tipo y valida (`depthMap` solo con `image`). Si hace falta una fórmula, que sea pura y con test en `planes.ts`.
2. **Renderer**: en el shader del plano, desplaza la coordenada de textura de cada fragmento con el desplazamiento del plano por el valor del mapa (parallax de un paso: leer la profundidad en la UV y desplazar). Aplica el mismo desplazamiento a `dark`, `emissive` y a la máscara si se mueve con el plano. En un plano de detrás, la máscara (el hueco) sigue fija. Con `depthMap`, la geometría no se traslada; se desplaza la textura dentro de su recorte, con margen suficiente para no ver los bordes.
3. **Arte**: genera `bg-room-hallway-depth.png` con un script reproducible en `assets-src/generated/` (sharp): el suelo del pasillo en degradado, de negro en el umbral a claro hacia el fondo; las paredes laterales en el mismo degradado según su distancia; y la pared del fondo con la puerta y la ventana del pasillo en blanco. Suaviza los bordes entre zonas para que no se rasguen. Revísalo sobre la imagen (captura superpuesta).
4. **Aventura**: `room-hallway` con su `depthMap`. Ajusta el `depth` para que el fondo del pasillo tenga un parallax visible pero suave. Comprueba en el borde izquierdo, en el centro y en el borde derecho del seguimiento de cámara que el suelo del pasillo queda cuadrado con el umbral y las jambas.
5. **Laboratorio**: un caso en `/lab/planes` con mapa de profundidad (encendido/apagado), y su comprobación en `smoke:planes`.
6. Mira si la mina u otra escena ganan con un mapa así (p. ej. el túnel). No lo apliques: anótalo en el informe para que opus y el owner decidan.

## ✅ Success Criteria

- [ ] Validación de nivel 1 (motor: luz, capas y planos → `smoke:lighting` + `smoke:planes`; contenido → `smoke-adventure`), con el resultado literal.
- [ ] Capturas de la puerta abierta con la cámara a la izquierda, en el centro y a la derecha, antes y después: el suelo del pasillo no se despega del umbral.
- [ ] Sin `depthMap`, los planos existentes no cambian (los tests y smokes de planos siguen igual).

## On Complete

Informe a opus (`pointclick`). Sin commit.
