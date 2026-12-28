# C-014 — Marcos de monitor para distintas anchuras de pantalla

## Contexto

Petición del owner, 28-12-2026: «debemos tener assets de marcos para diferentes formatos de anchuras de pantallas; en estos juegos muchos la pantalla no ocupa tanto ancho; que investigue para tener variaciones».

Los diez monitores ya están integrados (`apps/web-demo/app/components/monitor/monitors.ts`) y se eligen en las opciones de BASS y de Queen y en `/lab/monitors`. Los seis temáticos tienen la pantalla más ancha que los juegos, y quedan bandas negras a los lados.

Hay dos anchuras distintas, y conviene no mezclarlas:

1. **La abertura** (el hueco negro del marco) frente a la proporción del juego.
2. **El dibujo entero** frente a la proporción de la ventana de quien juega.

## Medidas de partida

El píxel de estos juegos es 1:1,2. Con su interfaz completa, **Queen mide 1,32:1** (320×202) y **BASS, 1,39:1** (320×192). Las escenas de Queen a pantalla completa, 1,33:1.

| Marco | Abertura | Proporción | La llena Queen | La llena BASS | Hueco a cada lado en una ventana 21:9 / 32:9 |
|---|---|---|---|---|---|
| `day-pixel` | 755×551 | 1,37 | 96 % | 99 % | 0 / 14 % |
| `night-pixel` | 792×576 | 1,38 | 96 % | 99 % | 0 / 16 % |
| `day-real` | 744×564 | 1,32 | 100 % | 95 % | 0 / 15 % |
| `night-real` | 762×559 | 1,36 | 97 % | 98 % | 0 / 15 % |
| `bass-foundry-real` | 904×581 | 1,56 | 85 % | 89 % | 0 / 16 % |
| `bass-workshop-pixel` | 1017×622 | 1,64 | 81 % | 85 % | 2 / 18 % |
| `bass-skyline-pixel` | 1028×625 | 1,64 | 80 % | 84 % | 2 / 18 % |
| `queen-expedition-real` | 883×551 | 1,60 | 82 % | 87 % | 0 / 14 % |
| `queen-temple-pixel` | 920×650 | 1,42 | 93 % | 98 % | 4 / 19 % |
| `queen-cockpit-real` | 1075×685 | 1,57 | 84 % | 89 % | 6 / 20 % |

En ventanas 4:3, 16:10 y 16:9 el dibujo de 1672×941 cubre siempre. Cómo se coloca: la pantalla va en el centro, y el dibujo se amplía hasta dejar 60 px de carcasa a los lados y 55 arriba y abajo (en píxeles del dibujo); véase `monitorStyle`.

## Archivos permitidos

- `docs/design/renderer-presentation-layouts/**` (arte, `layouts.json`, prompts, galería de revisión).
- `docs/agents/codex/**`.
- Solo lectura: `apps/web-demo/app/components/monitor/**`, `apps/web-demo/app/lab/monitors/**`. La integración la hace Claude.

## Pasos

1. **Investigar** y dejarlo por escrito en el informe, con fuentes: proporciones reales de las pantallas de la época (tubos 4:3 y 5:4, portátiles, televisores) y las de las ventanas de hoy (4:3, 16:10, 16:9, 21:9, 32:9, y con la barra del navegador). Recomendar qué formatos merecen dibujo propio y cuáles se resuelven recortando o ampliando el mismo.
2. **Abertura a medida** de los seis temáticos: una variante de cada uno con la pantalla a **1,36:1** (sirve a los dos juegos con bandas de un 3 % como mucho). Que sea la misma pieza con otra anchura, no otro monitor. Valorar 1,32 para los de Queen y 1,39 para los de BASS si se ven claramente mejor.
3. **Ventanas anchas**: para dos marcos (uno realista y uno de píxel), una versión más ancha del ambiente que cubra 21:9 sin huecos, con la misma abertura y en el mismo sitio respecto al centro. Con el resultado, decir si compensa hacerlo en los diez y si 32:9 necesita algo más que un fondo liso o desenfocado.
4. **Otra vía a comparar**, sin dibujar uno por formato: marco en piezas (esquinas, lados y fondo por separado) que se estire a cualquier proporción. Probarla con un marco de píxel e indicar en qué queda peor.
5. Actualizar `layouts.json`: cada variante con su `id`, su `baseId` (el marco del que sale), `aperture` (proporción), `referenceSize` propio si cambia el tamaño del dibujo, y `screenRect` **medido sobre el PNG generado**, no el pedido en el prompt.
6. Galería de revisión con las capturas de los dos juegos dentro de cada variante, al lado del marco actual.

## Criterios

- La pantalla es un rectángulo recto, negro liso, sin reflejos, textos ni logotipos dentro. Nada de marcas reales ni arte de los juegos.
- La carcasa deja al menos 60 px a los lados y 55 arriba y abajo de la abertura, y la abertura está centrada a lo ancho con un margen de 20 px.
- Cada variante, a tamaño de entrega en WebP, por debajo de 150 KB. Indicar con qué calidad.
- No cambiar los `id` que ya existen: están guardados en los navegadores de quien juega.
- Informe en `reports/C-014.md`: tabla de formatos, recomendación clara de qué integrar y en qué orden, y lo que no convenza.
