# 0021-frame-rate-independent-movement

**Status**: accepted
**Date**: 2026-12-22

## Context

Con pocos fotogramas por segundo (render por software, móviles lentos) el movimiento y las salidas cambiaban:
`smoke-adventure` fallaba en sitios distintos en cada pasada (backlog M1). David anda a 7 unidades por segundo y
a 21 en profundidad; las zonas de salida miden 1,5–2 de fondo. Cuatro causas:

1. La salida se comprobaba con la posición de cada fotograma: un fotograma largo la atravesaba sin pisarla.
2. La velocidad para no pasarse del destino se calculaba con la duración de este fotograma, pero la física la
   integra durante el siguiente: si duraba más, David se pasaba, volvía y oscilaba sin detenerse.
3. El atasco se medía por fotograma (0,015): a pocos fps un temblor contra un obstáculo nunca contaba como atasco.
4. Una salida cerrada en la que David ya estaba (el acercamiento de la puerta de la mina cae dentro de su zona) no
   se volvía a intentar al abrirse: había que salir y volver a entrar.

## Decision

1. **Salidas por el paso entero**: `stepTouchesZone(desde, hasta, centro, semiextensiones)` en el core (recorte de
   Liang-Barsky); el renderer guarda la posición anterior. Al entrar en la escena o al reaparecer (`respawnSignal`),
   el salto no es un paso y solo cuenta el punto final.
2. **Sin pasarse del destino en ningún paso de la física**: antes de cada paso (1/60 s, fijo; `useBeforePhysicsStep`)
   la velocidad se limita a lo que falta hasta el punto actual de la ruta. Además, si lo que falta cambia de
   sentido entre dos fotogramas (`passedTarget`), cuenta como llegado.
3. **Atasco por tiempo**: `stuckEpsilonFor(umbral, delta)` escala el umbral con la duración del fotograma.
4. **Una orden nueva reintenta la salida**: un contador de órdenes de movimiento (clic con ruta, inicio de tecla o
   joystick, `moveCommands.ts`); dentro de una zona, una orden nueva la vuelve a activar (abierta: pasa; cerrada:
   su frase, una vez por orden).

## Consequences

- ✅ El mismo recorrido da el mismo resultado a 5 o a 144 fps; `smoke-adventure` pasa entero.
- ✅ Un camino que cruza una salida la dispara siempre (antes, a veces no): las rutas del juego no cruzan salidas
  que no son su destino (comprobado con `findPath` en la plaza).
- ❌ A pocos fps, en los puntos intermedios de una ruta David puede detenerse un instante (la física no pasa del
  punto hasta el siguiente fotograma).
