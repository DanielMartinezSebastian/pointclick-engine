# 0024-swappable-physics

**Status**: accepted
**Date**: 2026-12-28

## Context

Todo juego cargaba Rapier (812 KB comprimidos, más de la mitad del JavaScript), aunque una aventura solo le pide dos
cosas: que quien anda no atraviese las cajas y que resbale por ellas. A la vez, no queremos cerrar la puerta a escenas
con volumen: cuerpos que caen, ruedan o se empujan.

## Decision

1. **`PhysicsBackend`** (`physics/backend.ts`): el visor solo necesita un `World`, sólidos quietos (`Solid`), un cuerpo
   que anda (`Actor`) y un aviso antes de cada paso (`useBeforeStep`). Nada más del renderer sabe qué hay detrás.
2. **`planarPhysics`, la de serie**: `stepPlanarBody`, puro y en el core. Mismo paso fijo, frenado y gravedad que con
   Rapier, para que cambiar de física no cambie el andar. A quien un guion deja dentro de una caja no se le expulsa:
   puede salir, no entrar más.
3. **`rapierPhysics`, en `@pointclick-engine/engine-renderer-r3f/physics`**: se pasa con `physics={rapierPhysics}`. Solo la
   descarga quien la importa, y `@react-three/rapier` pasa a ser dependencia opcional.
4. Los sólidos del juego (puertas) usan `usePhysics().Solid` y valen con las dos.

## Consequences

- JavaScript descargado: BASS, de 1.550 a 732 KB; Queen, de 1.942 a 1.124; el ejemplo mínimo, 677.
- **Rompe**: quien ponga `<RigidBody>` dentro del visor tiene que pasar `physics={rapierPhysics}`; `SceneCollisionSphere`
  se importa de `/physics` y desaparece la propiedad `collisionSphere`.
- Cabe una tercera física (un juego de plataformas, otra librería) sin tocar el motor.

## Alternatives considered

- **Cargar Rapier en diferido**: seguiría descargándose en todos los juegos, y el personaje esperaría a que llegara.
- **Quitarlo del todo**: cerraba el paso a escenas con volumen real.
