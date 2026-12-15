# Cajas PLACEHOLDER y de colisión

Assets vectoriales propios, transparentes y reutilizables:

- `placeholder-glass-v1.svg`: caja con rótulo, caras al 12–18 % de opacidad y contorno visible.
- `collision-box-v1.svg`: variante cian sin rótulo, caras al 8–12 %.

Geometría SVG nativa: no son imágenes generadas. Exterior con alfa cero y caras translúcidas;
permiten ver el escenario y al personaje detrás. Las huellas de colisión, máscaras y posiciones
viven en `lab-content/foreground/placeholders.ts`. Una caja se compone de suelo limpio, plano
SVG ordenado por la posición de los pies (`baseZ`) y un `GameSceneWall` independiente.
Ocultar su imagen en el laboratorio no desactiva la colisión.

## Fondos limpios

Tres ediciones opacas con imagegen integrado, 2026-12-15. Una imagen objetivo/referencia por
llamada, inspeccionada antes; ningún fondo original sobrescrito. [Prompts exactos](prompts.md).

| Archivo | Objetivo | Fuente de trabajo |
|---|---|---|
| `town-clean-v1.png` | Caja gris y sombra de `bg-town.jpg` | `raw/town-placeholder-clean/v1.png` |
| `mine-clean-v1.png` | Caja gris de `mine-tunnel/v2.png` | `raw/mine-placeholder-clean/v1.png` |
| `mine-cyan-clean-v1.png` | Caja cian de `mine-tunnel/v2.png` | `raw/mine-collisionbox-clean/v1.png` |

Las tres salidas nativas son 1672×941; el fondo del pueblo original es 1920×1080. Se conservan
sin retocar ni redimensionar. Las placas usan el encuadre completo con UV normalizadas y se
limitan a las máscaras del objeto y su sombra; el resto conserva el original. `raw/` está ignorado
por Git; las copias servidas están aquí.

SHA-256:

- Pueblo: `23bc7ab9f496e4204e67d4fe2163d1e37079f9d54dca9d7e419a20df8c3f4463`.
- Mina gris: `c4f4891de7f17ea53c868c1680e3b90c2e94cd9117c90875c61acb29a491466f`.
- Mina cian: `063363b7c1c600eb4ed5a19ea4d91268929c600f23bffe3527055f22258900a0`.

Montaje: `/lab/foreground?scene=adv-town` y `/lab/foreground?scene=mine`.
Se puede rodear la huella y pasar detrás; las cajas no son sólidos opacos pintados en el fondo.
No modifican todavía `/adventure`.

## Escala de Mina

La zona de paseo llega hasta la fila 560 del diseño de 1080 px. Referencias de David:
90 px en la fila 580 y 540 px en la 1040, máximo 560 px. En los marcos pintados del fondo,
zona intermedia y centro, ocupa aproximadamente 55–60 % de la abertura (estimación artística).
Los botones «Viga del fondo» y «Viga intermedia» permiten revisar estas referencias.
