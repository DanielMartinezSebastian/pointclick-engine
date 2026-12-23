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
 * Punto del evento en coordenadas normalizadas del canvas (-1..1), por su posición en pantalla
 * (`clientX/Y`) dentro de la caja visible del canvas. No usa `offsetX/Y`: dependen del elemento
 * que recibe el evento y, con el canvas escalado o desplazado por CSS (una ventana que sigue al
 * personaje, el zoom del editor), algunos navegadores móviles los dan sin la transformación y el
 * rayo sale de otro sitio. Sin `clientX` (o sin caja), cae a `offsetX/Y` como R3F.
 */
export function eventToNdc(
  event: { clientX?: number; clientY?: number; offsetX?: number; offsetY?: number },
  rect: { left: number; top: number; width: number; height: number } | null,
  size: { width: number; height: number },
): [number, number] {
  if (rect && rect.width > 0 && rect.height > 0 && typeof event.clientX === "number" && typeof event.clientY === "number") {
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
      const rect = s.gl.domElement.getBoundingClientRect();
      s.pointer.set(...eventToNdc(event as unknown as Parameters<typeof eventToNdc>[0], rect, s.size));
      setRayFromCamera(s.raycaster, s.pointer, s.camera);
    },
  });
}
