# Comienzo de Beneath a Steel Sky

Demo local modificada del freeware de Revolution Software: introducción del CD y pantallas
0–2 hasta devolver a Joey a un armazón. Ruta: `/demos/bass-opening`, también en `/demos`.
No reproduce el juego entero. La comparación visual con el original está aplazada por el usuario.

- `intro.json`: `CutsceneSequence` normalizada, con voces inglesas y subtítulos traducidos.
- `rooms.json`: fondos, máscaras, walkmesh y cajas/getTo de los objetos.
- `texts.json`: textos españoles usados en las salas.
- `actors.json`: las dos versiones de Foster, vigilante pequeño/grande, Jobsworth y 31 conjuntos de sprites/efectos
  que se dibujan por separado del fondo, con sus fotogramas, coordenadas y orden de pintado.
- `visuals.ts`: personajes y sprites del motor a partir de esos datos. La planta inferior
  usa la hoja pequeña de 16×28; arriba, cornisa y nave usan la grande de 32×56.
- `guards.ts`: subida inicial, conversación del vigilante con Jobsworth, vigilancia,
  persecución por la cornisa y derrota si se baja antes de escapar. Los ids comunes van en `ids.ts`.
- `index.ts`: lógica de inventario, puerta, escalera, visitas y final.
- `BassOpening.tsx` en `app/demos/bass-opening/`: título, intro, partida y reinicio.
- `BassGame` en `app/demos/bass-ref/`: interfaz y personajes compartidos.

Las coordenadas de las salas son nativas (320×192). El fondo exportado mide 1600×1152
(escala 5×6): `sceneAuthoring` recibe el encuadre ampliado, y las coordenadas se amplían
una sola vez. No confundir `rooms.*.frame` nativo con el tamaño final del fondo.

## Regeneración local

Las herramientas y los datos originales están conservados fuera de git:

```
C:/COMPARTIDO/bass-ref-local/tools/
C:/COMPARTIDO/bass-ref-local/bass-dl/bass-cd-1.2/
C:/COMPARTIDO/bass-ref-local/sky-src/hufftext.cpp
```

Herramientas nuevas: `intro.mjs`, `room.mjs`, `icons.mjs`, `opening-texts.mjs`;
`opening-actors.mjs` recupera los elementos gráficos y acciones de las salas iniciales.
la configuración de salas es `rooms-opening.json`. No borrar estos archivos locales.
La configuración incluye el corredor de la escalera inferior `[40,160,80,192]`:
el punto getTo `(64,184)` debe pertenecer al suelo al regenerarlo.

Desde la raíz del repo, para regenerar salas y sus imágenes:

```powershell
node C:/COMPARTIDO/bass-ref-local/tools/room.mjs C:/COMPARTIDO/bass-ref-local/bass-dl/bass-cd-1.2 C:/COMPARTIDO/bass-ref-local/sky-src/hufftext.cpp C:/COMPARTIDO/bass-ref-local/tools/rooms-opening.json apps/web-demo/public/assets/demos/bass-opening/rooms /assets/demos/bass-opening/rooms apps/web-demo/demo-content/bass-opening/rooms.json C:/COMPARTIDO/pointclick-engine/node_modules/sharp
node C:/COMPARTIDO/bass-ref-local/tools/opening-actors.mjs C:/COMPARTIDO/bass-ref-local/bass-dl/bass-cd-1.2 apps/web-demo/public/assets/demos/bass-opening apps/web-demo/demo-content/bass-opening/actors.json C:/COMPARTIDO/pointclick-engine/node_modules/sharp
```

El arte está versionado por decisión del propietario, igual que en `bass-ref`; la licencia
original acompaña los assets. Las herramientas de extracción y los datos originales permanecen locales.

## Comprobaciones

```powershell
npm.cmd run build:packages
npx.cmd vitest run --root apps/web-demo demo-content/bass-opening/bass-opening.test.ts
node e2e/smoke-bass-opening.mjs
```

El smoke requiere `npm.cmd run dev`. Comprueba todos los pasos de la introducción con audio
real acelerado, la barra y la puerta, el regreso desde la cornisa, la escalera, el uso de la
placa en Joey, el final y el reinicio. Es headless y no toma capturas ni compara imágenes.
Los tests de contenido comprueban también usos incorrectos de la placa y archivos ausentes.
Ahora el arranque comienza abajo y Foster sube automáticamente. El smoke verifica las 14
líneas iniciales, que Foster escucha agachado, las cinco líneas de la persecución/huida y
el desenlace alternativo con el botón Reintentar tras bajar por la escalera vigilada.

La puerta ya no lleva directamente a una cornisa vacía: el vigilante oye el golpe, sigue
a Foster, busca fuera y cree que ha saltado. Solo entonces queda libre la planta baja.
El inventario y los flags se limpian al reiniciar cualquiera de los desenlaces.
Durante los guiones el inventario no admite acciones; se puede seguir haciendo clic para
saltar las frases. Así no se encolan usos de objetos mientras Foster escucha o se esconde.

Los efectos del golpe y del disparo son las muestras 3 y 12 de la sección 1. Para extraerlas:

```powershell
node C:/COMPARTIDO/bass-ref-local/tools/sounds.mjs C:/COMPARTIDO/bass-ref-local/bass-dl/bass-cd-1.2 output/bass-opening-sfx 1
Copy-Item output/bass-opening-sfx/section-1-3.wav apps/web-demo/public/assets/demos/bass-opening/sfx/
Copy-Item output/bass-opening-sfx/section-1-12.wav apps/web-demo/public/assets/demos/bass-opening/sfx/
```

Para revisar solo las salas, `BASS_OPENING_SKIP_INTRO=1` salta la cinemática en el smoke.
También comprueba las alturas de 56/28 píxeles y la escalera en ambos sentidos.

## Errores que no se deben repetir

- Un fondo de BASS no incluye sus objetos móviles. Importar únicamente LAYER y GRID deja
  fuera ventiladores, puertas, prensa, humo, tráfico, ascensores y robots. Hay que importar
  sus compacts y secuencias además del fondo.
- Estas salas cargan el banco gráfico **0**. No buscar el primer archivo con apariencia
  de sprite en otro banco: los mismos índices allí corresponden a dibujos distintos.
- En las secuencias, `0xfffe` y `0xffff` son órdenes de sonido/sincronización, no imágenes.
- La altura de la planta baja no se consigue encogiendo la hoja grande: hay otra hoja
  de Foster, con sus poses y animaciones pequeñas.
- Un recorrido que llega al final no valida por sí solo la integridad gráfica de las salas.
