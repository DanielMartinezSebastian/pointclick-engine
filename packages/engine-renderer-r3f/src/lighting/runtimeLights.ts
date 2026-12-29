import { scoped } from "@pointclick-engine/engine-core/advanced";
import type { SceneLight } from "@pointclick-engine/engine-core";

// Luces que el host mueve en cada fotograma (ADR-0022): los faros de un coche en una cinemática. Se suman a las de
// la escena y a la del jugador en `lightsForFrame`, así que iluminan el fondo, los planos y los sprites, y los
// planos con sombra las tapan, como a cualquier otra. Van en coordenadas de la escena.
const runtimeLights = scoped<readonly SceneLight[]>(() => []);

/** Sustituye las luces del host (lista vacía para quitarlas). Llamar con un array nuevo cuando cambien. */
export function setRuntimeLights(lights: readonly SceneLight[]): void {
  runtimeLights.set(lights);
}

export function getRuntimeLights(): readonly SceneLight[] {
  return runtimeLights.get();
}
