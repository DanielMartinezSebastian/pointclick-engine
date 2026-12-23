// Versioned art/rig asset preparation. Does not change the demo player or engine.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { AnimationMixer, BoxGeometry, Color, CylinderGeometry, ExtrudeGeometry, Matrix4, Quaternion, Shape, TorusGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import sharp from "sharp";

const directory = fileURLToPath(new URL("../demos/city-cinematic/", import.meta.url));
const modelDir = path.join(directory, "models"), motionDir = path.join(directory, "motion");
await mkdir(motionDir, { recursive: true });
const originalBytes = await readFile(path.join(modelDir, "car-blockout-v1.gltf"));
const doc = JSON.parse(originalBytes), base = await readFile(path.join(modelDir, doc.buffers[0].uri));
const pieces = [base]; let length = base.length;
const name = "car-rig-v2", byName = (label) => doc.nodes.findIndex((n) => n.name === label);
const root = byName("car-root"), originalChildren = [...doc.nodes[root].children];
const baseColor = (hex) => [...new Color(hex).toArray(), 1];
const mat = (label) => doc.materials.findIndex((m) => m.name === label);
doc.materials[mat("car-petrol-blue")].pbrMetallicRoughness.baseColorFactor = baseColor("#354c5d");
doc.materials[mat("dark-glass")].pbrMetallicRoughness.baseColorFactor = baseColor("#202833");
const rimMaterial = doc.materials.length;
doc.materials.push({ name: "rim-dull-gray", pbrMetallicRoughness: { baseColorFactor: baseColor("#8b919b"), metallicFactor: 0.3, roughnessFactor: 0.72 } });

function node(label, parent, translation = [0, 0, 0], other = {}) {
  const index = doc.nodes.length; doc.nodes.push({ name: label, translation, ...other });
  if (parent !== undefined) (doc.nodes[parent].children ??= []).push(index);
  return index;
}
function attribute(array, type, componentType, target, minMax = false) {
  const padding = (4 - length % 4) % 4; if (padding) { pieces.push(Buffer.alloc(padding)); length += padding; }
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength), view = doc.bufferViews.length;
  doc.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...(target ? { target } : {}) });
  pieces.push(bytes); length += bytes.length;
  const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type];
  const accessor = { bufferView: view, componentType, type, count: array.length / size };
  if (minMax) {
    accessor.min = Array(size).fill(Infinity); accessor.max = Array(size).fill(-Infinity);
    array.forEach((v, i) => { assert(Number.isFinite(v)); accessor.min[i % size] = Math.min(accessor.min[i % size], v); accessor.max[i % size] = Math.max(accessor.max[i % size], v); });
  }
  doc.accessors.push(accessor); return doc.accessors.length - 1;
}
function mesh(label, geometry, material) {
  const position = geometry.getAttribute("position"), normal = geometry.getAttribute("normal");
  assert(geometry.index && geometry.index.count % 3 === 0);
  assert(Math.max(...geometry.index.array) < position.count);
  for (let i = 0; i < normal.count; i++) assert(Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < 1e-4);
  const attributes = { POSITION: attribute(position.array, "VEC3", 5126, 34962, true), NORMAL: attribute(normal.array, "VEC3", 5126, 34962) };
  if (geometry.getAttribute("uv")) attributes.TEXCOORD_0 = attribute(geometry.getAttribute("uv").array, "VEC2", 5126, 34962);
  const index = doc.meshes.length;
  doc.meshes.push({ name: label, primitives: [{ attributes, material,
    indices: attribute(geometry.index.array, "SCALAR", geometry.index.array instanceof Uint32Array ? 5125 : 5123, 34963) }] });
  geometry.dispose(); return index;
}
function extrude(shape, depth) {
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12, steps: 1 });
  // ExtrudeGeometry is non-indexed; provide explicit sequential indices for the asset writer.
  geometry.setIndex(Array.from({ length: geometry.getAttribute("position").count }, (_, i) => i));
  geometry.translate(0, 0, -depth / 2); return geometry;
}
function polygon(points, depth) {
  const shape = new Shape(); shape.moveTo(...points[0]); points.slice(1).forEach((p) => shape.lineTo(...p)); shape.closePath();
  return extrude(shape, depth);
}
function replace(label, geometry, material) {
  const id = byName(label); assert(id >= 0); doc.nodes[id].mesh = mesh(label, geometry, material); doc.nodes[id].translation = [0, 0, 0]; return id;
}

doc.nodes[root].children = [];
doc.nodes[root].extras = { forward: "+X", up: "+Y", units: "metres", purpose: "art rig v2; motion preview clips, no runtime controller" };
const heave = node("body-heave", root), pitch = node("body-pitch-Z", heave), roll = node("body-roll-X", pitch), engine = node("engine-vibration", roll);
for (const id of originalChildren) if (!doc.nodes[id].name.startsWith("wheel-")) (doc.nodes[engine].children ??= []).push(id);

// Side-profile body with real wheel-arch openings, instead of a solid rectangular box.
const shell = new Shape();
shell.moveTo(-2.1, 0.42); shell.lineTo(-2.1, 0.89); shell.lineTo(-1.85, 1.02); shell.lineTo(0.8, 1.02); shell.lineTo(2.1, 0.88); shell.lineTo(2.1, 0.42);
const arch = Math.asin((0.42 - 0.35) / 0.43);
shell.absarc(1.25, 0.35, 0.43, arch, Math.PI - arch, false);
shell.lineTo(-1.25 + 0.43 * Math.cos(arch), 0.42); shell.absarc(-1.25, 0.35, 0.43, arch, Math.PI - arch, false); shell.closePath();
replace("car-body", extrude(shell, 1.8), mat("car-petrol-blue"));
replace("car-cabin", polygon([[-1.65, 1.0], [-1.22, 1.6], [0.25, 1.6], [0.95, 1.0]], 1.48), mat("car-petrol-blue"));
for (const side of [-1, 1]) {
  const id = replace(`side-window-${side}`, polygon([[-1.42, 1.1], [-1.12, 1.5], [0.18, 1.5], [0.72, 1.1]], 0.014), mat("dark-glass"));
  doc.nodes[id].translation[2] = side * 0.748;
}
const frontGlass = new BoxGeometry(0.025, 0.55, 1.3); frontGlass.rotateZ(Math.PI / 3.1); frontGlass.translate(0.58, 1.3, 0);
replace("windscreen", frontGlass, mat("dark-glass"));
const backGlass = new BoxGeometry(0.025, 0.48, 1.3); backGlass.rotateZ(-Math.PI / 5.2); backGlass.translate(-1.43, 1.27, 0);
replace("rear-window", backGlass, mat("dark-glass"));

const wheels = [];
for (const [axle, x] of [["front", 1.25], ["rear", -1.25]]) for (const [sideName, side] of [["left", -1], ["right", 1]]) {
  const label = `${axle}-${sideName}`, support = node(`wheel-${label}-support`, root, [x, 0.35, side * 0.9]);
  const steer = axle === "front" ? node(`wheel-${label}-steer-Y`, support) : undefined;
  const spin = node(`wheel-${label}-spin-Z`, steer ?? support);
  const tyre = byName(`wheel-${x}-${side}`); assert(tyre >= 0);
  doc.nodes[tyre].translation = [0, 0, 0]; doc.nodes[tyre].name = `wheel-${label}-tyre`;
  (doc.nodes[spin].children ??= []).push(tyre);
  const rimParts = [];
  const ring = new TorusGeometry(0.235, 0.021, 6, 20); ring.translate(0, 0, side * 0.125); rimParts.push(ring);
  const hub = new CylinderGeometry(0.061, 0.061, 0.04, 12); hub.rotateX(Math.PI / 2); hub.translate(0, 0, side * 0.135); rimParts.push(hub);
  for (let k = 0; k < 5; k++) {
    const angle = k * Math.PI * 2 / 5;
    const spoke = new BoxGeometry(0.19, 0.035, 0.025); spoke.rotateZ(angle); spoke.translate(Math.cos(angle) * 0.14, Math.sin(angle) * 0.14, side * 0.125); rimParts.push(spoke);
  }
  const rim = mergeGeometries(rimParts, false); rimParts.forEach((part) => part.dispose());
  node(`wheel-${label}-rim`, spin, [0, 0, 0], { mesh: mesh(`rim-${sideName}`, rim, rimMaterial), extras: { render: { castShadow: true, receiveShadow: true } } });
  const valve = new BoxGeometry(0.02, 0.04, 0.025); valve.rotateZ(0.7); valve.translate(0.16, -0.15, side * 0.145);
  node(`wheel-${label}-valve`, spin, [0, 0, 0], { mesh: mesh(`valve-${label}`, valve, mat("rubber")) });
  wheels.push({ id: label, axle, side: sideName, radius: 0.35, support: doc.nodes[support].name, steer: steer === undefined ? null : doc.nodes[steer].name,
    spin: doc.nodes[spin].name, center: [x, 0.35, side * 0.9], spinNode: spin, steerNode: steer });
}
node("rear-axle-anchor", root, [-1.25, 0, 0]);
node("exhaust-anchor", engine, [-2.15, 0.38, 0.55], { extras: { forward: "-X", optionalEffect: "brief start condensation, not constant black smoke" } });
node("engine-audio-anchor", engine, [1.1, 0.9, 0]);
doc.cameras = [];
for (let index = 0; index < 16; index++) {
  const angle = index * Math.PI * 2 / 16, position = [8 * Math.cos(angle), 4.8, 8 * Math.sin(angle)];
  const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(...position), new Vector3(0, 0.8, 0), new Vector3(0, 1, 0))).toArray();
  const label = `turn-view-${String(index).padStart(2, "0")}`;
  doc.cameras.push({ name: label, type: "orthographic", orthographic: { xmag: 2.8, ymag: 2.1, znear: 0.1, zfar: 30 } });
  const camera = node(label, undefined, position, { camera: index, rotation, extras: { cameraAzimuthDegrees: index * 22.5, purpose: "consistent sprite reference render; not baked yet" } });
  doc.scenes[0].nodes.push(camera);
}

doc.animations = [];
function clip(label, tracks, loop) {
  const animation = { name: label, samplers: [], channels: [], extras: { previewOnly: true, loop, note: "runtime wheel motion must derive from travelled distance" } };
  for (const { id, path: trackPath, times, values } of tracks) {
    const sampler = animation.samplers.length;
    animation.samplers.push({ input: attribute(Float32Array.from(times), "SCALAR", 5126, undefined, true),
      output: attribute(Float32Array.from(values.flat()), trackPath === "rotation" ? "VEC4" : "VEC3", 5126), interpolation: "LINEAR" });
    animation.channels.push({ sampler, target: { node: id, path: trackPath } });
  }
  doc.animations.push(animation);
}
const spinTimes = [0, 0.25, 0.5, 0.75, 1];
clip("wheel-roll-preview", wheels.map((wheel) => ({ id: wheel.spinNode, path: "rotation", times: spinTimes,
  values: spinTimes.map((t) => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI * 2 * t).toArray()) })), true);
const steeringTimes = [0, 1.5, 3, 4.5, 6], radius = 5, wheelbase = 2.5, track = 1.8;
clip("steering-preview", wheels.filter((w) => w.axle === "front").map((wheel) => ({ id: wheel.steerNode, path: "rotation", times: steeringTimes,
  values: [0, 1, 0, -1, 0].map((turn) => {
    const inner = turn > 0 ? wheel.side === "left" : wheel.side === "right";
    const angle = turn === 0 ? 0 : turn * Math.atan(wheelbase / (radius + (inner ? -track / 2 : track / 2)));
    return new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), angle).toArray();
  }) })), true);
const idleTimes = Array.from({ length: 121 }, (_, i) => i / 60);
clip("engine-idle-preview", [{ id: engine, path: "translation", times: idleTimes,
  values: idleTimes.map((t) => [0, Math.sin(t * Math.PI * 15) * 0.0015, 0]) }], true);
clip("engine-start-preview", [{ id: engine, path: "translation", times: [0, 0.12, 0.2, 0.28, 0.4, 0.55, 0.8, 1.2],
  values: [0, 0.01, -0.006, 0.0045, -0.003, 0.002, -0.001, 0].map((y) => [0, y, 0]) }], false);
clip("body-balance-preview", [
  { id: roll, path: "rotation", times: [0, 1, 2, 3, 4], values: [0, 0.7, 0, -0.7, 0].map((degrees) => new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), degrees * Math.PI / 180).toArray()) },
  { id: pitch, path: "rotation", times: [0, 1, 2, 3, 4], values: [0, 0.35, 0, -0.5, 0].map((degrees) => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), degrees * Math.PI / 180).toArray()) },
], true);

doc.asset.generator = "pointclick city-car-motion.mjs v2"; doc.scenes[0].name = name;
doc.buffers = [{ uri: `${name}.bin`, byteLength: length }];
const binary = Buffer.concat(pieces); assert.equal(binary.length, length);
await writeFile(path.join(modelDir, `${name}.bin`), binary);
await writeFile(path.join(modelDir, `${name}.gltf`), JSON.stringify(doc, null, 2) + "\n");
const portable = structuredClone(doc); portable.buffers = [{ byteLength: binary.length }];
const json = Buffer.from(JSON.stringify(portable)), jsonPadding = (4 - json.length % 4) % 4, binPadding = (4 - binary.length % 4) % 4;
const jsonChunk = Buffer.concat([json, Buffer.alloc(jsonPadding, 32)]), binChunk = Buffer.concat([binary, Buffer.alloc(binPadding)]);
const header = Buffer.alloc(20); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + jsonChunk.length + binChunk.length, 8);
header.writeUInt32LE(jsonChunk.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
const binHeader = Buffer.alloc(8); binHeader.writeUInt32LE(binChunk.length, 0); binHeader.writeUInt32LE(0x004e4942, 4);
const glb = Buffer.concat([header, jsonChunk, binHeader, binChunk]);
assert.equal(glb.readUInt32LE(8), glb.length); await writeFile(path.join(modelDir, `${name}.glb`), glb);

const loaded = await new Promise((resolve, reject) => new GLTFLoader().parse(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), "", resolve, reject));
assert.equal(loaded.cameras.length, 16); assert.equal(loaded.animations.length, 5);
loaded.scene.updateMatrixWorld(true);
const names = new Set(); loaded.scene.traverse((object) => names.add(object.name));
for (const wheel of wheels) assert(names.has(wheel.spin) && (!wheel.steer || names.has(wheel.steer)));
for (const animation of loaded.animations) {
  assert(animation.duration > 0);
  for (const keyframe of animation.tracks) { for (const value of keyframe.values) assert(Number.isFinite(value)); }
}
const mixer = new AnimationMixer(loaded.scene);
function sample(label, time) {
  mixer.stopAllAction(); const action = mixer.clipAction(loaded.animations.find((animation) => animation.name === label));
  action.play(); mixer.setTime(time); loaded.scene.updateMatrixWorld(true);
}
const fl = loaded.scene.getObjectByName("wheel-front-left-steer-Y"), fr = loaded.scene.getObjectByName("wheel-front-right-steer-Y");
sample("steering-preview", 1.5);
assert(fl.quaternion.y > fr.quaternion.y && fr.quaternion.y > 0, "Left-turn inner wheel must steer more than outer");
sample("steering-preview", 4.5);
assert(fr.quaternion.y < fl.quaternion.y && fl.quaternion.y < 0, "Right-turn inner wheel must steer more than outer");
sample("wheel-roll-preview", 0.25);
for (const wheel of wheels) assert(loaded.scene.getObjectByName(wheel.spin).quaternion.z < -0.7, "Forward roll must use negative local Z");
sample("engine-idle-preview", 1 / 30);
assert(Math.abs(loaded.scene.getObjectByName("engine-vibration").position.y - 0.0015) < 1e-6);
for (const wheel of wheels) assert(Math.abs(loaded.scene.getObjectByName(wheel.support).getWorldPosition(new Vector3()).y - 0.35) < 1e-6, "Idle must not lift wheels off the road");
mixer.stopAllAction(); mixer.uncacheRoot(loaded.scene);
const wheelReference = await readFile(path.join(motionDir, "wheel-face-reference-v1.png")), image = await sharp(wheelReference).metadata();
const alpha = await sharp(wheelReference).ensureAlpha().extractChannel(3).stats();
assert(alpha.channels[0].min === 0 && alpha.channels[0].max === 255, "Wheel reference requires real transparency");
const contract = { status: "art rig; preview animations only; no controller", model: `../models/${name}.glb`, source: "car-blockout-v1.gltf",
  sourceSha256: createHash("sha256").update(originalBytes).digest("hex"), units: "metres", forward: "+X", up: "+Y", right: "+Z",
  wheelbase, track, wheelRadius: 0.35, groundContactY: 0,
  placement: "car-root.y must equal road surface height; original city road top is -0.02, original previs y=0.1 needs adjustment",
  steeringPositive: "left (-Z), rotation about +Y", rollingForward: "negative rotation about +Z",
  wheels: wheels.map(({ spinNode, steerNode, ...wheel }) => wheel),
  bodyPivots: { heave: "body-heave", pitchZ: "body-pitch-Z", rollX: "body-roll-X", engine: "engine-vibration" },
  anchors: { rearAxle: "rear-axle-anchor", exhaust: "exhaust-anchor", engineAudio: "engine-audio-anchor" },
  cameras: doc.cameras.map((camera, i) => ({ name: camera.name, cameraAzimuthDegrees: i * 22.5 })),
  clips: doc.animations.map((animation) => ({ name: animation.name, ...animation.extras })),
  wheelReference: { file: "wheel-face-reference-v1.png", width: image.width, height: image.height,
    sha256: createHash("sha256").update(wheelReference).digest("hex"), alpha: [alpha.channels[0].min, alpha.channels[0].max], role: "design source; not applied as UV texture yet" },
  checks: { offlineGLTFLoader: true, clipCount: loaded.animations.length, cameraCount: loaded.cameras.length, finiteAnimationValues: true,
    sampledPreviewClips: true, innerWheelSteersMore: true, forwardRollNegativeZ: true, idleKeepsWheelsGrounded: true },
  pending: ["visual approval in 3D viewer", "final paint UVs and wheel-face crop/registration", "runtime distance-driven roll and Ackermann steering", "brake lights/audio/effect integration"] };
await writeFile(path.join(motionDir, "car-rig-v2.json"), JSON.stringify(contract, null, 2) + "\n");
console.log("PASS car v2 rig loaded offline", { nodes: doc.nodes.length, clips: loaded.animations.map((c) => c.name), cameras: loaded.cameras.length, bytes: glb.length });
