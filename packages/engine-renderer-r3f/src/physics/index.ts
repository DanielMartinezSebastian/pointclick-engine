import "../bindStores";
// Physics with volume, apart: only the games that import it download it. It needs `@react-three/rapier`.
export { rapierPhysics } from "./rapierPhysics";
export { SceneCollisionSphere, type SceneCollisionSphereProps } from "./SceneCollisionSphere";
