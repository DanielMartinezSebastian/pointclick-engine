import { describe, expect, it } from "vitest";
import { Mesh, MeshBasicMaterial, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Raycaster, Vector2 } from "three";

import { CAMERA_POSITION, CAMERA_ROTATION } from "../scene/cameraConstants";
import { setRayFromCamera } from "../scene/cameraRay";

/** La camara fija del viewport: ortografica, con el plano cercano negativo. */
function fixedCamera(): OrthographicCamera {
  const camera = new OrthographicCamera(-17, 17, 9.64, -9.64, -20, 120);
  camera.position.set(...CAMERA_POSITION);
  camera.rotation.set(...CAMERA_ROTATION);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
}

/** El suelo de una escena de la aventura: y = -2.5, de z = -10 a z = 40. */
function ground(): Mesh {
  const mesh = new Mesh(new PlaneGeometry(34, 50), new MeshBasicMaterial());
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -2.5, 15);
  mesh.updateMatrixWorld();
  return mesh;
}

// Franja inferior de la pantalla: y = 680 de 720.
const bottom = new Vector2(0, -(680 / 720) * 2 + 1);

describe("setRayFromCamera", () => {
  it("con setFromCamera el rayo no toca el suelo de la franja inferior (por delante de la camara)", () => {
    const raycaster = new Raycaster();
    raycaster.setFromCamera(bottom, fixedCamera());
    expect(raycaster.intersectObject(ground())).toHaveLength(0);
  });

  it("con el origen en el plano cercano lo toca, por delante de la camara (z > 25)", () => {
    const raycaster = new Raycaster();
    setRayFromCamera(raycaster, bottom, fixedCamera());
    const hits = raycaster.intersectObject(ground());
    expect(hits).toHaveLength(1);
    expect(hits[0].point.z).toBeGreaterThan(27);
  });

  it("en el resto de la pantalla da el mismo punto que setFromCamera", () => {
    const middle = new Vector2(0.2, -0.3);
    const a = new Raycaster();
    const b = new Raycaster();
    a.setFromCamera(middle, fixedCamera());
    setRayFromCamera(b, middle, fixedCamera());
    const pa = a.intersectObject(ground())[0].point;
    const pb = b.intersectObject(ground())[0].point;
    expect(pb.distanceTo(pa)).toBeLessThan(1e-6);
  });

  it("una camara en perspectiva no cambia", () => {
    const camera = new PerspectiveCamera();
    camera.position.set(0, 5, 10);
    camera.updateMatrixWorld();
    const a = new Raycaster();
    const b = new Raycaster();
    a.setFromCamera(bottom, camera);
    setRayFromCamera(b, bottom, camera);
    expect(b.ray.origin.distanceTo(a.ray.origin)).toBe(0);
  });
});
