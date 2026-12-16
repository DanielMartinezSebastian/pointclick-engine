# Task 20.23 — La mina montada por piezas

**Modelo**: sonnet, revisado por opus | **Blocks**: 10 | **Blocked by**: — (22 hecha; aprobadas `raw/mine-base/v2.png` y `raw/mine-props/v1.png`)

**Archivos permitidos**: `apps/web-demo/adventure-content/mine.ts` (y el bloque de la mina en `scenes.ts`), `apps/web-demo/public/assets/adventure/background/`, `apps/web-demo/assets-src/generated/` (`mine-layers.mjs`, `mine-dark.mjs`), `e2e/smoke-flashlight-adventure.mjs`.

## 🎯 Objetivo

El owner (2026-12-16), sobre la 20.20: **las vigas no deben moverse** con la cámara, **deben proyectar sombra**, y **las piezas recortan cosas del fondo** (los postes de Q-041 no casan al píxel con los pintados en el fondo). Se rehace la mina sobre un **fondo vacío** con **cada elemento como asset propio**, en orden de profundidad: nada tiene que casar con algo pintado debajo.

## 📝 Instructions

1. **Fondo**: `raw/mine-base` (aprobada): el túnel sin postes cercanos, sin cajas, sin farol ni nota. Su versión oscura y su emisiva (farol fuera; violeta, damero y malla dentro), con `mine-dark.mjs`.
2. **Piezas**, todas con su versión oscura y **profundidad 0** (no se desplazan con la cámara; el owner): los postes de `raw/mine-posts/v1.png` (un marco por pieza, o cada poste aparte si hace falta para esconderse; la viga, con el `baseZ` de su marco), y de `raw/mine-props`: las cajas TODO con el pico, la caja PLACEHOLDER, la caja de cristal cian, la nota TODO (sobre el poste izquierdo) y el farol con su cadena (colgado de la viga del segundo marco, con la luz `mine-lantern` en su bombilla). Cada objeto con su `baseZ` en su pie; los postes y las cajas, `castShadow` de la linterna y del farol.
3. **Ya no hacen falta** las placas limpias (`*-clean`) ni las piezas de cristal SVG: retíralas de la mina si el fondo vacío las sustituye. Las rocas de las esquinas de abajo siguen como primer plano.
4. **Sombras sobre las paredes** (20.22): `shadowWalls` con las dos paredes de roca del túnel (máscara y línea de pie trazadas sobre `mine-base`).
5. **Zona transitable y esconderse**: revisa la zona y los muros con las piezas nuevas; David debe poder ponerse detrás de al menos un poste y quedar tapado. Rehaz la comprobación «detrás del poste» de `smoke-flashlight-adventure`: el destino detrás del poste no puede caer sobre la imagen del poste (el clic sobre una pieza lleva a su pie).
6. El tramo lejano (`mine-far`, con su mapa de profundidad y niebla) se queda como está.
7. Capturas: los dos extremos de la cámara (las vigas quietas respecto al fondo), David delante y detrás de un poste, y la sombra de un poste sobre la pared lateral con la linterna. También en vertical (390×844).

## ✅ Success Criteria

- [ ] Validación de nivel 1 (`smoke-flashlight-adventure`, `smoke:planes`, `smoke-adventure-mobile`). Resultado literal.
- [ ] Capturas pedidas.

## On Complete

Informe a opus (`pointclick`). Sin commit.
