"use client";

import { Suspense, useCallback, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Mesh, Raycaster, Vector2, Vector3, type Intersection, type MeshBasicMaterial, type ShaderMaterial, type Texture } from "three";
import { getGameRuntime, useSceneStore, type NpcFacing } from "@pointclick-engine/engine-core";
import { aperture, coverage, fadeVisibility, flareStrength, frameVisibility, ghosts, handPose, textureAlpha, transmission, type Quality } from "../../../lab-content/flashlight/model";
import { DEPTH, fixedSource, PANEL, type Settings, type Source } from "../../../lab-content/flashlight/scene";
import HandheldSprite, { type Attachment } from "./HandheldSprite";
import ConeShadows from "./ConeShadows";
import DustVolume, { type DustSample } from "./DustVolume";
import { DUST_EMITTERS } from "../../../lab-content/flashlight/dust";

type Raster = { pixels: Uint8ClampedArray; width: number; height: number };
const rasters = new WeakMap<object, Raster>();
function raster(texture: Texture): Raster | null {
  const image = texture.image as HTMLImageElement | undefined;
  if (!image?.width || !image.height) return null;
  const cached = rasters.get(image); if (cached) return cached;
  const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true }); if (!ctx) return null;
  ctx.drawImage(image, 0, 0);
  const result = { pixels: ctx.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height };
  rasters.set(image, result); return result;
}
export type Telemetry = { facing: NpcFacing; scale: number; order: number; actorOrder: number; hand: number[]; tip: number[]; body: number[]; torch: number; beacon: number; raw: number; samples: number; ready: boolean; frame: string; gripError: number; dust: DustSample };
type Props = { settings: Settings; quality: Quality; source: Source; facing: RefObject<NpcFacing>; overlay: RefObject<HTMLDivElement | null>; onTelemetry: (value: Telemetry) => void };

/** Prototype of the object and the screen optics. It writes no materials or geometry of the renderer. */
export default function Optics({ settings, quality, source, facing, overlay, onTelemetry }: Props) {
  const beacon = useRef<Mesh>(null), attachment = useRef<Attachment | null>(null);
  const attached = useCallback((pose: Attachment) => { attachment.current = pose; }, []);
  const getAttachment = useCallback(() => attachment.current, []);
  const dust = useRef<DustSample>({ count: 0, time: 0, light: 0, moving: false, signature: 0 });
  const dustSources = useRef(new Map<string, DustSample>());
  const dustSample = useCallback((id: string, sample: DustSample) => {
    dustSources.current.set(id, sample);
    const all = [...dustSources.current.values()], count = all.reduce((n, s) => n + s.count, 0);
    dust.current = { count, time: Math.max(...all.map((s) => s.time)), light: count ? all.reduce((n, s) => n + s.light * s.count, 0) / count : 0,
      moving: all.some((s) => s.moving), signature: all.reduce((n, s) => n + s.signature, 0) };
  }, []);
  const memory = useRef({ torch: 0, beacon: 0, elapsed: 0 });
  const tools = useMemo(() => ({ ray: new Raycaster(), ndc: new Vector2(), point: new Vector3(), toward: new Vector3(), axis: new Vector3(), hits: [] as Intersection[] }), []);
  // Before the existing hook usePlayerLight: its position is body + this offset of the tip.
  useFrame(() => {
    const body = useSceneStore.getState().playerPosition;
    const pose = attachment.current ?? handPose(body, facing.current, DEPTH);
    const light = getGameRuntime()?.getPlayerLight();
    if (light) Object.assign(light, { offset: [pose.tip[0] - body[0], pose.tip[1] - body[1], pose.tip[2] - body[2]], intensity: settings.on ? settings.intensity : 0 });
    const fill = useSceneStore.getState().scene.lighting?.lights?.find((l) => l.id === "hand-bounce");
    if (fill) { fill.position = [pose.hand[0], body[1] - 0.6, body[2]]; fill.intensity = settings.bounce && settings.on ? settings.intensity * 0.35 : 0; }
    beacon.current?.position.set(...fixedSource(source));
  }, -2);

  useFrame(({ scene, camera, size }, dt) => {
    const body = useSceneStore.getState().playerPosition, fallback = handPose(body, facing.current, DEPTH);
    const pose = { ...fallback, ...attachment.current };
    const candidates: { mesh: Mesh; texture: Texture }[] = [];
    scene.traverse((object) => {
      if (!(object instanceof Mesh) || object.userData.flashlightOverlay || !object.visible || Array.isArray(object.material)) return;
      const material = object.material as MeshBasicMaterial & ShaderMaterial;
      const texture = material.map ?? material.uniforms?.uLit?.value as Texture | undefined;
      const url = (texture?.image as HTMLImageElement | undefined)?.src ?? "";
      if (texture && (url.includes("/assets/sprites/david/") || url.includes(PANEL))) candidates.push({ mesh: object, texture });
    });
    camera.getWorldDirection(tools.toward).negate();
    const disc = aperture(quality);
    let rawBeacon = 0;
    for (const id of ["beacon", "torch"] as const) {
      const position = id === "beacon" ? fixedSource(source) : pose.tip;
      const order = id === "beacon" ? -100 : pose.order;
      const projected = tools.point.set(...position).project(camera);
      const uv = [(projected.x + 1) / 2, (1 - projected.y) / 2] as const;
      const alignment = id === "beacon" ? 1 : tools.toward.dot(tools.axis.set(...pose.axis));
      const strength = flareStrength(quality, settings.flares && (id === "beacon" ? settings.lamp : settings.on), id === "beacon" ? 1 : settings.intensity, alignment);
      const samples = strength > 0 ? disc.map(([dx, dy]) => {
        tools.ndc.set(projected.x + dx / size.width * 2, projected.y - dy / size.height * 2);
        tools.ray.setFromCamera(tools.ndc, camera);
        const alphas: number[] = [];
        for (const { mesh, texture } of candidates) {
          if (mesh.renderOrder <= order) continue;
          tools.hits.length = 0;
          // The planes ignore clicks. The optical query uses the raycast of Mesh without changing that rule.
          Mesh.prototype.raycast.call(mesh, tools.ray, tools.hits);
          const hit = tools.hits[0], data = hit?.uv ? raster(texture) : null;
          if (hit?.uv && data) alphas.push(textureAlpha(data.pixels, data.width, data.height, hit.uv.x, hit.uv.y));
        }
        return transmission(alphas);
      }) : [];
      const raw = coverage(samples) * frameVisibility(uv, projected.z);
      if (id === "beacon") rawBeacon = raw;
      memory.current[id] = fadeVisibility(memory.current[id], raw, dt);
      const root = overlay.current?.querySelector<HTMLElement>(`[data-source="${id}"]`);
      if (!root) continue;
      root.style.opacity = String(strength * memory.current[id]);
      ghosts(uv).forEach(([x, y], i) => {
        const element = root.children[i] as HTMLElement;
        element.style.left = `${x * 100}%`; element.style.top = `${y * 100}%`;
      });
      const debug = overlay.current?.querySelector<HTMLElement>(`[data-probe="${id}"]`);
      if (debug) {
        debug.style.display = settings.debug ? "block" : "none";
        debug.style.left = `${uv[0] * 100}%`; debug.style.top = `${uv[1] * 100}%`;
        debug.style.borderColor = raw > 0.95 ? "#60ffb0" : raw < 0.05 ? "#ff5679" : "#ffe486";
      }
    }
    memory.current.elapsed += dt;
    if (memory.current.elapsed > 0.12) {
      onTelemetry({ facing: facing.current, scale: pose.scale, order: pose.order, actorOrder: attachment.current?.actorOrder ?? body[2], hand: [...pose.hand], tip: [...pose.tip], body: [...body], torch: memory.current.torch, beacon: memory.current.beacon, raw: rawBeacon, samples: disc.length, ready: !!attachment.current && (candidates.some((c) => (c.texture.image as HTMLImageElement).src.includes(PANEL)) || !settings.panel), frame: attachment.current?.frame ?? "", gripError: attachment.current?.error ?? 1, dust: dust.current });
      memory.current.elapsed = 0;
    }
  });

  return <>
    <Suspense fallback={null}><HandheldSprite facing={facing} on={settings.on} onPose={attached} /></Suspense>
    <Suspense fallback={null}><ConeShadows settings={settings} quality={quality} getPose={getAttachment} /></Suspense>
    <Suspense fallback={null}>{DUST_EMITTERS.map((emitter) => <DustVolume key={emitter.id} emitter={emitter} emitterCount={DUST_EMITTERS.length} settings={settings} quality={quality} getPose={getAttachment} onSample={(sample) => dustSample(emitter.id, sample)} />)}</Suspense>
    <mesh ref={beacon} renderOrder={-99}><sphereGeometry args={[0.09, 12, 8]} /><meshBasicMaterial color={settings.lamp ? "#fff3c9" : "#51463d"} depthTest={false} /></mesh>
  </>;
}
