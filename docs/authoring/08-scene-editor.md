# El editor de escenas (`/editor`)

Colocar y ajustar todo lo que admiten el motor y el renderer, viendo el resultado final, y guardarlo en el repo
(fase 21, [ADR-0018](../decisions/0018-scene-editor.md)). Solo guarda con `next dev`; en producción abre en
solo lectura. F1 muestra todos los atajos.

## Qué se guarda dónde

- `adventure-content/layout/<escena>.json`: lo que se coloca (fondo, suelo, muros, planos, luces, partículas,
  hotspots, salidas, NPCs, ítems, capas, cámara, escala, atmósfera, iluminación). Lo escribe el editor.
- `adventure-content/layout/game.json`: la linterna y la superficie de David (toda la aventura).
- `adventure-content/scenes.ts`: la lógica (condiciones, verbos, diálogos). El inspector la enseña en solo
  lectura; un elemento con lógica no se borra desde el editor.

## Paneles

- **Jerarquía**: por tipo, con búsqueda. Ojo (ocultar en las vistas, sin tocar el JSON) y candado (no se
  selecciona ni se arrastra en las vistas), por elemento y por grupo. **+** añade desde 13 plantillas;
  duplicar, borrar; clic derecho, menú; arrastrar una fila la reordena (el orden de planos y capas es el de
  pintado). Arriba, «Linterna» y «Superficie de David».
- **Vistas**: Juego (la escena pintada por el motor), 3D (perspectiva, planta o alzado) o las dos.
- **Inspector**: un control por propiedad; «Añadir propiedad» con las opcionales del tipo; las imágenes se
  eligen de `public/assets` con miniatura.
- **Consola**: la validación de todo el contenido con la escena como está; un clic en un aviso selecciona su
  elemento.

## Herramientas en la vista de juego

| Gesto | Qué hace |
|---|---|
| Q · W o G | Seleccionar · Mover |
| Clic · Mayús o Ctrl+clic · arrastrar en vacío | Seleccionar · añadir · recuadro |
| Arrastrar algo seleccionado | Mover la selección (un paso de deshacer). Mayús: un eje. Ctrl: imán de 10 px |
| Flechas · Mayús+flechas | Mover 1 px · 10 px |
| Tiradores amarillos | Tamaño de cajas, esquinas de rectángulos, radio y dirección de luces, acercamiento, filas de la escala |
| Vértices (zona transitable, máscaras, siluetas, paredes de sombra, rutas vivas) | Arrastrar · doble clic añade · clic derecho quita |
| Rueda · espacio o botón central · F · Inicio | Zoom · desplazar · encuadrar la selección · la escena entera |
| Ctrl+D · Supr · Ctrl+A · Esc | Duplicar · borrar · seleccionar todo · quitar la selección |
| M · menú Marcadores | Ocultar todos los marcadores · elegir qué tipos se ven |

Cada tipo se mueve a su manera: personajes e ítems por el suelo; salidas y muros por su base; luces, partículas y
hotspots a su profundidad. Los rombos verdes son las llegadas desde otras escenas (solo se ven).

## Estado de la historia y Jugar

- **Historia**: las flags de la escena para ver cada estado (la puerta reparada, la noche…); se guardan con nombre.
- **Linterna**: la enciende en la vista.
- **▶ Jugar** (Ctrl+P): la aventura con esta escena tal como está, con textos, verbos, diálogos e ítems, sin
  guardar partida. La edición se bloquea hasta **Parar**.

## Guardar

Ctrl+S guarda la escena y, si cambió, `game.json`. El indicador: ● cambios, ✓ guardado, ⚠ error (la consola
dice cuál). Si el archivo cambió fuera del editor, no se pisa: hay que recargar la escena.
