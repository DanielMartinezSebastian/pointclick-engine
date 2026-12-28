# C-014 — entrega y comparación de anchuras

Galería privada:
https://queen-menus-review-20261227.dualacorn64.chatgpt.site/renderer-presentation-layouts/c014/review.html

La tarea está desarrollada en [el informe](../../../agents/codex/reports/C-014.md).
Las variantes están registradas en `../layouts.json`, sin cambiar los diez IDs previos.

## Qué se entrega

- Seis `*-c014-fit136.webp`: aberturas de aproximadamente 1,36:1, verificadas con
  ambas capturas. Son la entrega precisa. Los laterales se conservan; los tramos
  centrales superior e inferior se ajustan mediante la vía de piezas de la ficha.
- Seis `*-c014-a136.webp`: mejor ensayo de imagegen por diseño, con su proporción
  real y estado de cumplimiento. Solo dos ensayos cumplen el encaje común; no confundir
  el sufijo del archivo con una medida exacta.
- Dos `*-c014-wide.webp`: ambientes ampliados para 21:9, con abertura original.
- `queen-temple-pixel-c014-modular.webp`: composición de referencia de ocho piezas y
  fondo independiente. El prototipo de la galería permite cambiar su abertura.
- `raw/`: PNG originales de los quince trabajos de imagegen, más las composiciones
  derivadas. `prompts.json` registra las referencias y los prompts literales.
- `delivery/` y `modular/`: recursos WebP, con tamaños y calidad en los manifiestos.

La geometría exacta se consigue con la **alternativa de piezas solicitada**, no se
atribuye esa precisión a imagegen. No se han pintado, estirado ni recortado las capturas
de los juegos. No se han modificado los archivos de las demos ni los del renderer.

## Reproducir

Desde la raíz del repositorio, con Sharp ya instalado:

```text
node docs/design/renderer-presentation-layouts/c014/build-assets.mjs
node docs/design/renderer-presentation-layouts/c014/verify.mjs
```

El preparador mide los PNG, elige el ensayo más cercano, entrega WebP sin cambiar su
resolución y actualiza `layouts.json` y `measurements.json`. Los seis ajustes precisos
se componen a partir de los diseños originales conservados. Solo se extraen y escalan
piezas para esa alternativa explícita; las ediciones pictóricas y los fondos nuevos
se hicieron con imagegen.

`verify.mjs` comprueba los presupuestos, dimensiones, encaje de ambos juegos, ventanas
y píxeles conservados. `validation.json` guarda también la comparación de cobertura.
No sustituye una inspección del lab real en navegador.

## Integrar después de la revisión de Claude

1. Usar `referenceSize` de cada variante: los ajustes precisos tienen anchuras distintas
   y los ambientes anchos miden 1915 × 821. El `SCENE` global actual no basta.
2. No sobrescribir los IDs guardados; añadir opciones nuevas y heredar el tema del
   `baseId`. La recomendación inicial son las seis `fit136`, no los seis ensayos IA.
3. Mantener el juego y su interfaz enteros con `contain`. Los ambientes 21:9 solo
   amplían la decoración; sus huecos conservan la proporción anterior.
4. Probar primero el ajuste plano, después los dos ambientes anchos y finalmente el
   marco modular, cuyos detalles y juntas necesitan revisión artística.
5. No cargar `raw/` en producción. Cada WebP de entrega está por debajo de 150.000
   bytes, con calidad registrada. El conjunto modular independiente suma 105.530 bytes.

## Decisiones de diseño pendientes

La composición precisa conserva 3.911.737 píxeles laterales sin cambios, pero comprime
los detalles centrales del borde superior/inferior. Valorar en especial rejillas y
ornamentos. La alternativa modular puede revelar juntas y diferentes densidades de
píxel al estirarse. Ambos límites se exponen en la galería, no se ocultan como si
fuera una edición pictórica perfecta.
