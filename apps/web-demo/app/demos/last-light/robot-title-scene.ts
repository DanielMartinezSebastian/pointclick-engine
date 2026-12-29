import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const PROGRAM = [{ name: "Idle", seconds: 5 }, { name: "Wave", seconds: 1.6 }, { name: "Idle", seconds: 7 }, { name: "Yes", seconds: 1.2 }, { name: "Idle", seconds: 6 }, { name: "ThumbsUp", seconds: 1.6 }];
const LENGTH = PROGRAM.reduce((sum, entry) => sum + entry.seconds, 0);
export interface TitleRobotScene { setStill(still: boolean): void; dispose(): void }

function disposeModel(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose()); textures.forEach((t) => t.dispose());
}

/** Local GLB, real skinned animation and lighting; allocated only while the title is visible. */
export async function createTitleRobot(canvas: HTMLCanvasElement, initialStill: boolean, signal: AbortSignal): Promise<TitleRobotScene> {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "low-power" });
  renderer.setClearColor(0, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1.25, 1.25, 1.25, -1.25, .01, 30);
  camera.position.set(0, 1.7, 6); camera.lookAt(0, 1.5, 0); camera.rotateZ(THREE.MathUtils.degToRad(-5));
  const key = new THREE.DirectionalLight("#ffbe6a", 2.6); key.position.set(-4, 5, 3); key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1, near: .1, far: 15 });
  key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = .018; key.shadow.bias = -.0002;
  const rim = new THREE.DirectionalLight("#3d78b4", 1.9); rim.position.set(4, 2.5, -3);
  const fill = new THREE.DirectionalLight("#244a6e", .7); fill.position.set(2, 1.5, 4);
  scene.add(key, rim, fill, new THREE.HemisphereLight("#2a4f78", "#0a1624", .6));
  let model: THREE.Object3D | null = null, mixer: THREE.AnimationMixer | null = null;
  let observer: ResizeObserver | null = null, request = 0, dead = false, paused = initialStill, time = 0, last = 0;
  let current = -1, action: THREE.AnimationAction | null = null, older: THREE.AnimationAction | null = null;
  const dispose = () => {
    if (dead) return; dead = true; cancelAnimationFrame(request); observer?.disconnect();
    if (mixer) { mixer.stopAllAction(); mixer.uncacheRoot(mixer.getRoot()); }
    if (model) disposeModel(model);
    key.dispose(); rim.dispose(); fill.dispose(); renderer.dispose(); renderer.forceContextLoss();
  };
  try {
    const response = await fetch("/assets/lab/pixel-character/RobotExpressive.glb", { signal });
    if (!response.ok) throw new Error("RobotExpressive could not be loaded");
    const data = await response.arrayBuffer(), gltf = await new GLTFLoader().parseAsync(data, "");
    model = gltf.scene;
    if (signal.aborted) { dispose(); throw new DOMException("Aborted", "AbortError"); }
    const bounds = new THREE.Box3().setFromObject(model), size = bounds.getSize(new THREE.Vector3()), centre = bounds.getCenter(new THREE.Vector3());
    model.position.set(-centre.x, -bounds.min.y, -centre.z);
    const body = new THREE.Group(); body.scale.setScalar(2.6 / size.y); body.rotation.y = THREE.MathUtils.degToRad(20); body.add(model); scene.add(body);
    // Three flat bands, like the pixel art around it: no soft gradients on the metal.
    const steps = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat); steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
    const flat = new Map<THREE.Material, THREE.MeshToonMaterial>();
    model.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = node.receiveShadow = true;
      const swap = (material: THREE.Material) => {
        if (!(material instanceof THREE.MeshStandardMaterial)) return material;
        let toon = flat.get(material);
        if (!toon) { toon = new THREE.MeshToonMaterial({ color: material.color.clone().offsetHSL(0, -.08, -.015), gradientMap: steps, emissive: material.emissive.clone(), emissiveIntensity: material.emissiveIntensity }); flat.set(material, toon); material.dispose(); }
        return toon;
      };
      node.material = Array.isArray(node.material) ? node.material.map(swap) : swap(node.material);
    });
    mixer = new THREE.AnimationMixer(model);
    const clips = new Map(gltf.animations.map((clip) => [clip.name, clip]));
    for (const entry of PROGRAM) if (!clips.has(entry.name)) throw new Error(`Missing ${entry.name}`);
    const select = () => {
      let at = time % LENGTH, index = 0;
      while (index < PROGRAM.length - 1 && at >= PROGRAM[index].seconds) { at -= PROGRAM[index].seconds; index++; }
      if (index === current) return;
      current = index; const entry = PROGRAM[index], clip = clips.get(entry.name)!;
      if (older && older !== action) older.stop();
      const next = mixer!.clipAction(clip);
      next.reset().setEffectiveWeight(1).setEffectiveTimeScale(entry.name === "Idle" ? 1 : clip.duration / entry.seconds);
      next.setLoop(entry.name === "Idle" ? THREE.LoopRepeat : THREE.LoopOnce, entry.name === "Idle" ? Infinity : 1);
      next.clampWhenFinished = entry.name !== "Idle"; next.play();
      if (action && action !== next) action.crossFadeTo(next, .25, false);
      older = action; action = next; canvas.dataset.gesture = entry.name;
    };
    const render = () => {
      if (dead) return;
      renderer.render(scene, camera); canvas.dataset.renderer = "webgl"; canvas.dataset.ready = "true";
      canvas.dataset.frame = paused ? "0" : String(Math.floor(time * 60));
    };
    const resize = () => {
      // The sea is drawn 448 pixels across the page; the robot gets pixels of the same size.
      const shown = canvas.getBoundingClientRect().width, page = canvas.closest("main")?.getBoundingClientRect().width || window.innerWidth, width = Math.max(1, Math.round(shown / Math.max(1, page / 448)));
      renderer.setPixelRatio(1); renderer.setSize(width, width, false); render();
    };
    const tick = (now: number) => {
      request = 0; if (dead || paused) return;
      const delta = last && !document.hidden ? Math.min(.05, (now - last) / 1000) : 0; last = now;
      if (!document.hidden) { time += delta; select(); mixer!.update(delta); render(); }
      request = requestAnimationFrame(tick);
    };
    select(); mixer.update(0); observer = new ResizeObserver(resize); observer.observe(canvas); resize();
    if (!paused) request = requestAnimationFrame(tick);
    return { dispose, setStill(still) {
      if (dead) return;
      paused = still; last = 0; cancelAnimationFrame(request); request = 0;
      render(); if (!paused) request = requestAnimationFrame(tick);
    } };
  } catch (error) { dispose(); throw error; }
}
