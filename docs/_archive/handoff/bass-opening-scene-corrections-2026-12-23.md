# Corrección de las escenas de BASS tras la revisión del usuario

> Continuación posterior: [guardias y desenlaces implementados](bass-opening-guards-2026-12-23.md).
> La lista final de guiones pendientes de este documento ha quedado sustituida por ese cierre.

El usuario señaló que faltaban elementos por todas las escenas y que Foster tenía un tamaño
incorrecto en la parte inferior de la pantalla 0. El cierre anterior había confundido un
recorrido de puzzle exitoso con la integridad del contenido gráfico.

## Corregido

- 28 elementos gráficos independientes del fondo importados con sus secuencias: ventiladores,
  prensa, barra, puertas, punto de carga, escalera, humo, fuego, tráfico, ascensores, cargador,
  panel, luz y armazón de Joey. `actors.json` y `visuals.ts` los conectan a `GameScene.sprites`.
- Alturas y dibujos nativos: Foster grande 32×56; Foster pequeño 16×28 en `bass-s0-low`.
  Se cambian la hoja y sus poses, además de la escala. Los bocadillos usan su altura efectiva.
- Recoger/guardar la barra, forzar la puerta y agacharse usan las acciones de estas salas,
  no la animación de recoger un billete de Travelco.
- Escalera en ambos sentidos con las posiciones originales de sus fotogramas; el protagonista
  normal se oculta durante esa secuencia. Joey reproduce `joey_wake_seq` antes del final.
- Prensa con su caja de ratón en la posición que fija su animación; hotspot del hueco del ascensor.
- Renderer: una caminata cancelada no se puede volver a completar desde los efectos aplazados
  por una carga de texturas. Ocurría al cambiar de versión de Foster y recolocaba su cuerpo
  en la posición de llegada de la planta anterior. Se lee el estado actual del core por frame
  y se impide que el callback de la sala anterior recorte el punto de aparición nuevo.

## Regeneración

Extractor conservado fuera de git:
`C:/COMPARTIDO/bass-ref-local/tools/opening-actors.mjs`.
Comando completo en `apps/web-demo/demo-content/bass-opening/README.md`.

Reglas importantes: banco gráfico **0** para estas salas; no probar heurísticamente otros
bancos con los mismos índices. `0xfffe` y `0xffff` en las secuencias son órdenes, no frames.
Las imágenes repetidas de los objetos se reutilizan conservando el ritmo de sus secuencias.

## Validación

- Tests completos: core 931, renderer 331, demo 347 y Node 7, todos pasan.
- Typecheck y lint correctos (los mismos cuatro avisos anteriores en generadores).
- Build de producción correcto; necesita acceso a las fuentes Google que ya usa el layout.
- Smoke BASS contra producción: barra, puerta, cornisa y regreso, escalera de bajada/subida/
  bajada, cambio de hoja y altura 56/28, aparición inferior, nave, reactivación y reinicio.
  Introducción saltada para esta comprobación específica; su reproducción completa con 88
  voces se validó en la continuación anterior.
- Se inspeccionó una captura de nuestra propia demo para comprobar escala y colocación.
  **No se ha hecho comparación visual con el original**, que sigue aplazada por el usuario.

## No confundir con una reproducción completa del original

El comienzo aún no reproduce toda la lógica original de los guardias: sus movimientos,
conversaciones, vigilancia y desenlaces alternativos. No declarar esa fidelidad completa
porque el puzzle hasta Joey termine o porque las capas gráficas estén presentes.
También sigue pendiente la comparación con el original cuando el usuario la solicite.
El timeout de la regresión general en `adv-town` de la continuación anterior no se ha
revalidado aquí; no afirmar que se haya resuelto con este arreglo del renderer.
