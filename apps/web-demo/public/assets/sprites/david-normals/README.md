# Normales de David — Sprite Fusion

Generadas el 2026-12-20 con [Sprite Fusion Sprite Normals](https://github.com/Hugo-Dz/spritefusion-sprite-normals)
0.1.0, de Hugo Duprez, código con licencia MIT. Revisión:
`d14b06726cabab09c68a403ce2e684a52efbfe4c`.

35 PNG: idle (1), paseo norte (9), sur (8), lateral (9) y habla (8).
Las dos direcciones laterales comparten mapas; el renderer aplica el reflejo.
Son resultados automáticos de las imágenes originales, con volumen de silueta y
detalle suave. No se han modificado los sprites de color.

`manifest.json` registra dimensiones, SHA-256 de cada entrada/salida, parámetros
por frame, revisión y hash del ejecutable. Transparencia idéntica a la fuente;
RGB codifica normales unitarias con +Y arriba y +Z hacia fuera de la imagen.

## Perfil

- Fuerza normal: 1; fuerza de forma: 1,15.
- En lienzos de 255 px de alto: radio 14 px, suavidad 1,2 px,
  detalle 0,6 y escala de detalle 1,2 px.
- Para el paseo de 764 px de alto se escalan las distancias y la amplitud del detalle
  por 764/255. Se conserva cada lienzo nativo: no se reescala el arte.
- El detalle es deliberadamente suave para reducir el relieve de sombras pintadas.
  No se garantiza una reconstrucción anatómica ni coherencia temporal perfecta.

## Reproducir

Desde la raíz, con la CLI compilada en `output/tools/spritefusion-sprite-normals/target/release/`:

```text
node apps/web-demo/assets-src/generated/david-normals.mjs
node apps/web-demo/assets-src/generated/david-normals.mjs --check
```

`SPRITE_NORMALS_BIN` permite indicar otro ejecutable de la misma versión. La comprobación
no requiere la herramienta: verifica manifiesto, fuentes, dimensiones, alfa y normales.
El script usa `--force` solamente para estos mapas derivados, nunca para los colores.

## Compilación local de esta entrega

Windows GNU con Rust 1.97.0 y el `rust-lld.exe` incluido en su toolchain. Se desactivaron
únicamente las características de color de terminal de `clap` en el checkout de `output/`
para evitar la dependencia de un `dlltool` antiguo. Se conservaron derive, std, help,
usage, error-context y suggestions. No se cambió ningún archivo `src/` del generador.
Cargo.lock se ajustó a esa selección de características. Ni las herramientas ni su
caché están en el código distribuido del motor.

Para esta máquina, los flags de enlace fueron:

```powershell
$env:RUSTFLAGS = '-C linker=C:/Users/PC/.rustup/toolchains/1.97.0-x86_64-pc-windows-gnu/lib/rustlib/x86_64-pc-windows-gnu/bin/rust-lld.exe -C linker-flavor=ld.lld -C link-self-contained=yes'
```

Estos flags son una adaptación del entorno de compilación, no parámetros de arte.
En una instalación Rust completa se puede usar el build estándar documentado upstream.

## Consumo y validación

`DAVID_WITH_NORMALS` en `demo-content/characters/david-volume.ts` conserva clips,
orden, fps, bucle y espejo de `DAVID`. Es optativo; `DAVID` sigue disponible sin mapas.
`/lab/volume` utiliza la variante generada y ofrece todas las animaciones,
pausa y comparación con el proxy inicial.

Comprobados: 35 lienzos y alfas exactos, normales unitarias dentro de la precisión
de 8 bits, hashes de fuentes intactos y pruebas de registro de todos los clips.
Las capturas de escritorio/móvil quedan en `.playwright-mcp/volume/`.
