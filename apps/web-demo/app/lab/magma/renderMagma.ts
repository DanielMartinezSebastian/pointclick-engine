import * as THREE from "three";
import { evaluateLight } from "@pointclick-engine/engine-core/advanced";
import { background, emittedLights, glyphPosition, glyphs, mask, nearestRiver } from "../../../lab-content/magma/model";

export type Settings = { flow: number; density: number; speed: number; light: number; actor: number };
const vertex = `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const flowFragment = `uniform sampler2D image; uniform sampler2D flowMap; uniform sampler2D cutout;
  uniform float time; uniform float speed; varying vec2 vUv;
  void main(){vec4 f=texture2D(flowMap,vUv); vec2 dir=f.rg*2.-1.;
    vec3 source=texture2D(image,vUv).rgb;
    f.b*=smoothstep(.2,.6,source.r-source.b)*smoothstep(.18,.6,source.g);
    float phase=fract(time*speed*.12); float other=fract(phase+.5);
    vec3 a=texture2D(image,clamp(vUv-dir*phase*.045*f.b,.001,.999)).rgb;
    vec3 b=texture2D(image,clamp(vUv-dir*other*.045*f.b,.001,.999)).rgb;
    vec3 color=mix(a,b,abs(phase-.5)*2.);
    color*=.85+f.b*(.25+.12*sin(time*1.7));
    gl_FragColor=vec4(color,texture2D(cutout,vUv).a);
  }`;
const glyphVertex = `attribute float cell; attribute float brightness; varying vec2 vUv; varying float glow;
  void main(){vUv=vec2((uv.x+cell)/17.,uv.y);glow=brightness;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`;
const glyphFragment = `uniform sampler2D atlas; uniform sampler2D cutout; varying vec2 vUv; varying float glow;
  void main(){vec4 c=texture2D(atlas,vUv);gl_FragColor=vec4(vec3(1.,.79,.25)*glow,c.a);}`;

function canvasTexture(draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas"); canvas.width = 1920; canvas.height = 1080;
  const ctx = canvas.getContext("2d")!; draw(ctx);
  return new THREE.CanvasTexture(canvas);
}
function polygon(ctx: CanvasRenderingContext2D) {
  ctx.beginPath(); mask.forEach((p, i) => i ? ctx.lineTo(p.x * 1920, p.y * 1080) : ctx.moveTo(p.x * 1920, p.y * 1080)); ctx.closePath();
}
/** Local render of the prototype; without state or changes in the shared renderer. */
export async function renderMagma(host: HTMLDivElement, settings: { current: Settings }, signal: AbortSignal) {
  const loader = new THREE.TextureLoader();
  const textures = await Promise.all([loader.loadAsync(background), loader.loadAsync("/assets/sprites/david/david_idle.png")]);
  if (signal.aborted) { textures.forEach((t) => t.dispose()); return () => {}; }
  const [image, david] = textures;
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 1, 0, .1, 20); camera.position.z = 10;
  const plane = new THREE.PlaneGeometry(1, 1);
  const materials: THREE.Material[] = [];
  const mesh = (material: THREE.Material, z: number) => {
    materials.push(material); const m = new THREE.Mesh(plane, material); m.position.set(.5, .5, z); scene.add(m); return m;
  };
  const cutout = canvasTexture((ctx) => { polygon(ctx); ctx.fillStyle = "white"; ctx.fill(); });
  const plate = canvasTexture((ctx) => {
    ctx.drawImage(image.image, 0, 0, 1920, 1080); ctx.globalCompositeOperation = "destination-out"; polygon(ctx); ctx.fill();
  });
  const edge = canvasTexture((ctx) => {
    polygon(ctx); ctx.strokeStyle = "#ff7b26"; ctx.lineWidth = 5; ctx.shadowColor = "#ff8b23"; ctx.shadowBlur = 28; ctx.stroke();
  });
  const size = 192, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const f = nearestRiver({ x: x / size, y: 1 - y / size }), i = (y * size + x) * 4;
    pixels[i] = (f.tangent.x * .5 + .5) * 255; pixels[i + 1] = (-f.tangent.y * .5 + .5) * 255;
    pixels[i + 2] = Math.max(0, 1 - f.distance / Math.max(.001, f.width * .7)) * 255; pixels[i + 3] = 255;
  }
  const flowMap = new THREE.DataTexture(pixels, size, size); flowMap.needsUpdate = true;
  const flow = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: flowFragment, transparent: true,
    uniforms: { image: { value: image }, cutout: { value: cutout }, flowMap: { value: flowMap }, time: { value: 0 }, speed: { value: 1 } } });
  mesh(flow, 0);
  const atlasCanvas = document.createElement("canvas"); atlasCanvas.width = 64 * glyphs.length; atlasCanvas.height = 64;
  const ctx = atlasCanvas.getContext("2d")!; ctx.font = "bold 42px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff"; glyphs.forEach((g, i) => ctx.fillText(g, i * 64 + 32, 32));
  const atlas = new THREE.CanvasTexture(atlasCanvas);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const cells = new Float32Array(180), brightness = new Float32Array(180);
  for (let i = 0; i < 180; i++) { const p = glyphPosition(i, 0); cells[i] = p.glyph; brightness[i] = p.brightness; }
  geometry.setAttribute("cell", new THREE.InstancedBufferAttribute(cells, 1));
  geometry.setAttribute("brightness", new THREE.InstancedBufferAttribute(brightness, 1));
  const glyphMaterial = new THREE.ShaderMaterial({ vertexShader: glyphVertex, fragmentShader: glyphFragment, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { atlas: { value: atlas }, cutout: { value: cutout } } });
  materials.push(glyphMaterial);
  const instances = new THREE.InstancedMesh(geometry, glyphMaterial, 180); instances.frustumCulled = false; instances.position.z = .1; scene.add(instances);
  mesh(new THREE.MeshBasicMaterial({ map: plate, transparent: true, color: new THREE.Color(.6, .6, .6) }), .2);
  const rimMaterial = new THREE.MeshBasicMaterial({ map: edge, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .4 });
  mesh(rimMaterial, .3);
  const actorMaterial = new THREE.MeshBasicMaterial({ map: david, transparent: true });
  const actor = mesh(actorMaterial, .4); actor.scale.set(.052, .26, 1);
  const dummy = new THREE.Object3D();
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  let time = 0, previous = performance.now(), frame = 0, dirty = true;
  let lastSettings: Settings | undefined, lastReduced = false;
  const resize = new ResizeObserver(() => { renderer.setSize(host.clientWidth, host.clientHeight); dirty = true; }); resize.observe(host);
  renderer.setSize(host.clientWidth, host.clientHeight);
  const draw = (now: number) => {
    const s = settings.current;
    // At rest it only paints again when a control, the size or the preference change.
    if (media.matches && lastReduced && s === lastSettings && !dirty) {
      previous = now; frame = requestAnimationFrame(draw); return;
    }
    if (!media.matches) time += Math.min(100, now - previous); previous = now;
    const t = media.matches ? 0 : time;
    flow.uniforms.time.value = t / 1000; flow.uniforms.speed.value = s.flow;
    instances.count = s.density;
    for (let i = 0; i < s.density; i++) {
      const p = glyphPosition(i, t, s.speed, .85 / Math.max(1, s.density));
      dummy.position.set(p.x, 1 - p.y, 0); dummy.scale.set(p.scale * .58, p.scale, 1);
      dummy.rotation.z = Math.atan2(-p.tangent.y, p.tangent.x) * .15;
      dummy.updateMatrix(); instances.setMatrixAt(i, dummy.matrix);
    }
    instances.instanceMatrix.needsUpdate = true;
    const sample = evaluateLight(emittedLights(t, s.light), [s.actor * 10, 4, 0], { color: "#8795ba", intensity: .08 });
    actorMaterial.color.setRGB(...sample.color.map((c) => c * (.12 + sample.intensity * .88)) as [number, number, number]);
    actor.position.set(s.actor, .47, .4);
    rimMaterial.opacity = s.light * (.35 + .05 * Math.sin(t / 800));
    renderer.render(scene, camera);
    lastSettings = s; lastReduced = media.matches; dirty = false;
    host.dataset.ready = "true"; host.dataset.reduced = String(media.matches); host.dataset.light = sample.intensity.toFixed(4);
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame); resize.disconnect(); renderer.dispose(); renderer.domElement.remove();
    plane.dispose(); geometry.dispose(); materials.forEach((m) => m.dispose());
    [...textures, plate, cutout, edge, flowMap, atlas].forEach((t) => t.dispose());
  };
}
