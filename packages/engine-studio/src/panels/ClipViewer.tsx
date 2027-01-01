"use client";
// Somebody from close, doing one of their movements over and over: to know which one each is. Its own canvas, apart from the game.
import { useEffect, useRef } from "react";
import { AmbientLight, AnimationMixer, CanvasTexture, Color, DirectionalLight, GridHelper, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer, type Group } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { loadSceneModel } from "@pointclick-engine/engine-renderer-r3f/advanced";

/** An arrow on the floor: where their face has to be. */
function arrow(): Mesh { const canvas = document.createElement("canvas"); canvas.width = canvas.height = 32; const g = canvas.getContext("2d")!; g.fillStyle = "#ffc857"; g.beginPath(); g.moveTo(16, 31); g.lineTo(30, 12); g.lineTo(2, 12); g.fill(); const mesh = new Mesh(new PlaneGeometry(0.22, 0.22), new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true })); mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, 0.003, 0.62); return mesh; }

interface Seen { body: Group; mixer: AnimationMixer; play(clip: string | undefined): void }
export function ClipViewer({ url, clip, turn, label }: { url: string; clip: string | undefined; turn: number; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), seen = useRef<Seen | null>(null), wanted = useRef({ clip, turn });
  useEffect(() => { wanted.current = { clip, turn }; if (seen.current) { seen.current.play(clip); seen.current.body.rotation.y = (turn * Math.PI) / 180; } }, [clip, turn]);
  useEffect(() => {
    const node = canvas.current!, scene = new Scene(), camera = new PerspectiveCamera(32, 1, 0.01, 30), renderer = new WebGLRenderer({ canvas: node, antialias: true }), sun = new DirectionalLight("#ffe9cc", 2.2), mark = arrow(), grid = new GridHelper(1.6, 8, "#35486a", "#22304a");
    scene.background = new Color("#0c1422"); sun.position.set(-1, 2, 2); scene.add(new AmbientLight("#aebfe0", 1.5), sun, grid, mark); camera.position.set(0.85, 1, 2.6); const controls = new OrbitControls(camera, node); controls.target.set(0, 0.42, 0); controls.enablePan = false; controls.minDistance = 1; controls.maxDistance = 6; controls.update();
    let gone = false, request = 0, last = performance.now();
    void loadSceneModel(url).then((model) => {
      if (gone) return; const object = model.copy() as Group, mixer = new AnimationMixer(object), body = object; body.scale.multiplyScalar(1 / (model.size[1] || 1)); body.rotation.y = (wanted.current.turn * Math.PI) / 180; scene.add(body);
      const play = (name: string | undefined) => { mixer.stopAllAction(); const found = model.clips.find((one) => one.name === name); if (found) mixer.clipAction(found).play(); }; seen.current = { body, mixer, play }; play(wanted.current.clip);
    }, () => undefined);
    const draw = (now: number) => { request = requestAnimationFrame(draw); const { clientWidth: wide, clientHeight: high } = node; if (!wide || !high) return; const size = `${wide} ${high} ${devicePixelRatio}`; if (node.dataset.size !== size) { node.dataset.size = size; renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(wide, high, false); camera.aspect = wide / high; camera.updateProjectionMatrix(); } seen.current?.mixer.update(Math.min(0.1, (now - last) / 1000)); last = now; renderer.render(scene, camera); };
    request = requestAnimationFrame(draw);
    return () => { gone = true; cancelAnimationFrame(request); seen.current?.mixer.stopAllAction(); seen.current = null; controls.dispose(); mark.geometry.dispose(); (mark.material as MeshBasicMaterial).map?.dispose(); (mark.material as MeshBasicMaterial).dispose(); grid.dispose(); renderer.dispose(); };
  }, [url]);
  return <canvas ref={canvas} className="pce-studio-person" role="img" aria-label={label} data-testid="clip-viewer" data-clip={clip ?? ""} />;
}
