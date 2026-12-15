# Task 20.16 — Ventanas con parallax

**Modelo**: sonnet, revisado por opus | **Blocks**: 10 | **Blocked by**: 17 (grupos y atmósfera) y Q-032..Q-035 de la cola de imágenes (aprobados por opus)

**Archivos permitidos**: `apps/web-demo/adventure-content/**`, `apps/web-demo/public/assets/adventure/background/`, `apps/web-demo/assets-src/generated/` (scripts de recorte y `hallway-depth.mjs`), el motor si hace falta (aditivo), `e2e/smoke-adventure.mjs`, `docs/authoring/06-ambience.md`.

## 🎯 Objetivo

El owner (2026-12-15): **las ventanas también deben tener parallax, cada una a su distancia, sin perder la sensación de profundidad**. En la habitación, la única escena con ventanas a la calle y cámara que sigue a David, hay dos:

| Ventana | Hoy | Después |
|---|---|---|
| La del escritorio (izquierda) | Pintada en `bg-room`, quieta con la pared | Hueco en la pared; detrás, cielo y horizonte con su parallax; delante, el marco con los parteluces, las cortinas y la planta |
| La del fondo del pasillo | Pintada en `bg-room-hallway`, se mueve con el fondo del pasillo (blanco del mapa de profundidad) | Cristal transparente en el pasillo; detrás, el mismo cielo y horizonte, con menos recorrido todavía |

## 📝 Instructions

1. **Recortes** (script reproducible en `assets-src/generated/`, con `postprocess.mjs chroma --rect` sobre el magenta de Q-032 y Q-033):
   - `bg-room-window-frame.png`: la caja de la ventana del escritorio con los cristales transparentes (marco, parteluces, cortinas y planta opacos). Alinéalo con `bg-room` (comprueba los bordes, como en las piezas anteriores).
   - `bg-room-hallway.png`: el pasillo con el cristal de su ventana transparente, sustituyendo al `.jpg`. El mapa de profundidad sigue valiendo.
   - `bg-window-sky.jpg` (Q-034) y `bg-window-skyline.png` (Q-035, sin el magenta y sin halo).
2. **Ventana del escritorio**: el cielo y el horizonte como planos de detrás (`depth` < 0) con la máscara del hueco de la ventana. Encima, el marco como plano a `depth` 0. El cielo, muy al fondo (casi quieto respecto a la cámara), y el horizonte, algo más cerca: dos velocidades distintas dentro de la ventana.
3. **Ventana del pasillo**: el mismo cielo y horizonte detrás del pasillo, con la máscara del hueco de la puerta y más lejos que el blanco del mapa del pasillo (`depth` −0.5). El pasillo, con su cristal transparente, los enmarca.
4. **Luz y atmósfera**: las capas de fuera van en el grupo `"exterior"` (ADR-0016, 20.17) con su atmósfera de atardecer; el exterior no recibe las luces de la habitación (es de fuera): que se vea con su propio brillo (emisiva o sin `dark`) y que no quede más claro ni más oscuro que la ventana pintada de hoy. Ajusta la luz `window` de la escena si cambia lo que se ve.
5. Comprueba con la cámara a la izquierda, en el centro y a la derecha que las capas no dejan ver bordes (margen de sobra en el `rect`) y que el marco y las cortinas no se despegan del muro.
6. Si alguna otra escena con seguimiento de cámara tiene ventanas o vistas al exterior, anótalo (no lo apliques). La puerta de la sala de máquinas que da al pueblo no tiene seguimiento: solo una nota.

## ✅ Success Criteria

- [ ] Validación de nivel 1: `smoke:planes` + `smoke:lighting` si tocas el motor; `smoke-adventure` siempre. Resultado literal.
- [ ] Capturas de las dos ventanas con la cámara a la izquierda, en el centro y a la derecha, antes y después.

## On Complete

Informe a opus (`pointclick`). Sin commit.
