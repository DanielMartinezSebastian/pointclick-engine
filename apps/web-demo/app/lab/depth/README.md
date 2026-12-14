# Laboratorio de profundidad

Arranca `npm run dev` y abre `/lab/depth`:

- Local: <http://localhost:3000/lab/depth>.
- Teléfono en Tailscale: <http://100.105.191.78:3000/lab/depth>.

La escena contiene siete planos independientes. El exterior se ve a través de un hueco de la
pared; la cama, David, el perchero y el escritorio están separados. No es el arte final de la
aventura: son SVG originales para evaluar composición, construidos por
`node apps/web-demo/lab-content/depth/build-assets.mjs`.

## Recorrido recomendado

1. Alterna **Vista plana** y **Profundidad suave**; mueve el ratón o arrastra con el dedo.
2. Prueba **Enfocar primer plano** y luego selecciona **David** en la fila de planos.
3. Mueve a David hacia los extremos con su control horizontal. Desactiva **Los objetos tapan
   a David** para comparar la oclusión.
4. Compara **Zoom óptico** con **Avance / retroceso (dolly)**: el primero conserva las
   proporciones relativas y el segundo cambia más el tamaño de los objetos cercanos.
5. Activa **Travelling** o **Separar las capas**; esta última usa una cámara oblicua de inspección.
6. Selecciona un plano para modificar distancia, opacidad, visibilidad y desenfoque añadido.
7. Cambia a ortográfica para ver el parallax compuesto, sin convertir la aventura a perspectiva.

Los giros están en grados; los radios de desenfoque son píxeles de referencia a 1080p. El foco
se calcula por plano y se aproxima suavemente a la distancia seleccionada. No es profundidad
de campo física. Los recorridos automáticos se desactivan con movimiento reducido; el control
manual continúa disponible. No se utiliza giroscopio ni se pide acceso a sensores del teléfono.

El componente experimental `LayeredScene` pertenece al renderer. No monta un runtime de juego ni
modifica stores o localStorage. La ruta de iluminación y `/adventure` mantienen sus contratos.

## Comprobaciones

```powershell
npm run smoke:depth
npm exec -w packages/engine-renderer-r3f -- vitest run src/__tests__/layerDepth.test.ts
```

Con el servidor arrancado, el smoke comprueba proyecciones, parallax relativo, foco, oclusión
en píxeles, dolly frente a zoom, ortográfica, inspección de capas, calidad, móvil y movimiento
reducido. También comprueba que un asset ausente muestre un error y no una carga indefinida.
Las capturas se guardan en `.playwright-mcp/depth/` (ignoradas por git).

El contador de fps es orientativo: las capturas headless con software gráfico no son una medida
del rendimiento del teléfono. En parámetros extremos pueden verse los márgenes de los planos.
Evaluación y siguientes pasos de integración en [ADR-0014](../../../../../docs/decisions/0014-layer-depth-laboratory.md).
