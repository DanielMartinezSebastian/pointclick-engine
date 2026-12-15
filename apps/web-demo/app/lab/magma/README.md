# Laboratorio de magma

Ruta: `/lab/magma`. Prototipo aislado de los paquetes y de la aventura.

- `lab-content/magma/model.ts`: máscara, cauce con anchos, muestreo por distancia,
  carriles deterministas y luces. Sin React, Three ni reloj global; solo importa
  el tipo `SceneLight` del core.
- `renderMagma.ts`: adaptador Three local. Mapa de flujo derivado del segmento
  más cercano; dos fases de desplazamiento para evitar saltos al repetir la
  textura. Limita la deformación a los colores cálidos del fondo provisional.
  Atlas canvas de 17 celdas, 180 instancias como máximo, primer plano recortado,
  borde aditivo y sprite teñido con `evaluateLight`.
- `MagmaLab.tsx`: controles y guías SVG; no modifica guardados ni escenas.

Las coordenadas se normalizan sobre la imagen completa: x hacia la derecha, y
hacia abajo. El ancho del río es el ancho completo. El adaptador de luz convierte
`(x,y)` a `(10x,10(1-y),0)`. David se mueve a y=0.6; las luces y el sprite usan la
misma conversión. El atlas, las texturas, las geometrías, los materiales, el
observador y el bucle se liberan al desmontar.

El arte Q-028/Q-029 sigue pendiente de aprobación: se usa `bg-heap.jpg` y la
máscara aproximada de la captura de la ficha. Las torres y las letras ya pintadas
siguen siendo parte de esa imagen. No se conectan automáticamente archivos de la
cola de arte sin aprobación.

Con `prefers-reduced-motion: reduce`, se usa tiempo cero en flujo, glifos y luces,
incluido si la preferencia cambia con la página abierta. Los controles manuales
siguen funcionando.

Validación: `npm run smoke:magma` con la demo en localhost:3000 (o pasando otra
URL). El smoke mide píxeles WebGL, compara el brillo de David, prueba móvil y
conserva capturas en `.playwright-mcp/magma/`.

Documentación consultada: guías locales Next 16.2.6 de páginas y componentes
cliente; [ShaderMaterial](https://threejs.org/docs/pages/ShaderMaterial.html),
[InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html),
[useEffect](https://react.dev/reference/react/useEffect),
[Vitest](https://vitest.dev/guide/).
