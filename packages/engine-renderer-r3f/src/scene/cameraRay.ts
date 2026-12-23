import type { Camera, Raycaster, Vector2 } from "three";
import type { RootState } from "@react-three/fiber";

/**
 * `raycaster.setFromCamera` que respeta el plano cercano negativo de la camara ortografica fija.
 * three pone el origen del rayo ortografico en el plano de la camara (z de vista 0), asi que no
 * toca lo que se ve por delante de ella (z de vista > 0, visible con `near` < 0): el suelo de la
 * franja inferior de la pantalla. Aqui el origen se lleva al plano cercano.
 */
export function setRayFromCamera(raycaster: Raycaster, pointer: Vector2, camera: Camera): void {
  raycaster.setFromCamera(pointer, camera);
  const near = (camera as Camera & { isOrthographicCamera?: boolean; near?: number }).isOrthographicCamera
    ? (camera as Camera & { near: number }).near
    : 0;
  if (near < 0) raycaster.ray.origin.addScaledVector(raycaster.ray.direction, near);
}

/**
 * Punto del evento en coordenadas normalizadas del canvas (-1..1).
 *  - Eventos del navegador (`isTrusted`): `offsetX/Y`, como R3F (lo que validan los smokes).
 *  - Eventos sintéticos (los clics que reenvía `useTouchMouseButtons`): su posición en pantalla
 *    (`clientX/Y`) dentro de la caja visible del canvas. Con el canvas escalado y desplazado por CSS
 *    (la ventana que sigue al personaje), Chrome en Android da a estos `offsetX/Y` que no casan con
 *    lo que se ve, y cada toque apuntaba al mismo sitio.
 * Sin `clientX` o sin caja, `offsetX/Y`.
 */
export function eventToNdc(
  event: { clientX?: number; clientY?: number; offsetX?: number; offsetY?: number; isTrusted?: boolean },
  rect: { left: number; top: number; width: number; height: number } | null,
  size: { width: number; height: number },
): [number, number] {
  const synthetic = event.isTrusted === false;
  if (synthetic && rect && rect.width > 0 && rect.height > 0 && typeof event.clientX === "number" && typeof event.clientY === "number") {
    return [((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1];
  }
  return [((event.offsetX ?? 0) / size.width) * 2 - 1, -((event.offsetY ?? 0) / size.height) * 2 + 1];
}

/**
 * `compute` de los eventos del Canvas con `setRayFromCamera` y el punto de `eventToNdc`. Se
 * instala en `onCreated`, porque el Canvas fija el suyo con `setEvents` antes de llamarlo.
 */
export function installSceneRayEvents(state: RootState): void {
  state.setEvents({
    compute: (event, s) => {
      // La caja solo hace falta para los eventos sintéticos: a los del navegador no se les fuerza un layout.
      const rect = (event as Event).isTrusted === false ? s.gl.domElement.getBoundingClientRect() : null;
      s.pointer.set(...eventToNdc(event as unknown as Parameters<typeof eventToNdc>[0], rect, s.size));
      setRayFromCamera(s.raycaster, s.pointer, s.camera);
    },
  });
}
