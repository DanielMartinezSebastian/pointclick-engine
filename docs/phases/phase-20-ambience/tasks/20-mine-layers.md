# Task 20.20 — El túnel de la mina por capas, con columnas que esconden y hacen sombra

**Modelo**: sonnet, revisado por opus | **Blocks**: 10 | **Blocked by**: — (19, 21 y Q-041..Q-044 hechos; las oscuras, derivadas con `mine-dark.mjs`)

**Archivos permitidos**: `apps/web-demo/adventure-content/**`, `apps/web-demo/public/assets/adventure/background/`, `apps/web-demo/assets-src/generated/` (scripts de recorte y del mapa de profundidad), `e2e/smoke-adventure.mjs`.

## 🎯 Objetivo

El owner (2026-12-15): el túnel de la mina por capas, y que **las columnas de madera escondan un poco a David y proyecten sombra**. Los postes son **assets propios** (con versión iluminada y oscura) y la sombra que importa es la de **la linterna** de David (20.21): la mina pasa a estar en penumbra y la linterna revela los postes y proyecta su sombra.

## 📝 Instructions

1. **Columnas**: recorta `raw/mine-posts` y `raw/mine-posts-dark` (aprobadas) y trocéalas en piezas, una por poste (con sus riostras), cada una con su `image`, su `dark`, su `baseZ` en el pie del poste y `castShadow` (20.19) de la linterna y del farol. Detrás, `raw/mine-no-posts` (aprobada) como fondo de la escena, o como relleno solo donde hagan falta, si no casa entera con las cajas y las rocas actuales (comprueba los bordes y las capas de estado existentes).
2. **Esconderse**: ajusta la zona transitable para que David pueda ponerse detrás de los postes cercanos (entre el poste y la pared de roca) y quede tapado en parte, sin meterse en la roca. Comprueba los hotspots y la salida que queden cerca.
3. **Fondo del túnel**: el tramo lejano (vigas lejanas, raíles y brillo violeta) como plano trasero con mapa de profundidad generado (como el pasillo: lo cercano en negro, el fondo violeta en blanco) y grupo `"mine-far"` con niebla oscura violeta. Con el seguimiento de la mina, el fondo debe moverse menos que las vigas cercanas.
4. **Luz**: la mina en penumbra (ambiente bajo, `dark` del fondo de `raw/mine-no-posts-dark`), el farol como luz cálida local y la linterna como la luz principal. Las sombras de los postes sobre el suelo, la roca de detrás y David, coherentes con la linterna y el farol. Revisa que el farol siga colgado donde estaba (en la viga, si sigue en la pieza de los postes) y que su luz salga de él.
5. Capturas con la cámara en los dos extremos, y con David delante de un poste, detrás de él y dentro de su sombra.

## ✅ Success Criteria

- [ ] Validación de nivel 1 (contenido: `smoke-adventure`; con un check de David detrás de un poste, como el de la valla del pueblo). Resultado literal.
- [ ] Capturas pedidas.

## On Complete

Informe a opus (`pointclick`). Sin commit.
