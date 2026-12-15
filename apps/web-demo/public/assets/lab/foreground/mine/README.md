# Mina: capas de primer plano

- `original-v2.png`: copia sin modificar de `assets-src/generated/raw/mine-tunnel/v2.png` (1672×941).
- `clean-v1.png`: suelo reconstruido con imagegen integrado a partir de esa v2, también 1672×941.
- Configuración y máscaras: `lab-content/foreground/mine.ts`, función `foregroundPlanes`.
- Vista de prueba: `/lab/foreground`. Los datos de los planos se pueden copiar desde «Datos de planos».

No se han redibujado las rocas. Los dos planos delanteros recortan los píxeles del original
con máscaras UV normalizadas; conservan el encuadre completo para que coincidan al componerlos.
Dos planos traseros inmóviles cubren las rocas pintadas debajo con el suelo limpio. Solo
esa zona y su margen de antialias toman píxeles generados: el resto conserva el original.
Las máscaras del suelo tienen 8 px de cobertura y las de roca 2 px, sobre el contorno trazado.

Las rocas no tienen `baseZ`: siempre se pintan sobre los actores. `depth` controla el parallax
y se mantiene positivo (mínimo 0.00001) incluso con cámara fija o deslizador a cero, porque
el renderer reserva ese signo para los planos delanteros. El mínimo no produce desplazamiento perceptible.
Desactivar la oclusión en el lab añade `baseZ: 0` solo como comparación de diagnóstico.
Por defecto la cámara y el parallax están desactivados; la oclusión permanece activa.
No hay colisiones de roca: son planos visuales. Los contornos son específicos
de esta mina y se deben trazar de nuevo para otra escena.

## Procedencia del fondo limpio

Edición única, 2026-12-15. Referencia única: la v2 original, sin las anotaciones verdes de la captura.
Salida opaca del generador, sin recortar ni redimensionar. Copia de trabajo conservada en
`assets-src/generated/raw/mine-tunnel-clean/v1.png` (directorio raw ignorado por Git).

Prompt usado (instrucciones de edición):

> Crear una placa de fondo limpio registrada sobre mine-tunnel/v2.png. Quitar únicamente
> los grupos de roca del extremo inferior izquierdo (aproximadamente x0–425, y775–941)
> y derecho (x1235–1672, y735–941), reconstruyendo el suelo rojizo cálido que ocultaban.
> Conservar encuadre, dimensiones, iluminación y estilo pixel art. Mantener raíles, vigas,
> farol, cajas TODO, PLACEHOLDER, pico, paredes, caja cian, damero y wireframe.
> No añadir personajes, marcas verdes, contornos ni objetos nuevos.

Este resumen documenta la intención del prompt, sin afirmar identidad de píxeles fuera de las
rocas en la imagen generada. El montaje limita su uso a las máscaras del suelo.

SHA-256:

- Original: `c853efe6429b2ddd2a5d79075a918617f91d572c85a43069299424521d1f1fb2`
- Limpio: `bae7b46e7c59deaf1d0f52f3496b6d1d3a5effe6138f9b622f35e1975a53b5ea`
