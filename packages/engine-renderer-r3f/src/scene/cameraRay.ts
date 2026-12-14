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
 * `compute` de los eventos del Canvas con `setRayFromCamera`: el mismo que el de R3F (prefijo
 * `offset`) salvo el origen del rayo. Se instala en `onCreated`, porque el Canvas fija el suyo
 * con `setEvents` antes de llamarlo.
 */
export function installSceneRayEvents(state: RootState): void {
  state.setEvents({
    compute: (event, s) => {
      const { offsetX, offsetY } = event as unknown as { offsetX: number; offsetY: number };
      s.pointer.set((offsetX / s.size.width) * 2 - 1, -(offsetY / s.size.height) * 2 + 1);
      setRayFromCamera(s.raycaster, s.pointer, s.camera);
    },
  });
}
