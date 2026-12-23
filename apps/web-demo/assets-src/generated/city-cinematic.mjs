// Offline preproduction assets only. Does not import or alter the game runtime.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { BoxGeometry, CylinderGeometry, Matrix4, Quaternion, Vector3 } from "three";
import { SHOTS, shotCamera } from "./city-cinematic-shots.mjs";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const output = path.join(root, "apps/web-demo/assets-src/demos/city-cinematic/models");
await mkdir(output, { recursive: true });
const M = { brick: 0, concrete: 1, road: 2, roof: 3, trim: 4, glass: 5, window: 6, car: 7, rubber: 8, headlamp: 9, tail: 10, marking: 11 };
const color = (rgb) => [...rgb.map((v) => v / 255), 1];

class Kit {
  constructor(name) {
    this.name = name; this.chunks = []; this.length = 0; this.cache = new Map();
    this.doc = { asset: { version: "2.0", generator: "pointclick city-cinematic.mjs v1" }, scene: 0,
      scenes: [{ name, nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [],
      images: [{ uri: "../textures/brick-albedo-v1.png" }, { uri: "../textures/concrete-albedo-v1.png" }],
      samplers: [{ magFilter: 9728, minFilter: 9728, wrapS: 10497, wrapT: 10497 }],
      textures: [{ source: 0, sampler: 0 }, { source: 1, sampler: 0 }],
      materials: [
        { name: "brick-albedo", pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.95 } },
        { name: "concrete-albedo", pbrMetallicRoughness: { baseColorTexture: { index: 1 }, metallicFactor: 0, roughnessFactor: 0.95 } },
        ...[
          ["asphalt", [43, 44, 58], 1], ["roof", [65, 66, 82], 0.95], ["metal-trim", [76, 86, 100], 0.7],
          ["dark-glass", [25, 39, 51], 0.4], ["warm-window", [216, 152, 86], 0.9], ["car-petrol-blue", [38, 67, 83], 0.7],
          ["rubber", [24, 27, 35], 1], ["headlamp-lens", [240, 224, 180], 0.4], ["tail-lens", [145, 35, 38], 0.5], ["road-marking", [169, 160, 145], 1],
        ].map(([label, rgb, roughness]) => ({ name: label, pbrMetallicRoughness: { baseColorFactor: color(rgb), metallicFactor: 0, roughnessFactor: roughness },
          ...(label === "warm-window" ? { emissiveFactor: [0.24, 0.12, 0.03] } : {}) })),
      ],
      cameras: [], extensionsUsed: ["KHR_lights_punctual"], extensions: { KHR_lights_punctual: { lights: [] } } };
  }
  node(name, translation = [0, 0, 0], parent, extra = {}) {
    const id = this.doc.nodes.length;
    this.doc.nodes.push({ name, translation, ...extra });
    if (parent === undefined) this.doc.scenes[0].nodes.push(id);
    else (this.doc.nodes[parent].children ??= []).push(id);
    return id;
  }
  attribute(array, type, componentType, target, minMax = false) {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const pad = (4 - this.length % 4) % 4;
    if (pad) { this.chunks.push(Buffer.alloc(pad)); this.length += pad; }
    const bufferView = this.doc.bufferViews.length;
    this.doc.bufferViews.push({ buffer: 0, byteOffset: this.length, byteLength: bytes.length, target });
    this.chunks.push(bytes); this.length += bytes.length;
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3 }[type];
    const accessor = { bufferView, componentType, count: array.length / size, type };
    if (minMax) {
      accessor.min = Array(size).fill(Infinity); accessor.max = Array(size).fill(-Infinity);
      for (let i = 0; i < array.length; i++) {
        assert(Number.isFinite(array[i]));
        accessor.min[i % size] = Math.min(accessor.min[i % size], array[i]);
        accessor.max[i % size] = Math.max(accessor.max[i % size], array[i]);
      }
    }
    this.doc.accessors.push(accessor); return this.doc.accessors.length - 1;
  }
  mesh(key, geometry, material) {
    if (this.cache.has(key)) { geometry.dispose(); return this.cache.get(key); }
    const position = geometry.getAttribute("position"), normal = geometry.getAttribute("normal"), uv = geometry.getAttribute("uv");
    const mesh = { name: key, primitives: [{ attributes: {
      POSITION: this.attribute(position.array, "VEC3", 5126, 34962, true),
      NORMAL: this.attribute(normal.array, "VEC3", 5126, 34962), TEXCOORD_0: this.attribute(uv.array, "VEC2", 5126, 34962),
    }, indices: this.attribute(geometry.index.array, "SCALAR", geometry.index.array instanceof Uint32Array ? 5125 : 5123, 34963), material }] };
    assert(Math.max(...geometry.index.array) < position.count);
    for (let i = 0; i < normal.count; i++) assert(Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < 1e-5);
    const id = this.doc.meshes.length; this.doc.meshes.push(mesh); this.cache.set(key, id); geometry.dispose(); return id;
  }
  box(name, dimensions, position, material, parent, shadow = true) {
    const geometry = new BoxGeometry(...dimensions), uv = geometry.getAttribute("uv");
    if (material === M.brick || material === M.concrete) {
      const [w, h, d] = dimensions, spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let face = 0; face < 6; face++) for (let vertex = face * 4; vertex < face * 4 + 4; vertex++) {
        uv.setXY(vertex, uv.getX(vertex) * spans[face][0] / 2.4, uv.getY(vertex) * spans[face][1] / 2.4);
      }
    }
    return this.node(name, position, parent, { mesh: this.mesh(`box:${dimensions}:${material}`, geometry, material),
      extras: { render: { castShadow: shadow, receiveShadow: true } } });
  }
  cylinder(name, radius, height, position, material, parent, wheel = false) {
    const geometry = new CylinderGeometry(radius, radius, height, 12);
    const id = this.node(name, position, parent, { mesh: this.mesh(`cylinder:${radius}:${height}:${material}`, geometry, material),
      extras: { render: { castShadow: true, receiveShadow: true } } });
    if (wheel) this.doc.nodes[id].rotation = [Math.SQRT1_2, 0, 0, Math.SQRT1_2];
    return id;
  }
  shotCamera(name, { position, rotation, xmag, ymag }) {
    const index = this.doc.cameras.length;
    this.doc.cameras.push({ name, type: "orthographic", orthographic: { xmag, ymag, znear: 0.1, zfar: 400 } });
    this.node(name, position, undefined, { camera: index, rotation });
  }
  camera(name, position, target, xmag, ymag, up = [0, 1, 0]) {
    const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(...position), new Vector3(...target), new Vector3(...up))).toArray();
    const index = this.doc.cameras.length;
    this.doc.cameras.push({ name, type: "orthographic", orthographic: { xmag, ymag, znear: 0.1, zfar: 200 } });
    this.node(name, position, undefined, { camera: index, rotation });
  }
  async save() {
    const materialIds = [...new Set(this.doc.meshes.flatMap((m) => m.primitives.map((p) => p.material)))];
    this.doc.materials = materialIds.map((id) => this.doc.materials[id]);
    for (const mesh of this.doc.meshes) for (const p of mesh.primitives) p.material = materialIds.indexOf(p.material);
    if (!this.doc.materials.some((m) => m.pbrMetallicRoughness.baseColorTexture)) {
      delete this.doc.images; delete this.doc.textures; delete this.doc.samplers;
    }
    if (!this.doc.cameras.length) delete this.doc.cameras;
    const bin = Buffer.concat(this.chunks); assert.equal(bin.length, this.length);
    this.doc.buffers = [{ uri: `${this.name}.bin`, byteLength: bin.length }];
    for (const view of this.doc.bufferViews) assert(view.byteOffset + view.byteLength <= bin.length && view.byteOffset % 4 === 0);
    for (const image of this.doc.images ?? []) await readFile(path.resolve(output, image.uri));
    for (const node of this.doc.nodes) for (const child of node.children ?? []) assert(child >= 0 && child < this.doc.nodes.length);
    await writeFile(path.join(output, `${this.name}.bin`), bin);
    await writeFile(path.join(output, `${this.name}.gltf`), JSON.stringify(this.doc, null, 2) + "\n");
    // Portable GLB embeds the selected images; the readable glTF remains alongside it.
    const portable = structuredClone(this.doc), parts = [bin]; let length = bin.length;
    for (const image of portable.images ?? []) {
      const padding = (4 - length % 4) % 4; if (padding) { parts.push(Buffer.alloc(padding)); length += padding; }
      const bytes = await readFile(path.resolve(output, image.uri));
      image.bufferView = portable.bufferViews.length; image.mimeType = "image/png"; delete image.uri;
      portable.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length }); parts.push(bytes); length += bytes.length;
    }
    const padding = (4 - length % 4) % 4; if (padding) { parts.push(Buffer.alloc(padding)); length += padding; }
    portable.buffers = [{ byteLength: length }];
    const json = Buffer.from(JSON.stringify(portable)), jsonPadding = (4 - json.length % 4) % 4;
    const jsonChunk = Buffer.concat([json, Buffer.alloc(jsonPadding, 32)]), binary = Buffer.concat(parts);
    const header = Buffer.alloc(20); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
    header.writeUInt32LE(28 + jsonChunk.length + binary.length, 8); header.writeUInt32LE(jsonChunk.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
    const binHeader = Buffer.alloc(8); binHeader.writeUInt32LE(binary.length, 0); binHeader.writeUInt32LE(0x004e4942, 4);
    const glb = Buffer.concat([header, jsonChunk, binHeader, binary]); assert.equal(glb.readUInt32LE(8), glb.length);
    assert.equal(JSON.stringify(JSON.parse(glb.subarray(20, 20 + jsonChunk.length).toString())), json.toString());
    await writeFile(path.join(output, `${this.name}.glb`), glb);
    return { file: `${this.name}.gltf`, portable: `${this.name}.glb`, nodes: this.doc.nodes.length, sharedMeshes: this.doc.meshes.length,
      cameras: this.doc.cameras?.length ?? 0, lights: this.doc.extensions.KHR_lights_punctual.lights.length, geometryBytes: bin.length, portableBytes: glb.length };
  }
}

function car(kit, position) {
  const root = kit.node("car-root", position, undefined, { extras: { forward: "+X", units: "metres", purpose: "blockout; match turnaround during art pass" } });
  kit.box("car-body", [4.2, 0.65, 1.8], [0, 0.7, 0], M.car, root);
  kit.box("car-cabin", [2.2, 0.7, 1.55], [-0.35, 1.3, 0], M.car, root);
  for (const side of [-1, 1]) {
    kit.box(`side-window-${side}`, [1.85, 0.45, 0.025], [-0.35, 1.32, side * 0.79], M.glass, root);
    for (const x of [-1.25, 1.25]) kit.cylinder(`wheel-${x}-${side}`, 0.35, 0.22, [x, 0.35, side * 0.9], M.rubber, root, true);
    kit.box(`headlamp-lens-${side}`, [0.035, 0.22, 0.38], [2.12, 0.75, side * 0.55], M.headlamp, root, false);
    kit.box(`tail-lens-${side}`, [0.035, 0.2, 0.3], [-2.12, 0.75, side * 0.6], M.tail, root, false);
    const light = kit.doc.extensions.KHR_lights_punctual.lights.length;
    kit.doc.extensions.KHR_lights_punctual.lights.push({ name: `headlight-${side}`, type: "spot", color: [1, 0.9, 0.72], intensity: 80, range: 24,
      spot: { innerConeAngle: 0.2, outerConeAngle: 0.48 } });
    const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2).toArray();
    kit.node(`headlight-${side}`, [2.16, 0.75, side * 0.55], root, { rotation, extensions: { KHR_lights_punctual: { light } },
      extras: { render: { castShadow: true, shadowMapSize: 1024, target: "forward; tune pitch in runtime" } } });
  }
  kit.box("windscreen", [0.025, 0.48, 1.35], [0.77, 1.32, 0], M.glass, root);
  kit.box("rear-window", [0.025, 0.45, 1.3], [-1.47, 1.32, 0], M.glass, root);
  return root;
}
function building(kit, name, x, z, width, depth, floors, material) {
  const root = kit.node(name, [x, 0, z], undefined, { extras: { module: "box-building", floors } }), height = floors * 3;
  kit.box("body", [width, height, depth], [0, height / 2, 0], material, root);
  kit.box("roof-cap", [width + 0.3, 0.35, depth + 0.3], [0, height + 0.15, 0], M.roof, root);
  kit.box("roof-service", [1.5, 0.8, 1.5], [width / 4, height + 0.7, 0], M.trim, root);
  for (let floor = 0; floor < floors; floor++) for (let column = 0; column < Math.floor(width / 2.5); column++) {
    const px = -width / 2 + 1.3 + column * 2.5, py = 1.7 + floor * 3;
    for (const side of [-1, 1]) kit.box(`window-${floor}-${column}-${side}`, [1.1, 1.45, 0.06], [px, py, side * (depth / 2 + 0.04)],
      (floor + column) % 3 === 0 ? M.window : M.glass, root, false);
  }
  return root;
}

const city = new Kit("city-block-v1");
city.box("ground", [84, 0.2, 60], [0, -0.3, -5], M.concrete, undefined, false);
city.box("road-west", [58, 0.12, 8], [-11, -0.08, 0], M.road, undefined, false);
city.box("road-east", [14, 0.12, 8], [33, -0.08, 0], M.road, undefined, false);
city.box("cross-road", [8, 0.12, 50], [22, -0.08, -5], M.road, undefined, false);
for (const z of [-5.5, 5.5]) {
  city.box(`sidewalk-west-${z}`, [58, 0.22, 3], [-11, 0, z], M.concrete, undefined, false);
  city.box(`sidewalk-east-${z}`, [14, 0.22, 3], [33, 0, z], M.concrete, undefined, false);
}
for (let x = -37; x < 17; x += 5) city.box(`lane-${x}`, [2.5, 0.015, 0.12], [x, -0.005, 0], M.marking, undefined, false);
for (const x of [16.5, 27.5]) city.box(`cross-sidewalk-${x}`, [3, 0.22, 24], [x, 0, -18], M.concrete, undefined, false);
const arcade = city.node("arcade-building", [-10, 0, -12], undefined, { extras: { module: "open-colonnade", shadowTest: "moving headlight gaps" } });
city.box("upper-floors", [28, 6, 12], [0, 6.6, 0], M.concrete, arcade);
city.box("back-wall", [28, 3.6, 0.3], [0, 1.8, -5.85], M.brick, arcade);
city.box("roof-cap", [28.3, 0.35, 12.3], [0, 9.75, 0], M.roof, arcade);
for (let x = -12; x <= 12; x += 4) {
  city.box(`column-${x}`, [0.8, 3.2, 0.8], [x, 1.7, 5.1], M.concrete, arcade);
  city.box(`column-base-${x}`, [1.1, 0.3, 1.1], [x, 0.25, 5.1], M.concrete, arcade);
  city.box(`column-cap-${x}`, [1.15, 0.3, 1.15], [x, 3.4, 5.1], M.concrete, arcade);
  for (const y of [5, 8]) city.box(`arcade-window-${x}-${y}`, [1.5, 1.5, 0.08], [x, y, 6.05], M.window, arcade, false);
}
building(city, "corner-brick", 34, -15, 12, 16, 4, M.brick);
building(city, "west-brick", -32, -15, 10, 16, 3, M.brick);
building(city, "south-concrete", -20, 15, 18, 12, 2, M.concrete);
building(city, "south-corner", 7, 15, 14, 12, 3, M.brick);
building(city, "northern-block", 6, -29, 18, 8, 2, M.brick);
// Pórtico de primer término (2.5D, owner 2026-12-22): columnas en la acera sur, entre la cámara y la calzada, con
// una viga encima. El coche pasa por detrás y sus faros las recortan en sombra sobre la acera.
const front = city.node("front-colonnade", [0, 0, 6.3], undefined, { extras: { module: "foreground-colonnade", plane: "front-columns" } });
for (let x = -26; x <= 14; x += 4) {
  city.box(`front-column-${x}`, [0.7, 4.2, 0.7], [x, 2.21, 0], M.concrete, front);
  city.box(`front-column-base-${x}`, [0.95, 0.3, 0.95], [x, 0.26, 0], M.concrete, front);
}
city.box("front-beam", [41.4, 0.55, 0.85], [-6, 4.55, 0], M.concrete, front);
// Quiosco en la acera sur, delante de la calzada: otro plano que el coche cruza por detrás.
const kiosk = city.node("kiosk", [-12, 0, 5.4], undefined, { extras: { module: "kiosk", plane: "kiosk" } });
city.box("kiosk-body", [3.2, 2.5, 2.2], [0, 1.36, 0], M.trim, kiosk);
city.box("kiosk-roof", [3.8, 0.25, 2.8], [0, 2.75, 0], M.roof, kiosk);
city.box("kiosk-awning", [3.6, 0.12, 0.9], [0, 2.3, -1.45], M.tail, kiosk);
city.box("kiosk-window", [2.4, 1.0, 0.05], [0, 1.55, -1.12], M.window, kiosk, false);
// Almacén al fondo de la transversal: donde acaban los faros tras el giro.
building(city, "north-warehouse", 23, -36, 12, 6, 2, M.brick);
city.box("warehouse-door", [4, 3.2, 0.1], [23, 1.6, -32.95], M.trim, undefined, false);
for (const x of [-30, -6, 14]) {
  city.cylinder(`lamp-post-${x}`, 0.08, 4, [x, 2, -4.7], M.trim);
  city.box(`lamp-head-${x}`, [0.45, 0.22, 0.7], [x, 4.1, -4.45], M.window, undefined, false);
}
car(city, [-30, 0.1, -1.6]);
// Las cámaras son los planos 2.5D (city-cinematic-shots.mjs): la cámara del motor llevada a la ciudad. Sustituyen a
// las de la v1 (la del pórtico quedaba detrás de los edificios del sur y no había cámara para la esquina).
for (const shot of SHOTS) city.shotCamera(`shot-${shot.id}`, shotCamera(shot));
const carKit = new Kit("car-blockout-v1"); car(carKit, [0, 0, 0]);
const summary = [await city.save(), await carKit.save()];
await writeFile(path.join(output, "build-manifest.json"), JSON.stringify({ units: "metres", up: "+Y", carForward: "+X", status: "preproduction; runtime integration pending", models: summary }, null, 2) + "\n");
console.log("PASS glTF buffers, indices, normals, texture references and node references", summary);
