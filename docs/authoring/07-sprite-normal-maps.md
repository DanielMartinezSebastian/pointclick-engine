# Mapas de normales a partir de sprites

## Herramienta recomendada

Usaremos como primera opción de evaluación **Sprite Fusion Sprite Normals**, de
Hugo Duprez: [repositorio](https://github.com/Hugo-Dz/spritefusion-sprite-normals),
[documentación de uso](https://github.com/Hugo-Dz/spritefusion-sprite-normals#usage)
y [licencia MIT](https://github.com/Hugo-Dz/spritefusion-sprite-normals/blob/main/LICENSE).
Referencia incorporada el 2026-12-20 por petición del owner.

Genera mapas de normales desde sprites existentes, conservando tamaño y transparencia.
Admite PNG, hojas de sprites, GIF y APNG; ofrece CLI y WebAssembly para procesamiento
local. Encaja con `normalFrames`, ya disponible en nuestro renderer.

Su función dentro de nuestro flujo es preparar el relieve de imágenes y animaciones
ya creadas. Para crear nuevas poses, dibujar personajes o animarlos necesitaremos
herramientas de autoría adicionales.

**Estado:** compilada y utilizada con David (2026-12-20). Hay 35 mapas generados y
una variante optativa `DAVID_WITH_NORMALS`, visible en `/lab/volume`. Es una
herramienta de preparación de assets, independiente del arranque del juego.
La incorporación de su WASM al editor queda pendiente.

[Resultados, revisión fijada y adaptación de compilación en Windows](../../apps/web-demo/public/assets/sprites/david-normals/README.md).

## Prueba local reproducible en Windows

Ejecutar desde la raíz con Rust/Cargo 1.85 o posterior. El siguiente procedimiento
descarga y compila la herramienta cuando se decida probarla; no forma parte del build:

```powershell
git clone https://github.com/Hugo-Dz/spritefusion-sprite-normals.git output/tools/spritefusion-sprite-normals
git -C output/tools/spritefusion-sprite-normals rev-parse HEAD
cargo build --manifest-path output/tools/spritefusion-sprite-normals/Cargo.toml --release --locked
New-Item -ItemType Directory -Force output/sprite-normals | Out-Null
& ./output/tools/spritefusion-sprite-normals/target/release/spritefusion-sprite-normals.exe apps/web-demo/public/assets/sprites/david/david_idle.png -o output/sprite-normals/david_idle_n.png --normal-strength 1 --detail-strength 0
```

Registrar el commit obtenido, parámetros y archivo de entrada junto a los resultados
antes de adoptar una versión. `output/` ya está ignorado: fuentes de terceros,
compilados y pruebas permanecen fuera de los assets publicados.

El detalle a cero es nuestro punto de partida para evaluar volumen de silueta;
comparar después con detalle suave. Así podemos detectar cuánto relieve procede
de la forma y cuánto de las sombras o brillos que ya están pintados en David.
El valor de generación y `normalStrength` del renderer son ajustes diferentes;
mantener inicialmente este último en 1.

## Incorporación al contenido

David ya tiene un script reproducible desde la raíz:

```text
node apps/web-demo/assets-src/generated/david-normals.mjs
node apps/web-demo/assets-src/generated/david-normals.mjs --check
```

El primero requiere la CLI compilada; el segundo valida los 35 mapas sin ella.
Para otros personajes, seguir el mismo procedimiento de revisión:

1. Probar idle y un ciclo corto de paseo; comparar frente, izquierda, derecha y
   contraluz en `/lab/volume` antes de procesar toda la biblioteca.
2. Procesar los PNG originales por frame, manteniendo sus nombres y dimensiones.
   Preferimos esta ruta porque nuestro renderer consume una imagen por frame.
3. Para entradas animadas, la herramienta también exporta atlas y metadatos.
   Habrá que recortarlos a PNG individuales para el contrato actual del motor;
   conservar el orden, fps y bucle originales del clip.
4. Copiar solamente los mapas aprobados a una carpeta de assets servidos y
   declararlos en `normalFrames`, en el mismo orden que `frames`.
5. Revisar pivotes, registro, bordes y coherencia entre frames. La generación
   automática no garantiza un volumen anatómico correcto o ausencia de parpadeos.

Usar la convención OpenGL predeterminada (+Y arriba), sin invertir además el verde.
El renderer carga estos mapas como datos, sin sRGB, con nearest. Un clip reflejado
ya transforma sus normales: no generar ni invertir manualmente otro mapa para él.

La referencia técnica de la herramienta advierte que los brillos pintados pueden
convertirse en relieve. Ajustar los resultados por familia de asset; no asumir que
un mismo perfil servirá para ropa, metal, roca y pantallas.

### Objetos en la mano: la linterna

Las cuatro vistas de la linterna tienen sus normales, generadas con el mismo
generador fijado y un manifiesto de hashes y procedencia:

```text
node apps/web-demo/assets-src/generated/flashlight-normals.mjs
node apps/web-demo/assets-src/generated/flashlight-normals.mjs --check
```

Salen en `public/assets/adventure/flashlight/normals/` y se declaran por vista en
`HeldItemView.normal`, con `HeldItemConfig.normalStrength` para su fuerza. Un objeto
sin `normal` sigue usando el tinte plano anterior. Aunque a veces se les llame
«envmaps», son mapas de normales: no hay mapas de reflexión del entorno.

El flare de la linterna (`PlayerLight.flare`, solo en calidad media o alta) se
tapa con la silueta real de David (muestreo del alfa del frame) y con los planos que
proyectan sombra. Al taparse o apagarse desaparece en el acto, sin rastro del
suavizado. Limitación: lo tapan David y esos planos, no otros sprites ni los NPCs.

## Relación con el sistema de volumen

- [Índice y laboratorio de iluminación integrada](../../apps/web-demo/app/lab/README.md): linterna, rebote, halos, sombras y partículas con emisión real.
- [Laboratorio y contrato de personaje](../../apps/web-demo/app/lab/volume/README.md).
- [Primera entrega del renderer](../agents/codex/reports/sprite-volume.md).
- [Evaluación de assets e iluminación](../agents/codex/reports/assets-and-directional-lighting.md).

El generador produce los mapas; el motor calcula la luz en ejecución. La emisión
de neón y las luces que alumbran a los vecinos se preparan por separado.
Si se distribuye código o binarios de esta herramienta, conservar su aviso de
copyright y licencia MIT. Mantener también la procedencia de las imágenes fuente.
