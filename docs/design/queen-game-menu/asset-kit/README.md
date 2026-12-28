# Queen — recursos de acabado

Vista de materiales en la galería privada:
https://queen-menus-review-20261227.dualacorn64.chatgpt.site/renderer-presentation-layouts/review.html#queen

28-12-2026. Estos recursos acercan el tema al mockup aprobado. No se han conectado
a la demo. Se mantienen los iconos SVG de Claude y la fila única de acciones en móvil.

| Archivo | Uso |
|---|---|
| `frame-violet.png` | Marco exterior de piedra violácea, centro transparente, escalado por nueve zonas |
| `button-violet.png` | Botón normal y base de controles auxiliares; sin texto |
| `button-gold.png` | Selección y acción principal; toda la cara dorada, sin texto |
| `buttons-states.png` | Referencia de cuatro estados; no asignar el atlas entero a un botón |
| `manifest.json` | Tamaños reales, cortes iniciales de nueve zonas, colores y estados derivados |
| `prompts.json` | Prompts y procedencia de la generación con imagegen |

El marco mide 1254²; los botones independientes, 2172 × 724. Los PNG se conservan
sin recortar ni recomprimir. El centro del marco tiene alfa cero; los materiales
incluyen alfa parcial, por lo que conviene un fondo sólido oscuro debajo. Los cortes
propuestos se han calculado sobre las imágenes entregadas; confirmar visualmente en
los tamaños finales. No confundir las dimensiones solicitadas al generador con las reales.

Ejemplo orientativo para Claude, sin modificar todavía el CSS de la demo:

```css
/* Tras copiar solo los tres PNG de producción a la carpeta pública elegida. */
.queenFrame {
  border: 24px solid transparent;
  border-image: url(frame-violet.png) 160 / 24px stretch;
  background: #24242e padding-box;
}
.queenButton {
  border: solid transparent;
  border-width: 7px 14px;
  border-image: url(button-violet.png) 112 180 112 180 fill / 7px 14px stretch;
  background: none;
  color: #eceef7;
}
.queenButton:is(:hover, :focus-visible, [aria-pressed="true"], [data-primary="true"]) {
  border-image-source: url(button-gold.png);
  color: #fff4d8;
}
.queenButton:active:not(:disabled) { filter: brightness(.82); transform: translateY(1px); }
.queenButton:disabled { filter: saturate(.35); opacity: .5; }
```

Estas reglas son una muestra de consumo, no un parche listo para pegar sobre el
menú compartido. Al integrar, adaptar sus selectores y cortes: actualmente unos
consumidores usan `17`, otros `50` y el marco de juego `42`. Cambiar solo la URL
conservaría cortes incorrectos. Separar tema visual y comportamiento compartido,
conservar el foco accesible y no cambiar BASS accidentalmente.

El tono y la textura son los recursos que faltaban. Los pilotos luminosos, fondos
marrones, texto en mayúsculas y sombras del menú compartido son decisiones de CSS:
ningún PNG arreglará eso por sí solo. Ver la revisión del 28-12 en el handoff.
