// Láminas 2.5D de la cinemática urbana (fase 23): renderiza el blockout (city-block-v1.glb) con la cámara del motor
// para cada plano de `city-cinematic-shots.mjs` y escribe, por plano, el fondo, la máscara emisiva y los planos con
// sombra (columnas, farolas), más `plates.json` con lo que la escena necesita (espacio, suelo y paredes receptoras).
// Uso (desde la raíz, sin servidor): node apps/web-demo/assets-src/generated/city-cinematic-plates.mjs
// Necesita Chromium de Playwright (WebGL por software); no toca el runtime.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { ENGINE_CAMERA, FLOOR_Y, SHOTS, floorZ, sceneToPixel, shotSpace, toScene } from "./city-cinematic-shots.mjs";
import { DRESSING_HIDE, FACADES, PROPS } from "./city-cinematic-dressing.mjs";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const model = path.join(root, "apps/web-demo/assets-src/demos/city-cinematic/models/city-block-v1.glb");
const publicDir = path.join(root, "apps/web-demo/public/assets/demos/city-cinematic");
const dataFile = path.join(root, "apps/web-demo/demo-content/city-cinematic/plates.json");
/** Resolución del render: la del encuadre (las fachadas de Codex traen su propio píxel). */
const LOW = [1920, 1080];
const facadeDir = path.join(root, "apps/web-demo/assets-src/generated/raw/city-facades");
const propDir = path.join(root, "apps/web-demo/assets-src/generated/raw/city-props");
const dataUrl = (buffer) => `data:image/png;base64,${buffer.toString("base64")}`;
const textures = Object.fromEntries(await Promise.all([...new Set(FACADES.map((f) => f.texture))].map(async (name) =>
  [name, dataUrl(await readFile(path.join(facadeDir, `${name}-v1.png`)))])));
// Cada objeto recortado a su silueta: el pie es el borde de abajo de la imagen.
const props = await Promise.all(PROPS.map(async (p) => {
  const { data, info } = await sharp(path.join(propDir, p.file)).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  return { ...p, image: dataUrl(data), aspect: info.width / info.height };
}));
const asSource = (list) => list.map((d) => ({ ...d, match: d.match.source }));
// Cielo lejano (QUEUE Q-051): un telón vertical tras el borde norte de la ciudad, con la línea de tejados apoyada en
// el suelo. Es lo único con luz pintada: va en la máscara emisiva entera para que el motor lo deje tal cual.
// `tile`: metros que ocupa una copia de la imagen (se repite en x, centrada en `x`); `width`: ancho del telón.
const SKY = { file: path.join(root, "apps/web-demo/assets-src/generated/raw/city-sky/v1.png"), x: -6, tile: 55, width: 160 };
const sky = await (async () => {
  // Hasta la última fila opaca de los tejados: debajo solo hay transparencia.
  const { data, info } = await sharp(SKY.file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let bottom = 0;
  for (let y = 0; y < info.height; y++) {
    let alpha = 0;
    for (let x = 0; x < info.width; x++) alpha += data[(y * info.width + x) * 4 + 3];
    if (alpha / info.width > 200) bottom = y + 1;
  }
  const image = await sharp(SKY.file).extract({ left: 0, top: 0, width: info.width, height: bottom }).png().toBuffer();
  return { ...SKY, image: dataUrl(image), aspect: info.width / bottom };
})();

// Fachadas de la ciudad (cajas de los edificios y la pared del fondo del pórtico), para las paredes receptoras.
const BOXES = [
  { id: "corner-brick", x: [28, 40], z: [-23, -7], y: [0, 12] },
  { id: "west-brick", x: [-37, -27], z: [-23, -7], y: [0, 9] },
  { id: "south-concrete", x: [-29, -11], z: [9, 21], y: [0, 6] },
  { id: "south-corner", x: [0, 14], z: [9, 21], y: [0, 9] },
  { id: "northern-block", x: [-3, 15], z: [-33, -25], y: [0, 6] },
  { id: "north-warehouse", x: [17, 29], z: [-39, -33], y: [0, 6] },
  { id: "arcade-building", x: [-24, 4], z: [-18, -6], y: [3.6, 9.6], name: "arcade-upper" },
  { id: "arcade-building", x: [-24, 4], z: [-17.7, -17.7], y: [0, 3.6], name: "arcade-back", faces: ["south"] },
];
const FACES = {
  south: (b) => [[b.x[0], b.z[1]], [b.x[1], b.z[1]]],
  north: (b) => [[b.x[1], b.z[0]], [b.x[0], b.z[0]]],
  west: (b) => [[b.x[0], b.z[0]], [b.x[0], b.z[1]]],
  east: (b) => [[b.x[1], b.z[1]], [b.x[1], b.z[0]]],
};
const NORMALS = { south: [0, 1], north: [0, -1], west: [-1, 0], east: [1, 0] };

const round = (v, d = 4) => Math.round(v * 10 ** d) / 10 ** d;
const norm = ([px, py]) => [round(px / ENGINE_CAMERA.frame[0]), round(py / ENGINE_CAMERA.frame[1])];

/** Recorta un polígono (normalizado) al encuadre [0, 1]² (Sutherland–Hodgman). */
function clipToFrame(points) {
  const edges = [[0, 0, 1], [0, 1, -1], [1, 0, 1], [1, 1, -1]]; // [eje, límite, signo]: dentro si signo·(p − límite) ≥ 0
  let poly = points;
  for (const [axis, limit, sign] of edges) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const ina = sign * (a[axis] - limit) >= 0, inb = sign * (b[axis] - limit) >= 0;
      if (ina) out.push(a);
      if (ina !== inb) {
        const t = (limit - a[axis]) / (b[axis] - a[axis]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    poly = out;
    if (!poly.length) break;
  }
  return poly.map(([x, y]) => [round(x), round(y)]);
}
/** La línea de pie recortada a 0 ≤ x ≤ 1 (interpolando la fila en los bordes). */
function clipBase([a, b]) {
  const at = (x) => [round(x), round(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1))];
  return [a[0] < 0 ? at(0) : a, b[0] > 1 ? at(1) : b].map(([x, y]) => [x, Math.min(1, Math.max(0, y))]);
}

/** Paredes receptoras del plano: las caras que miran a la cámara, de la más cercana a la más lejana. */
function shadowWalls(shot) {
  const c = Math.cos(shot.yaw), s = Math.sin(shot.yaw);
  const walls = [];
  for (const box of BOXES) {
    if (shot.hide.includes(box.id)) continue;
    for (const face of box.faces ?? Object.keys(FACES)) {
      const [nx, nz] = NORMALS[face];
      // Normal en la escena (Ry): de cara a la cámara si apunta a +z.
      if (-nx * s + nz * c < 0.3) continue;
      const [a, b] = FACES[face](box).map(([x, z]) => [x, z]);
      const corners = [[a, box.y[0]], [b, box.y[0]], [b, box.y[1]], [a, box.y[1]]].map(([[x, z], y]) => sceneToPixel(toScene(shot, [x, y, z])));
      const [pa, pb] = [corners[0], corners[1]];
      const left = pa[0] <= pb[0] ? [pa, pb] : [pb, pa];
      const depth = toScene(shot, [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2])[2];
      // El validador pide la máscara dentro del encuadre: se recorta, y la pared que queda fuera no se escribe.
      const mask = clipToFrame(corners.map(([px, py]) => [px / ENGINE_CAMERA.frame[0], py / ENGINE_CAMERA.frame[1]]));
      const base = left.map(norm);
      if (mask.length < 3 || base[1][0] < 0 || base[0][0] > 1) continue;
      walls.push({ depth, wall: { id: `${box.name ?? box.id}-${face}`, mask, base: clipBase(base) } });
    }
  }
  return walls.sort((p, q) => q.depth - p.depth).map((w) => w.wall);
}

const page = await (await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] })).newPage();
const threeDir = path.join(root, "node_modules/three");
await page.route("http://plates.local/**", async (route) => {
  const url = new URL(route.request().url());
  if (url.pathname === "/") {
    return route.fulfill({ contentType: "text/html", body: `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><body></body>` });
  }
  if (url.pathname === "/model.glb") return route.fulfill({ contentType: "model/gltf-binary", body: await readFile(model) });
  if (url.pathname.startsWith("/three/")) {
    return route.fulfill({ contentType: "text/javascript", body: await readFile(path.join(threeDir, url.pathname.slice("/three/".length))) });
  }
  return route.fulfill({ status: 404, body: "" });
});
await page.goto("http://plates.local/");

const rendered = await page.evaluate(async ({ shots, camera, low, facades, dressingHide, textures, props, sky }) => {
  const THREE = await import("three");
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const gltf = await new GLTFLoader().loadAsync("/model.glb");
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true });
  renderer.setSize(low[0], low[1], false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const aspect = camera.frame[0] / camera.frame[1];
  const cam = new THREE.OrthographicCamera(-camera.viewHeight * aspect / 2, camera.viewHeight * aspect / 2, camera.viewHeight / 2, -camera.viewHeight / 2, -400, 400);
  // Cerca negativo: con 14° de inclinación, las filas de abajo ven suelo más cerca que la propia cámara (z > 25);
  // en ortográfica no hay perspectiva que lo impida y el motor lo cuenta como suelo.
  cam.position.set(...camera.position);
  cam.rotation.set(camera.tilt, 0, 0);
  cam.updateMatrixWorld();

  const scene = new THREE.Scene();
  const group = new THREE.Group();
  group.add(gltf.scene);
  // La cámara del motor mira casi de frente (14°): el suelo visible llega mucho más cerca que el borde del blockout
  // (z = 25). Una losa de suelo grande, como la del blockout, rellena el primer término.
  const ground = gltf.scene.getObjectByName("ground");
  if (ground) {
    const slab = ground.clone();
    slab.name = "ground-extension";
    slab.scale.set(6, 1, 6);
    slab.position.y -= 0.02;
    gltf.scene.add(slab);
  }
  scene.add(group);

  // Vestido (city-cinematic-dressing.mjs): fachadas con UV a escala de mundo, piezas sustituidas y objetos de calle.
  const loader = new THREE.TextureLoader();
  const maps = {};
  for (const [name, url] of Object.entries(textures)) {
    const t = await loader.loadAsync(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    maps[name] = t;
  }
  const hasAncestor = (o, name) => { for (let n = o.parent; n; n = n.parent) if (n.name === name) return true; return false; };
  const matches = (o, d) => new RegExp(d.match).test(o.name) && (!d.parent || hasAncestor(o, d.parent));
  const glowMaterial = (map, mode) => new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, mode: { value: mode === "warm" ? 0 : 1 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    // Valores lineales (textura sRGB): warm = escaparate cálido y claro; bright = lo casi blanco (tubos de neón).
    fragmentShader: "uniform sampler2D map; uniform float mode; varying vec2 vUv; void main() { vec4 c = texture2D(map, vUv); if (c.a < 0.5) discard;"
      + " float l = dot(c.rgb, vec3(0.299, 0.587, 0.114)); float e = mode < 0.5 ? step(0.3, l) * step(0.1, c.r - c.b) : step(0.55, l);"
      + " gl_FragColor = vec4(vec3(e), 1.0); }",
  });
  gltf.scene.updateMatrixWorld(true);
  const dressed = new Map();
  gltf.scene.traverse((o) => {
    if (dressingHide.some((d) => matches(o, d))) o.userData.dressingHidden = true;
    if (!o.isMesh) return;
    const facade = facades.find((d) => matches(o, d));
    if (!facade) return;
    // UV por cara a escala de mundo: en las verticales u a lo largo de la cara (sin espejo) y v la altura; en las
    // horizontales, el plano del suelo.
    const g = o.geometry.clone();
    const pos = g.attributes.position, nor = g.attributes.normal, uv = new Float32Array(pos.count * 2);
    const nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), p = new THREE.Vector3(), n = new THREE.Vector3();
    const [tu, tv] = facade.tile, [ou, ov] = facade.offset ?? [0, 0];
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      let u, v;
      if (Math.abs(n.y) > 0.5) { u = p.x; v = -p.z; }
      else if (Math.abs(n.x) > Math.abs(n.z)) { u = n.x > 0 ? -p.z : p.z; v = p.y; }
      else { u = n.z > 0 ? p.x : -p.x; v = p.y; }
      uv[i * 2] = (u - ou) / tu; uv[i * 2 + 1] = (v - ov) / tv;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    o.geometry = g;
    dressed.set(o, { map: maps[facade.texture], glow: facade.glow });
  });
  const propMeshes = [];
  for (const prop of props) {
    const map = await loader.loadAsync(prop.image);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(prop.height * prop.aspect, prop.height), new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide }));
    mesh.name = `prop-${prop.id}`;
    mesh.position.set(prop.foot[0], (prop.y0 ?? 0) + prop.height / 2, prop.foot[1]);
    gltf.scene.add(mesh);
    propMeshes.push(mesh);
    dressed.set(mesh, { map, glow: prop.glow, alpha: true });
  }
  // El telón del cielo: del suelo hacia arriba; la imagen con su línea de tejados a `lift` metros, debajo su fila de
  // abajo (bases oscuras) y encima la de arriba, estiradas hasta salir del encuadre.
  const skyMap = await loader.loadAsync(sky.image);
  skyMap.colorSpace = THREE.SRGBColorSpace;
  skyMap.wrapS = THREE.RepeatWrapping;
  skyMap.wrapT = THREE.ClampToEdgeWrapping;
  skyMap.magFilter = THREE.NearestFilter;
  const skyHeight = sky.tile / sky.aspect, groundY = -0.2;
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: skyMap }));
  skyMesh.name = "sky-backdrop";
  gltf.scene.add(skyMesh);
  const placeSky = ({ z, lift }) => {
    const top = lift + skyHeight * 3, h = top - groundY;
    const g = new THREE.PlaneGeometry(sky.width, h);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / sky.tile + 0.5, (groundY + h / 2 + pos.getY(i) - lift) / skyHeight);
    skyMesh.geometry.dispose();
    skyMesh.geometry = g;
    skyMesh.position.set(sky.x, groundY + h / 2, z);
    skyMesh.updateMatrixWorld();
  };
  const ambient = new THREE.HemisphereLight(0xf2f0ea, 0x8a8578, 1.6);
  const sun = new THREE.DirectionalLight(0xffffff, 1.3);
  scene.add(ambient, sun, sun.target);

  // Materiales: el iluminado neutro (Lambert con su textura y color) y el de la máscara emisiva.
  const meshes = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const src = o.material;
    if (o === skyMesh) {
      meshes.push({ o, lit: src, glow: true, black: new THREE.MeshBasicMaterial({ color: 0xffffff }) });
      return;
    }
    const dress = dressed.get(o);
    if (dress) {
      // Con fachada u objeto de calle: su textura; en la emisiva, lo que brilla de ella (o negro con su silueta).
      const lit = dress.alpha ? src : new THREE.MeshLambertMaterial({ map: dress.map });
      const black = dress.glow ? glowMaterial(dress.map, dress.glow)
        : new THREE.MeshBasicMaterial({ color: 0x000000, ...(dress.alpha ? { map: dress.map, alphaTest: 0.5, side: THREE.DoubleSide } : {}) });
      meshes.push({ o, lit, glow: Boolean(dress.glow), black });
      return;
    }
    const lit = new THREE.MeshLambertMaterial({ map: src.map ?? null, color: src.color });
    if (src.map) { src.map.magFilter = THREE.NearestFilter; src.map.minFilter = THREE.NearestFilter; src.map.generateMipmaps = false; }
    const glow = src.name === "warm-window" || src.name === "headlamp-lens";
    meshes.push({ o, lit, glow, black: new THREE.MeshBasicMaterial({ color: glow ? 0xffffff : 0x000000 }) });
  });
  const hidden = (o, names) => { for (let n = o; n; n = n.parent) if (n.userData.dressingHidden || names.some((name) => n.name === name)) return true; return false; };
  const named = (o, re) => { for (let n = o; n; n = n.parent) if (re.test(n.name)) return true; return false; };

  const up = document.createElement("canvas");
  up.width = camera.frame[0]; up.height = camera.frame[1];
  const ctx = up.getContext("2d");
  const grab = () => {
    ctx.clearRect(0, 0, up.width, up.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(renderer.domElement, 0, 0, up.width, up.height);
    return up.toDataURL("image/png");
  };

  const out = [];
  for (const shot of shots) {
    group.scale.setScalar(shot.space.scale);
    group.rotation.set(0, shot.space.yaw, 0);
    // escena = anchor + scale · Ry(yaw) · (p − origin): la posición del grupo es anchor − scale · Ry(yaw) · origin.
    const o = new THREE.Vector3(...shot.space.origin).applyEuler(new THREE.Euler(0, shot.space.yaw, 0)).multiplyScalar(shot.space.scale);
    group.position.set(shot.space.anchor[0] - o.x, shot.space.anchor[1] - o.y, shot.space.anchor[2] - o.z);
    // Los objetos de calle, de cara a la cámara del plano.
    for (const m of propMeshes) m.rotation.set(0, -shot.space.yaw, 0);
    if (shot.sky) placeSky(shot.sky);
    group.updateMatrixWorld(true);
    // El sol, por encima y a la izquierda de la cámara: las fachadas de frente quedan claras y las laterales algo más oscuras.
    sun.position.set(-20, 40, 40); sun.target.position.set(0, 0, 0);
    const passes = {};
    const show = (filter, material) => {
      for (const m of meshes) {
        m.o.visible = !hidden(m.o, shot.hide) && !named(m.o, /^car-root$/) && (m.o !== skyMesh || Boolean(shot.sky)) && filter(m);
        m.o.material = material(m);
      }
    };
    show(() => true, (m) => m.lit);
    renderer.setClearColor(0x2a3350, 1);
    renderer.render(scene, cam);
    passes.base = grab();
    show(() => true, (m) => m.black);
    renderer.setClearColor(0x000000, 1);
    renderer.render(scene, cam);
    passes.emissive = grab();
    for (const occ of [...shot.occluders, ...shot.far, ...shot.layers]) {
      const re = new RegExp(occ.match);
      show((m) => named(m.o, re), (m) => m.lit);
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, cam);
      passes[occ.id] = grab();
    }
    out.push({ id: shot.id, passes });
  }
  return out;
}, { shots: SHOTS.map((s) => ({ ...s, hide: s.hide, occluders: s.occluders.map((o) => ({ id: o.id, match: o.match.source })), far: s.far.map((o) => ({ id: o.id, match: o.match.source })), layers: (s.layers ?? []).map((o) => ({ id: o.id, match: o.match.source })), space: shotSpace(s) })),
  camera: ENGINE_CAMERA, low: LOW, facades: asSource(FACADES), dressingHide: asSource(DRESSING_HIDE), textures, props, sky });
await page.context().browser().close();

const data = { generatedBy: "city-cinematic-plates.mjs", camera: ENGINE_CAMERA, floorY: FLOOR_Y, shots: [] };
for (const { id, passes } of rendered) {
  const shot = SHOTS.find((s) => s.id === id);
  await mkdir(path.join(publicDir, id), { recursive: true });
  for (const [name, url] of Object.entries(passes)) await writeFile(path.join(publicDir, id, `${name}.png`), Buffer.from(url.split(",")[1], "base64"));
  // Suelo visible: de la fila de abajo a la más lejana que aún es suelo de la ciudad (su fondo en z = −35 o +25).
  const nearZ = floorZ(ENGINE_CAMERA.frame[1]);
  const farCity = Math.min(...[[-42, -35], [42, -35], [-42, 25], [42, 25]].map(([x, z]) => toScene(shot, [x, 0, z])[2]));
  const farZ = Math.max(floorZ(0), farCity);
  const halfWidth = (ENGINE_CAMERA.viewHeight * ENGINE_CAMERA.frame[0]) / ENGINE_CAMERA.frame[1] / 2;
  data.shots.push({
    id,
    space: shotSpace(shot),
    ground: { minX: round(-halfWidth, 3), maxX: round(halfWidth, 3), minZ: round(farZ, 3), maxZ: round(nearZ, 3), y: FLOOR_Y },
    shadowWalls: shadowWalls(shot),
    occluders: shot.occluders.map((o) => ({ id: o.id, baseZ: round(toScene(shot, [o.base[0], 0, o.base[1]])[2], 3) })),
    far: shot.far.map((o) => ({ id: o.id })),
    layers: (shot.layers ?? []).map((o) => ({ id: o.id, baseZ: round(toScene(shot, [o.base[0], 0, o.base[1]])[2], 3) })),
  });
}
await mkdir(path.dirname(dataFile), { recursive: true });
await writeFile(dataFile, JSON.stringify(data, null, 2) + "\n");
console.log("láminas:", data.shots.map((s) => `${s.id} (${s.shadowWalls.length} paredes, ${s.occluders.length} oclusores)`).join(", "));
