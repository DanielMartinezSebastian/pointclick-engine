# Acabado de escritorio y controles v2

26-12-2026. **Valoración y preparación de assets para Claude; sin cambios de código del juego.**
El usuario considera bueno el menú implementado y pide conservarlo. La revisión se limita a
la coherencia de los controles periféricos y a presentar el juego en PC como una entrega acabada.

## Aclaración prioritaria: interfaz original y modo nativo de PC

Los cursores y los textos **dentro del juego** se conservan originales: fuente, contenido,
bocadillos, nombres bajo el puntero, verbos, diálogos e inventario. Los símbolos, placas de
nombre y cruces reinterpretados en los mockups no autorizan sustituirlos. Nuestra estética se
limita a los controles auxiliares y menús modernos, fuera de la experiencia original.

En PC el marco y nuestra barra son opcionales. Un botón «Ocultar interfaz» y una tecla de
alternancia (propuesta **H**, a comprobar contra atajos actuales) permiten una presentación
nativa sin ningún botón, marco, título, chip o pista permanente de nuestra UI. La misma tecla
la restaura; pausa/opciones siguen accesibles por petición expresa y, al cerrarlos, se conserva
el modo elegido. No dejar una pestaña flotante que contradiga la ocultación completa.

El cambio solo modifica la presentación: mantiene sesión y estado, amplía/recalcula el área
liberada con 4:3 fiel y conserva la alineación del puntero. Guardar la preferencia fuera de los
slots e ignorar la tecla al escribir o en modales. No equivale a fullscreen ni a resolución
física fija. En móvil se mantienen por ahora nuestros controles necesarios; no ocultarlos todos.

Esta especificación tiene prioridad sobre las ilustraciones. El modo nativo se validará con
capturas reales de Claude, no con una reconstrucción de imagegen del área original del juego.

En PC, por defecto, el cursor del sistema queda oculto en toda la superficie de la aventura:
canvas, marco, franjas, barra, campos y menús. Se dibuja un único cursor original también fuera
del canvas, con hotspot alineado y sin cambios al cruzar su borde. Esta capa sigue activa con
nuestra UI oculta y en fullscreen; no se sustituye con glifos nuevos. Su alcance es la página,
no el navegador o el sistema operativo. No ocultar el caret de texto ni el foco de teclado.

No desactivar globalmente las capas que dibujan cursor, bocadillos, verbos o inventario original
al ocultar nuestro chrome. Mantenerlas separadas y evitar duplicar el cursor al ampliarlo al
root de la aplicación. La capa del cursor no captura eventos ni se activa por toques del móvil.

## Resultado de la valoración

Se han leído los archivos actuales, incluidos los cambios sin commit de Claude, y visto los
WebP que usa su UI: `button-normal`, `touch-normal` e `inventory`. No hay una inspección en vivo
ni capturas nuevas de la aplicación: el acceso al navegador no estaba disponible. Las imágenes
adjuntas son mockups generados, no evidencia de funcionamiento ni dimensiones normativas.

Hallazgos concretos:

- `KitButton` ya usa el kit, pero representa controles aislados de 48 px, sin etiquetas visibles
  en PC; la diferencia no es solo de color. La composición, el peso de los iconos y su anclaje
  no transmiten la misma unidad que los paneles del menú.
- `.cornerButtons` sitúa las acciones en una cuadrícula de dos columnas sobre la franja negra.
  Su contenedor no forma parte del marco de la ventana del juego.
- `.fit` y la página desnuda usan negro; `.frame` solo posiciona y recorta, sin acabado exterior.
- `pixelWindowLayout(..., 0)` ya encaja el fotograma con escala uniforme. **No se ha encontrado
  un tope fijo que impida ampliarlo** en ese cálculo: no inventar ese diagnóstico ni cambiar el
  motor por defecto. Primero medir el contenedor y la composición final de Claude.
- En PC el conjunto actual es 1600×1200 físicos de referencia (4:3), con sala 1600×1152 más la
  franja original inferior. El DPR se maneja en el código existente; conservar esa relación.

## Propuesta

Un borde exterior fino y una barra de acciones unida a él, sobre un fondo de grafito muy discreto.
Los iconos nuevos son marfil más ligero, con menos relieve. Las placas compactas derivan del
botón del menú implementado, con el mismo bisel y esquinas. Ámbar solo para foco/selección.

En PC: acciones con icono y texto — Objetos, Sonido, Pausa y Pantalla completa. La lupa continúa
siendo específica de móvil. En móvil: mismos glifos y acabado, sin marco exterior de escritorio.
No se sustituyen los objetos, cursores, fuente de diálogos ni gráficos originales del juego.

## Composiciones de referencia

- [PC 16:9](09-desktop-framed.png): ventana 4:3, identidad discreta y barra integrada.
- [Ultrawide](10-ultrawide-framed.png): mismo tamaño guiado por altura, con márgenes laterales neutros.
- [Controles móviles v2](11-mobile-toolbar-v2.png): placas más finas y glifos más ligeros.

Los mockups pueden reinterpretar detalles del arte; **no copiar de ellos actores o fondos ni
medir su perspectiva como implementación**. Las reglas geométricas de abajo tienen prioridad.
La integración debe seguir usando exactamente los recursos originales y las coordenadas del juego.

## Assets preparados

[atlas.json](atlas.json) contiene las medidas reales y 15 regiones. [prompts.json](prompts.json)
registra la generación con imagegen integrado. Los PNG se conservan sin recortar o reescalar por código.

| Archivo | Uso |
|---|---|
| [desktop-bezel.png](assets/desktop-bezel.png) | Marco fino con centro transparente, adaptable por nueve cortes |
| [desktop-dock.png](assets/desktop-dock.png) | Placa sin texto ni botones incrustados, para la barra y un encabezado opcional |
| [desktop-backdrop.png](assets/desktop-backdrop.png) | Material opaco neutro para las franjas; no es una escena nueva |
| [toolbar-plates.png](assets/toolbar-plates.png) | Cuatro fondos: normal, seleccionado, pulsado y deshabilitado |
| [toolbar-glyphs.png](assets/toolbar-glyphs.png) | Objetos, lupa, pausa, sonido/silencio, fullscreen, cancelar y opciones |

Cuatro PNG tienen alfa real. El fondo es deliberadamente opaco. La abertura central del marco
se ha comprobado transparente. `sourceRect` son coordenadas del PNG, no tamaños CSS. El dock
contiene bastante margen transparente: usar la región medida para no dejar una barra diminuta.
Los nueve cortes son una propuesta a revisar a tamaño real; glifos siempre proporcionales.

No sobrescribir el kit v1 ni los WebP que Claude está usando. Esta es una revisión separada.
Solo se reemplazan los recursos que corresponda al integrar, conservando el menú ya aprobado.

## Reglas de composición para Claude

1. El **hueco interior** del marco es el viewport. El borde, título y controles quedan fuera.
   No pintar el marco encima de las esquinas de la sala ni de sus zonas clicables.
2. Mantener el fotograma completo 4:3 en escritorio, escalado uniformemente. No ensancharlo a
   16:9/21:9, no cortar salidas ni hacer zoom para rellenar las franjas.
3. Aprovechar la altura disponible después del chrome mínimo. Medir el viewport interior real;
   no fijar una anchura arbitraria ni aplicar DPR dos veces. Reutilizar `pixelWindowLayout`.
4. Fijar primero un borde fino y una barra compacta; si falta altura, reducir u ocultar el título
   decorativo antes de reducir el juego. En ventana pequeña, puede quedar solo borde y acciones.
5. En ultrawide, la anchura extra va al fondo neutro. No añadir paneles ficticios de estadísticas
   ni duplicar/desenfocar la escena para aparentar contenido nuevo.
6. Barra alineada al marco, centrada y sin controles perdidos en las franjas. Permitir icono solo
   cuando una etiqueta no quepa, conservando nombre accesible y tooltip. Nada se solapa con el juego.
7. Los textos usan las mismas variables/fuentes/colores del menú actual. No incrustar títulos,
   nombres de escena, etiquetas ni estados dentro de los PNG.
8. Normal/hover/foco/pulsado/deshabilitado y `aria-pressed` reflejan el estado real. Pausa no
   permanece ámbar por decoración. Todos los botones necesitan foco visible y área táctil suficiente.
9. En móvil se conserva el encuadre actual que cubre la pantalla, la cámara, la lupa, el inventario,
   la zona segura y el joystick. Solo cambia la piel de los controles; no aparece el marco de PC.
10. No volver a implementar menús, slots, pausa o audio. Vestir los puntos de entrada actuales.
    No alterar los gráficos del inventario clásico, el contenido de escenas ni su lógica.

### Referencia de ajuste, no código de implementación

Para un contenedor disponible `W × H`, margen `g`, borde `b`, título `t` y barra `d`:

`gameH = min(H - 2g - 2b - t - d, (W - 2g - 2b) × 3/4)`

`gameW = gameH × 4/3`

La decoración no modifica la relación interior. Ajustar los tokens al espacio real, conservando
un tamaño utilizable de los controles. Ejemplos redondeados para valorar el espacio:

| Pantalla CSS | g / b / t / d | Ventana de juego aproximada |
|---|---|---|
| 1366×768 | 12 / 8 / 24 / 48 | 875×656 |
| 1920×1080 | 16 / 12 / 28 / 56 | 1253×940 |
| 2560×1440 | 24 / 12 / 28 / 56 | 1712×1284 |
| 3440×1440 | 24 / 12 / 28 / 56 | 1712×1284 |

Son tamaños lógicos ilustrativos, no capturas medidas del navegador. La implementación puede
ajustar el chrome para encajar pixel art, zoom del navegador y escalas de DPR sin deformar el juego.

## Comprobaciones al integrar

- Ventana normal, maximizada y fullscreen; portátil con poca altura; 1080p, 1440p y ultrawide.
- Redimensionar, cambiar DPR/zoom y abrir/cerrar menú/inventario sin rebasar el contenedor.
- Puntero alineado con hotspots, salidas accesibles, barra original completa y cursores sin desfase.
- La captura geométrica del área interior mantiene 4:3; el mockup no sustituye esta comprobación.
- En móvil no se encoge el juego por el marco; lupa/inventario/sonido/pausa y joystick conservan gestos.
- No ejecutar builds ni integrar cambios encima del trabajo actual de Claude sin cerrar su iteración.

Esta entrega contiene arte, medidas e instrucciones. La tarea de integración queda para Claude.
La publicación de la demo y la comparación con el juego original no se reactivan por esta revisión.
