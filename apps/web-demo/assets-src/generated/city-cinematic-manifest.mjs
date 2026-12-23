import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";
import { DataTexture, RGBAFormat, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const directory = fileURLToPath(new URL("../demos/city-cinematic/", import.meta.url));
const assets = [];
for (const [file, role] of [
  ["references/city-night-concept-v1.png", "art-direction-only; baked lighting"],
  ["references/car-turnaround-v2.png", "eight-view reference; registration pending"],
  ["textures/brick-albedo-v1.png", "draft albedo; tiling approval pending"],
  ["textures/concrete-albedo-v1.png", "draft albedo; tiling approval pending"],
]) {
  const bytes = await readFile(path.join(directory, file)), metadata = await sharp(bytes).metadata();
  const alpha = await sharp(bytes).ensureAlpha().extractChannel(3).stats();
  const limits = { min: alpha.channels[0].min, max: alpha.channels[0].max };
  if (file.includes("turnaround")) assert(limits.min === 0 && limits.max === 255, "Car reference must preserve genuine transparency");
  assert(metadata.width > 0 && metadata.height > 0);
  assets.push({ file, role, width: metadata.width, height: metadata.height, alpha: limits,
    bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
}
const sequence = JSON.parse(await readFile(path.join(directory, "sequence-v1.json"), "utf8"));
assert.equal(sequence.shots[0].start, 0);
sequence.shots.forEach((shot, i) => { assert(shot.end > shot.start); if (i) assert.equal(shot.start, sequence.shots[i - 1].end); });
assert.equal(sequence.shots.at(-1).end, sequence.durationSeconds);
const endpoint = (segment, end) => segment.kind === "line" ? segment[end ? "to" : "from"] :
  [segment.center[0] + Math.cos(segment[end ? "toAngle" : "fromAngle"]) * segment.radius,
    segment.center[1], segment.center[2] + Math.sin(segment[end ? "toAngle" : "fromAngle"]) * segment.radius];
for (let i = 1; i < sequence.route.segments.length; i++) {
  const previous = endpoint(sequence.route.segments[i - 1], true), next = endpoint(sequence.route.segments[i], false);
  assert(Math.hypot(...previous.map((v, axis) => v - next[axis])) < 1e-6, "Route must be continuous");
}
const length = sequence.route.segments.reduce((sum, segment) => sum + (segment.kind === "line"
  ? Math.hypot(...segment.to.map((v, axis) => v - segment.from[axis]))
  : Math.abs(segment.toAngle - segment.fromAngle) * segment.radius), 0);
assert(length / sequence.route.speedMetresPerSecond <= sequence.durationSeconds);
const model = JSON.parse(await readFile(path.join(directory, "models/city-block-v1.gltf"), "utf8"));
for (const shot of sequence.shots) assert(model.cameras.some((camera) => camera.name === shot.camera), `Missing camera ${shot.camera}`);
const loadedModels = [];
for (const filename of ["city-block-v1.glb", "car-blockout-v1.glb"]) {
  const bytes = await readFile(path.join(directory, "models", filename)), loader = new GLTFLoader();
  // Decode real embedded PNGs offline; no DOM, WebGL context, server or browser.
  loader.register((parser) => ({ name: "CITY_OFFLINE_PNG_DECODER", async loadTexture(index) {
    const source = parser.json.images[parser.json.textures[index].source];
    const imageBytes = source.bufferView !== undefined ? Buffer.from(await parser.getDependency("bufferView", source.bufferView))
      : await readFile(path.resolve(directory, "models", source.uri));
    const decoded = await sharp(imageBytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const texture = new DataTexture(new Uint8Array(decoded.data), decoded.info.width, decoded.info.height, RGBAFormat);
    texture.flipY = false; texture.needsUpdate = true; return texture;
  } }));
  const gltf = await new Promise((resolve, reject) => loader.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "", resolve, reject));
  const lights = [], meshes = [], maps = new Set();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((object) => {
    if (object.isSpotLight) lights.push(object);
    if (object.isMesh) {
      meshes.push(object); assert(object.geometry.getAttribute("uv")); assert(object.geometry.getAttribute("normal"));
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) if (material.map) maps.add(material.map);
    }
  });
  assert.equal(lights.length, 2);
  for (const light of lights) {
    const forward = light.target.getWorldPosition(new Vector3()).sub(light.getWorldPosition(new Vector3())).normalize();
    assert(forward.x > 0.99, "Headlights must point along car +X");
  }
  if (filename.startsWith("city")) { assert.equal(gltf.cameras.length, 3); assert(maps.size >= 2); }
  loadedModels.push({ file: filename, meshes: meshes.length, lights: lights.length, cameras: gltf.cameras.length, decodedTextureMaps: maps.size });
  for (const mesh of meshes) { mesh.geometry.dispose(); for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose(); }
  maps.forEach((map) => map.dispose());
}
await writeFile(path.join(directory, "manifest.json"), JSON.stringify({ status: "preproduction", generatedWith: "built-in image_gen",
  proceduralModels: "models/build-manifest.json", sequence: "sequence-v1.json", prompts: "prompts.json", assets,
  checks: { genuineCarAlpha: true, routeContinuous: true, shotsContinuous: true, shotCameraReferences: true, threeGLTFLoader: loadedModels },
  pending: ["native pixel density and seamless tiling approval", "turnaround registration and final car mesh", "GLB visual review", "swept vehicle/kerb check", "runtime lighting, shadows and cinematic player", "hardware performance"] }, null, 2) + "\n");
console.log("PASS selected PNGs, car alpha, sequence continuity, cameras and offline GLTFLoader", { assets: assets.length, durationSeconds: sequence.durationSeconds,
  routeMetres: +length.toFixed(2), drivingSeconds: +(length / sequence.route.speedMetresPerSecond).toFixed(2), loadedModels });
