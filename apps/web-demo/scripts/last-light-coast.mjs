// A coast for "The Last Light", put together with the loose stones of a scanned model: it takes them apart, and places each one as many times as wanted, bigger, smaller, turned or
// sunk. What comes out is another GLB, for the lab to draw it. Pure: a file in, a file out.

const COMPONENTS = { 5121: [1, "readUInt8"], 5123: [2, "readUInt16LE"], 5125: [4, "readUInt32LE"], 5126: [4, "readFloatLE"] };

export function readGlb(data) {
  const length = data.readUInt32LE(12), json = JSON.parse(data.subarray(20, 20 + length));
  return { json, bin: data.subarray(20 + length + 8) };
}
export function writeGlb(json, bin) {
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
  const body = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]), head = Buffer.alloc(20), middle = Buffer.alloc(8);
  head.write("glTF", 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + body.length, 8); head.writeUInt32LE(text.length, 12); head.write("JSON", 16);
  middle.writeUInt32LE(body.length, 0); middle.write("BIN\0", 4);
  return Buffer.concat([head, text, middle, body]);
}
function values({ json, bin }, index, width) {
  const accessor = json.accessors[index], view = json.bufferViews[accessor.bufferView], [size, read] = COMPONENTS[accessor.componentType], stride = view.byteStride ?? size * width, from = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  return Array.from({ length: accessor.count }, (_, i) => Array.from({ length: width }, (_, k) => bin[read](from + i * stride + k * size)));
}

/** The pieces of the first mesh that do not touch each other, the biggest first: which triangles each one has, and the box it takes, in the axes of the mesh. */
export function stones(glb) {
  const [{ attributes, indices }] = glb.json.meshes[0].primitives, points = values(glb, attributes.POSITION, 3), order = values(glb, indices, 1).flat(), at = new Map(), parent = points.map((_, i) => i);
  const root = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; }, join = (a, b) => { parent[root(a)] = root(b); };
  // The same point is there once for each piece of texture.
  points.forEach((p, i) => { const key = p.map((v) => v.toFixed(4)).join(); if (at.has(key)) join(i, at.get(key)); else at.set(key, i); });
  for (let i = 0; i < order.length; i += 3) { join(order[i], order[i + 1]); join(order[i], order[i + 2]); }
  const groups = new Map(); for (let i = 0; i < order.length; i += 3) { const r = root(order[i]); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(order[i], order[i + 1], order[i + 2]); }
  return [...groups.values()].sort((a, b) => b.length - a.length).filter((g) => g.length > 150).map((order) => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (const i of order) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], points[i][k]); max[k] = Math.max(max[k], points[i][k]); }
    return { order, min, max };
  });
}

/**
 * `places`: { stone, x, z, tall, wide = 1, turn = 0, sunk = 0 }: which one, where its foot goes, how tall it is, how much wider than it was, how much it is turned (degrees) and
 * what part of it is under the water. `up` is the axis of the mesh that looks up, and `sign` which way.
 */
export function coast(data, places, { up = 2, sign = 1 } = {}) {
  const glb = readGlb(data), all = stones(glb), { json } = glb, [primitive] = json.meshes[0].primitives, chunks = [glb.bin]; let end = glb.bin.length;
  const meshOf = new Map(), mesh = (n) => {
    if (meshOf.has(n)) return meshOf.get(n);
    const order = Buffer.from(new Uint32Array(all[n].order).buffer), pad = (4 - (end % 4)) % 4; chunks.push(Buffer.alloc(pad), order); end += pad;
    json.bufferViews.push({ buffer: 0, byteOffset: end, byteLength: order.length }); end += order.length;
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType: 5125, count: all[n].order.length, type: "SCALAR" });
    json.meshes.push({ name: `stone-${n}`, primitives: [{ ...primitive, indices: json.accessors.length - 1 }] }); meshOf.set(n, json.meshes.length - 1); return json.meshes.length - 1;
  };
  const nodes = [], roots = [], add = (node) => nodes.push(node) - 1, half = Math.SQRT1_2;
  for (const { stone, x, z, tall, wide = 1, turn = 0, sunk = 0 } of places) {
    const { min, max } = all[stone], size = tall / (max[up] - min[up]), centre = min.map((v, k) => -(v + max[k]) / 2); centre[up] = sign > 0 ? -min[up] : -max[up];
    // To its own centre, standing; and then turned, in its size and in its place.
    const loose = add({ mesh: mesh(stone), translation: centre }), standing = add({ children: [loose], ...(up === 2 ? { rotation: [sign > 0 ? -half : half, 0, 0, half] } : sign < 0 ? { rotation: [1, 0, 0, 0] } : {}) }), angle = (turn * Math.PI) / 360;
    const turned = add({ children: [standing], rotation: [0, Math.sin(angle), 0, Math.cos(angle)] });
    roots.push(add({ children: [turned], scale: [size * wide, size, size * wide], translation: [x, -tall * sunk, z] }));
  }
  json.nodes = nodes; json.scenes = [{ nodes: roots }]; json.scene = 0; const bin = Buffer.concat(chunks); json.buffers[0].byteLength = bin.length; delete json.animations; delete json.skins;
  return writeGlb(json, bin);
}
