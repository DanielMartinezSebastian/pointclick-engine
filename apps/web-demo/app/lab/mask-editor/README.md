# Editor de máscaras

Ruta `/lab/mask-editor`. Edita borradores locales y exporta JSON y planos TypeScript; no escribe
archivos de contenido de la aventura ni guardados del juego.

## Dibujar

1. Selecciona un JPG del directorio de fondos de la aventura. La página enumera
   los archivos en el servidor; el cliente mide las dimensiones originales.
2. Crea un polígono o una polilínea y pulsa sobre el fondo para añadir puntos.
3. Termina con Intro, el botón o, en polígonos, pulsando el primer punto.
4. Arrastra un vértice para moverlo, pulsa una arista para insertar y usa Supr
   para borrar el seleccionado. También puedes elegir el vértice en el panel y
   editar sus coordenadas con el teclado o eliminarlo con el botón.
5. En una polilínea, usa el deslizador o la rueda para cambiar el ancho del
   vértice seleccionado. El ancho completo se muestra como banda alrededor del
   cauce; en el adaptador SVG se expresa como fracción de la altura original.

La rueda amplía la vista alrededor del cursor. Si hay un vértice de polilínea
seleccionado, Ctrl + rueda permite ampliar en lugar de modificar su ancho.
Espacio + arrastre desplaza la vista; «Desplazar vista» ofrece esa operación en
pantallas táctiles. «Ajustar vista» devuelve zoom y desplazamiento a su origen.
Estas transformaciones no modifican las coordenadas exportadas.

«Ajustar a píxeles» encaja puntos nuevos, movimientos y edición numérica en la
cuadrícula de la imagen original. «Vista previa del recorte» sustituye el
interior de los polígonos ordinarios terminados por un damero. El ejemplo del heap
contiene el contorno aproximado de la captura del owner y el cauce inicial.

## Intercambio y persistencia

Formato: `{ background, shapes: [{ id, kind, points, widths? }] }`. `background`
es el nombre del JPG, los puntos son pares `[x,y]` normalizados entre 0 y 1 con
origen arriba a la izquierda, y `widths` acompaña a cada punto de una polilínea.
El JSON exportado redondea a cuatro decimales y no añade campos de interfaz.

## Planos de escena

Marca un polígono terminado con «Exportar como plano». Su nombre será `id`.
Edita `depth` (> −1), la fila base opcional del fondo de diseño (1080 px) y una
imagen opcional; sin imagen se reutiliza el fondo actual. La fila se convierte
a `baseZ` mediante `floorZ` de `adventure-content/layout.ts` y se dibuja como
línea discontinua. Vaciar la fila omite `baseZ`. Desactivar la máscara permite
conservar planos completos importados.

La cámara del deslizador usa unidades de mundo. Cada imagen se mueve
`−depth × cámara`, convertido a píxeles con `UNIT`. Con profundidad positiva,
imagen y máscara forman una silueta móvil; con profundidad negativa la máscara
abre un hueco fijo en el fondo y la imagen se desplaza detrás. La edición de
vértices invierte ese desplazamiento y conserva las coordenadas originales.
Activa «Vista previa del recorte» para ver las imágenes de plano.

«TypeScript de planos» genera un bloque `planes: [...],` listo para una escena.
El importador acepta exactamente ese bloque o JSON (array o `{ planes }`), sin
ejecutar código. Sustituye los planos, conserva las formas ordinarias y valida
IDs, profundidades y máscaras. `when`, `focus` y `living` se conservan al
importar/exportar; esta vista SVG no simula condiciones, foco, capas vivas ni
oclusión de actores. El JSON anterior sigue siendo compatible: únicamente los
polígonos marcados añaden `plane: { depth, baseRow?, image?, maskless?, fields? }`.

Copiar y descargar son acciones explícitas. Se puede importar texto o archivo;
se comprueban nombres únicos, tipo de forma, coordenadas finitas, rangos y
correspondencia de anchos. Los documentos inválidos conservan las formas
actuales. La importación cambia al fondo indicado y sustituye sus formas.
Los documentos con pocos puntos se recuperan como formas aún en dibujo.

Los borradores usan `pointclick.mask-editor.v1.<jpg>` en localStorage, con el
documento y el estado terminado/en dibujo de cada forma. Lecturas y escrituras
están protegidas por try/catch. Si falla el almacenamiento se puede continuar
editando y descargar los datos. No hay escrituras iniciales antes de recuperar
el borrador; cada edición guarda su resultado desde el manejador del usuario.

## Módulos y validación

- `MaskEditor.tsx`: controles, borradores e intercambio de documentos.
- `MaskCanvas.tsx`: imagen y máscara SVG, captura de puntero, zoom y arrastre.
- `lab-content/mask-editor/geometry.ts`: conversiones, ajuste a píxeles,
  proyección e inserción de aristas (interpolando anchos), punto en polígono y
  validación/serialización. Sin React, Three ni APIs del navegador.
- `lab-content/mask-editor/examples/heap.json`: ejemplo importable.

No se implementa simplificación Douglas-Peucker (opcional en la ficha).

`npm run smoke:mask-editor` requiere la demo en localhost:3000, o una URL como
argumento. Prueba dibujo, cierre, vértices, rueda/ancho, borradores incompletos,
copiar/descargar/importar, vista móvil y almacenamiento bloqueado. Artefactos en
`.playwright-mcp/mask-editor/`.

Se consultaron las guías locales Next 16.2.6 de páginas y componentes cliente,
y documentación de [React](https://react.dev/reference/react/useEffect),
[eventos de puntero](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events),
[rueda](https://developer.mozilla.org/en-US/docs/Web/API/Element/wheel_event),
[portapapeles](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText),
[Node fs](https://nodejs.org/api/fs.html), [Vitest](https://vitest.dev/guide/) y
[Playwright](https://playwright.dev/docs/screenshots).
