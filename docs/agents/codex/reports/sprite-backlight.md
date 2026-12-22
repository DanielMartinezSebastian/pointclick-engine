# Contraluz, ribete y fuente que asoma

Fecha: 2026-12-20. Implementado en renderer y visible en `/lab/volume`.

## Comportamiento

- Se guarda como ajuste inicial la captura del owner: x=0, altura=0,95,
  profundidad=1,55, ambiente=0,05, relieve=1,40.
- `Detrás` y `Asomar por un lado` permiten comparar fuente centrada y desplazada.
- Nuevo `CharacterClip.rimLight` opcional: retrodispersión estilizada, coloreada
  por cada luz trasera y limitada al contorno alfa. El ancho se adapta a la altura
  del lienzo; el alfa y el mapa cambian con el frame. Se conservan habla y espejo.
- Nuevo `SpriteLightHalo` reutilizable: glow y núcleo de una fuente de mundo.
  Cada fragmento traza su rayo hacia la cámara, cruza el plano del sprite y lee el
  alfa del frame actual en coordenadas locales. El inverso de la transformación
  conserva escala/reflejo y evita una máscara rectangular. La mezcla aditiva suma
  color conservando el alfa del framebuffer.
- La fuente visible se puede ocultar con su sprite, dejando pasar el halo por el
  pelo, bordes y espacios vacíos. Un spot debe orientar su cono hacia la cámara
  para mostrar su fuente. Por defecto solo se dibujan fuentes detrás del sprite.

El ribete está desactivado por omisión en los contratos existentes. Las normales
y sprites originales no se modifican. El laboratorio lo activa para la figura con
relieve y presenta el halo en las dos figuras para mantener la comparación.

## Límites

El halo recibe un único sprite oclusor; no recopila muros ni todos los actores del
runtime. El caller recibe/filtra las luces y decide qué fuentes tienen halo. No
hay nueva autosombra, difracción o integración física de un medio volumétrico.
El ribete utiliza transmisión de sombra corporal aproximada, como el resto del
sprite; su intensidad se suma al color para que también se vea sobre ropa oscura.

## Validación

- Build de `engine-renderer-r3f`: exit 0.
- Volumen, personajes, NPCs e iluminación: 55 tests, 4 archivos, exit 0.
- Typecheck completo y lint de la demo: exit 0 (se repiten al cerrar).
- `node e2e/smoke-volume.mjs`: exit 0 con controles reales y píxeles renderizados.
  Núcleo tapado: brillo 0; al asomar: 250,81 (RGB de captura 0–255).
  Halo por transparencia: 121,59 frente a 22,67 sin halo. Activar ribete añade
  brillo a 2170 píxeles en la región del sprite. También se comprueban animaciones,
  espejo, spot/area, apagado, delante/detrás, móvil y ausencia de errores.
- Inspección de `backlight-rim.png` y `backlight-peek.png` en
  `.playwright-mcp/volume/` (ignoradas por git).

Sin benchmark GPU en un móvil real. Sin commit ni push. Se preserva el resto de
cambios preexistentes del árbol de trabajo.
