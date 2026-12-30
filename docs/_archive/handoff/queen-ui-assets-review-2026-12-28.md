# Queen: acabado de UI tras la implementación de Claude

28-12-2026. Revisión del código hasta `b3068eed`. Complementa y actualiza las tareas
de diseño del 27-12; no repite los pendientes históricos que Claude ya ha resuelto.
No se ha podido completar la inspección de navegador: no es una comparación visual
del juego ni una validación de su funcionamiento.

## Restricción confirmada por el usuario

**Conservar la disposición móvil de acciones en una sola fila acordada con Claude.**
Priorizar espacio vertical para la sala. No copiar la distribución de varias filas
ni el alto de los paneles de la primera lámina. No mover controles según el documento
antiguo si contradice la disposición actual acordada. Esta revisión cambia materiales,
no las decisiones de interacción o composición móvil.

## Ya existe; no rehacer

El código incluye `Journal.tsx` con gráficos originales, cursor nativo, preferencias
de vista, ocultación de nuestra UI, pantalla completa, gestos y créditos del motor.
El diario tiene diez páginas de diez entradas; las seis primeras se comparten con el
menú de carga, que se amplía hasta la última escrita. La clave de guardado se conserva.
Estas observaciones provienen del código; no acreditan QA de navegador.

## Qué aleja el acabado del mockup

1. `queen.module.css` da colores propios a `--menu-*`, pero los SVG del marco siguen
   siendo grises casi neutros. Faltan la cara de piedra violácea y el bisel del mockup.
2. `gameMenu.module.css` conserva estilos propios de BASS fuera del contrato de tema:
   `.lamps`, pilotos laterales de `.button:focus`, fondos marrones de `.head`/`.foot`,
   `.detail`, `.section` e inputs. Por eso cambiar los PNG o unas variables no basta.
3. La selección actual tiene cara azul con borde dorado. El mockup usa cara ámbar
   completa, borde claro y texto marfil. `data-primary` selecciona foco inicialmente,
   pero el CSS actual no lo pinta directamente como acción principal: revisar ese estado.
4. Los botones compartidos fuerzan mayúsculas; el mockup usa etiquetas de caja mixta.
   Ajustar únicamente textos de nuestra UI. Los textos nativos de Queen y su fuente
   de mapa de bits permanecen intactos. Una tipografía distinta para menús modernos
   se puede evaluar después; no es necesario extraer ni regenerar el alfabeto del juego.

## Recursos preparados

`docs/design/queen-game-menu/asset-kit/`: marco, botón normal, botón dorado, lámina
de estados, manifiesto de tamaños/cortes y prompts. Generados con imagegen usando
el mockup aprobado como referencia. No incluyen cursores, verbos ni diario nuevos.

Para producción bastan los tres PNG independientes; el atlas de estados es referencia.
Un mismo marco sirve para paneles y marco exterior, ajustando ancho de borde. Las
cabeceras pueden reutilizar el material del botón y un color plano azul oscuro. No
hacen falta fondos nuevos de selva, ilustraciones ni otra biblioteca de iconos.

## Integración propuesta para Claude

- Añadir un tema o variante Queen al menú compartido. Parametrizar los estilos
  señalados, manteniendo el tema BASS existente. No cambiar globalmente las clases.
- Aplicar piedra violácea a los controles auxiliares ya creados y dorado a selección.
  Mantener todos los iconos actuales y la fila móvil acordada.
- Actualizar los cortes de `border-image` junto con las URLs: las imágenes nuevas
  no tienen las dimensiones ni el grosor de los SVG anteriores. Ver el manifiesto.
- Usar texto real traducible sobre los botones. Conservar foco visible y estados
  pulsado/desactivado. Los estados de material no sustituyen `disabled` ni ARIA.
- Mantener intactos el diario, cursor, panel, inventario, conversaciones y textos
  originales. La revisión de acabado no añade otra pantalla de guardado al diario.
- Comprobar portada, ajustes, cargar y confirmación; también la barra compacta móvil,
  orientación horizontal y escritorio. Verificar que BASS conserva su aspecto.

## Marcos ambientales nuevos

La petición posterior del usuario añade cuatro propuestas de monitor, reutilizables
en modo normal por BASS y Queen. Ver `../design/renderer-presentation-layouts/README.md`.
Son una opción de presentación distinta del tema de menús. No sustituir automáticamente
el marco sencillo aprobado ni imponerlos en móvil. Su integración en el renderer y
el CRT de Three.js quedan como trabajo posterior documentado, no implementado aquí.
