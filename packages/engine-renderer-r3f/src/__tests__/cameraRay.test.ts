import { describe, expect, it } from "vitest";
import { Mesh, MeshBasicMaterial, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Raycaster, Vector2 } from "three";

import { CAMERA_POSITION, CAMERA_ROTATION } from "../scene/cameraConstants";
import { setRayFromCamera } from "../scene/cameraRay";

/** The fixed camera of the viewport: orthographic, with a negative near plane. */
function fixedCamera(): OrthographicCamera {
  const camera = new OrthographicCamera(-17, 17, 9.64, -9.64, -20, 120);
  camera.position.set(...CAMERA_POSITION);
  camera.rotation.set(...CAMERA_ROTATION);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
}

/** The floor of a scene of the adventure: y = -2.5, from z = -10 to z = 40. */
function ground(): Mesh {
  const mesh = new Mesh(new PlaneGeometry(34, 50), new MeshBasicMaterial());
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -2.5, 15);
  mesh.updateMatrixWorld();
  return mesh;
}

// Lower strip of the screen: y = 680 of 720.
const bottom = new Vector2(0, -(680 / 720) * 2 + 1);

describe("setRayFromCamera", () => {
  it("with setFromCamera the ray does not touch the floor of the lower strip (in front of the camera)", () => {
    const raycaster = new Raycaster();
    raycaster.setFromCamera(bottom, fixedCamera());
    expect(raycaster.intersectObject(ground())).toHaveLength(0);
  });

  it("with the origin on the near plane it does, in front of the camera (z > 25)", () => {
    const raycaster = new Raycaster();
    setRayFromCamera(raycaster, bottom, fixedCamera());
    const hits = raycaster.intersectObject(ground());
    expect(hits).toHaveLength(1);
    expect(hits[0].point.z).toBeGreaterThan(27);
  });

  it("on the rest of the screen it gives the same point as setFromCamera", () => {
    const middle = new Vector2(0.2, -0.3);
    const a = new Raycaster();
    const b = new Raycaster();
    a.setFromCamera(middle, fixedCamera());
    setRayFromCamera(b, middle, fixedCamera());
    const pa = a.intersectObject(ground())[0].point;
    const pb = b.intersectObject(ground())[0].point;
    expect(pb.distanceTo(pa)).toBeLessThan(1e-6);
  });

  it("a perspective camera does not change", () => {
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
