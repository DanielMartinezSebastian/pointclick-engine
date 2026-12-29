import type { Camera, Raycaster, Vector2 } from "three";
import type { RootState } from "@react-three/fiber";

/**
 * `raycaster.setFromCamera` that respects the negative near plane of the fixed orthographic camera. three puts the origin of the orthographic ray on
 * the plane of the camera (view z 0), so it does not touch what is seen in front of it (view z > 0, visible with `near` < 0): the floor of the lower
 * strip of the screen. Here the origin is taken to the near plane.
 */
export function setRayFromCamera(raycaster: Raycaster, pointer: Vector2, camera: Camera): void {
  raycaster.setFromCamera(pointer, camera);
  const near = (camera as Camera & { isOrthographicCamera?: boolean; near?: number }).isOrthographicCamera
    ? (camera as Camera & { near: number }).near
    : 0;
  if (near < 0) raycaster.ray.origin.addScaledVector(raycaster.ray.direction, near);
}

/**
 * Point of the event in normalised coordinates of the canvas (-1..1).
 * - Browser events (`isTrusted`): `offsetX/Y`, like R3F.
 * - Synthetic events (the clicks `useTouchMouseButtons` sends): their position on the screen (`clientX/Y`) within the visible box of the canvas. With
 *   the canvas scaled and shifted by CSS (the window that follows the character), Chrome on Android gives these an `offsetX/Y` that does not match
 *   what is seen, and every tap aimed at the same place.
 * Without `clientX` or without a box, `offsetX/Y`.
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
 * `compute` of the Canvas events with `setRayFromCamera` and the point of `eventToNdc`. It is installed in `onCreated`, because the Canvas sets its
 * own with `setEvents` before calling it.
 */
export function installSceneRayEvents(state: RootState): void {
  state.setEvents({
    compute: (event, s) => {
      // The box is only needed for synthetic events: those of the browser do not force a layout.
      const rect = (event as Event).isTrusted === false ? s.gl.domElement.getBoundingClientRect() : null;
      s.pointer.set(...eventToNdc(event as unknown as Parameters<typeof eventToNdc>[0], rect, s.size));
      setRayFromCamera(s.raycaster, s.pointer, s.camera);
    },
  });
}
