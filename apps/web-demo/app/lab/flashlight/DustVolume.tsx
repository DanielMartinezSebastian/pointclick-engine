"use client";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, Points, ShaderMaterial, TextureLoader, Vector2, Vector3, Vector4 } from "three";
import { getGameRuntime, useSceneStore, type SceneLight } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";
import { advanceDust, DUST_CAPACITY, DUST_MOTION_GLSL, dustAt, dustCount, dustIllumination, dustSeeds, dustTorchAxis, type DustEmitter } from "../../../lab-content/flashlight/dust";
import { PANEL_RAY_GLSL } from "../../../lab-content/flashlight/shadows";
import { PANEL, type Settings } from "../../../lab-content/flashlight/scene";
import type { Quality } from "../../../lab-content/flashlight/model";
import type { Attachment } from "./HandheldSprite";
import { lightSlots } from "../../../lab-content/flashlight/lightSlots";

export type DustSample = { count: number; time: number; light: number; moving: boolean; signature: number };
type Props = { emitter: DustEmitter; emitterCount: number; settings: Settings; quality: Quality; getPose: () => Attachment | null; onSample: (s: DustSample) => void };
const subscribeMotion = (notify: () => void) => { const query = window.matchMedia("(prefers-reduced-motion: reduce)"); query.addEventListener("change", notify); return () => query.removeEventListener("change", notify); };
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const vertex = `
uniform float uTime; uniform vec3 uOrigin; uniform vec3 uHalf; uniform float uPixelScale;
uniform vec2 uSize;
uniform vec3 uLampPos; uniform vec3 uLampColor; uniform vec2 uLampParams;
uniform vec3 uTorchPos; uniform vec3 uTorchColor; uniform vec3 uTorchAxis; uniform vec4 uTorchParams;
attribute float aPhase; attribute float aSize;
varying vec3 vColor; varying float vAlpha;
${DUST_MOTION_GLSL}
${PANEL_RAY_GLSL}
float dustHermite(float a,float b,float x){float t=clamp((x-a)/(b-a),0.0,1.0);return t*t*(3.0-2.0*t);}
float dustLight(vec3 source,vec3 p,float intensity,float radius){
  if(intensity<=0.0||radius<=0.0)return 0.0;
  return intensity*dustHermite(radius,0.0,length(p-source))*labRayTransmission(source,p);
}
void main(){
  vec4 mote=dustMotion(position,aPhase,uTime,uOrigin,uHalf);
  float lamp=dustLight(uLampPos,mote.xyz,uLampParams.x,uLampParams.y);
  float torch=dustLight(uTorchPos,mote.xyz,uTorchParams.x,uTorchParams.y);
  vec3 ray=mote.xyz-uTorchPos; float distance=length(ray);
  if(distance>0.00001){
    float theta=acos(clamp(dot(ray/distance,uTorchAxis),-1.0,1.0));
    float halfAngle=uTorchParams.z;float inner=halfAngle*(1.0-uTorchParams.w);
    torch*=inner>=halfAngle?step(theta,halfAngle):dustHermite(halfAngle,inner,theta);
  }
  vec3 light=uLampColor*lamp+uTorchColor*torch;
  float brightness=max(light.r,max(light.g,light.b));
  vColor=light/max(brightness,0.00001);
  vAlpha=min(1.0,brightness)*mote.w*(0.30+0.25*aSize);
  gl_PointSize=max(1.0,(0.025+aSize*0.05)*uPixelScale);
  gl_Position=projectionMatrix*viewMatrix*vec4(mote.xyz,1.0);
}`;
const fragment = `varying vec3 vColor;varying float vAlpha;
void main(){float r=length(gl_PointCoord-vec2(0.5));if(r>0.5||vAlpha<0.001)discard;
 gl_FragColor=vec4(vColor,vAlpha*(1.0-smoothstep(0.12,0.5,r)));
 #include <colorspace_fragment>
}`;

/** One volume, one draw call. Positions are animated on the GPU, without an object per speck. */
export default function DustVolume({ emitter, emitterCount, settings, quality, getPose, onSample }: Props) {
  const reduced = useSyncExternalStore(subscribeMotion, reducedMotion, () => true);
  const points = useRef<Points>(null), clock = useRef({ time: 0, report: 0, count: -1 });
  const panel = useLoader(TextureLoader, PANEL);
  const seeds = useMemo(() => dustSeeds(DUST_CAPACITY, emitter.seed), [emitter.seed]);
  const resources = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(seeds.flatMap((p) => [...p.position])), 3));
    geometry.setAttribute("aPhase", new BufferAttribute(new Float32Array(seeds.map((p) => p.phase)), 1));
    geometry.setAttribute("aSize", new BufferAttribute(new Float32Array(seeds.map((p) => p.size)), 1));
    const material = new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
      uniforms: { uTime: { value: 0 }, uOrigin: { value: new Vector3(...emitter.center) }, uHalf: { value: new Vector3(...emitter.halfSize) }, uPixelScale: { value: 1 }, uSize: { value: new Vector2(DEFAULT_SCENE_CAMERA.viewHeight * 16 / 9, DEFAULT_SCENE_CAMERA.viewHeight) },
        uLabPanelMap: { value: panel }, uLabPanelEnabled: { value: 1 },
        uLampPos: { value: new Vector3() }, uLampColor: { value: new Vector3() }, uLampParams: { value: new Vector2() },
        uTorchPos: { value: new Vector3() }, uTorchColor: { value: new Vector3() }, uTorchAxis: { value: new Vector3(0, 0, 1) }, uTorchParams: { value: new Vector4() },
      } });
    return { geometry, material };
  }, [seeds, emitter, panel]);
  useEffect(() => () => { resources.geometry.dispose(); resources.material.dispose(); }, [resources]);

  useFrame(({ scene, size, gl }, dt) => {
    const count = settings.dust ? dustCount(quality, settings.dustAmount, emitterCount) : 0;
    if (!count) { points.current?.geometry.setDrawRange(0, 0); if (clock.current.count !== 0) onSample({ count: 0, time: clock.current.time, light: 0, moving: false, signature: 0 }); clock.current.count = 0; return; }
    const object = points.current; if (!object) return;
    clock.current.time = advanceDust(clock.current.time, dt, settings.dustSpeed, true, reduced);
    object.geometry.setDrawRange(0, count); clock.current.count = count;
    let native: ShaderMaterial | null = null;
    scene.traverse((node) => {
      if (node instanceof Mesh && node.material instanceof ShaderMaterial && node.material.uniforms.uLightDirections && node.material.uniforms.uRegion?.value.z === 1) native = node.material;
    });
    const source = native as ShaderMaterial | null, paint = object.material as ShaderMaterial, u = paint.uniforms;
    Object.assign(u.uTime, { value: clock.current.time }); Object.assign(u.uPixelScale, { value: size.height * gl.getPixelRatio() / DEFAULT_SCENE_CAMERA.viewHeight });
    Object.assign(u.uLabPanelEnabled, { value: settings.shadows && settings.panel ? 1 : 0 });
    const state = useSceneStore.getState(), lamp = state.scene.lighting?.lights?.find((l) => l.id === emitter.lightId), torch = getGameRuntime()?.getPlayerLight(), pose = getPose();
    const params = source?.uniforms.uLightParams.value as Float32Array | undefined;
    const colors = source?.uniforms.uLightColors.value as Float32Array | undefined;
    const directions = source?.uniforms.uLightDirections.value as Float32Array | undefined;
    const slots = lightSlots(torch, state.scene.lighting?.lights ?? [], quality);
    const index = slots.indexOf(emitter.lightId), torchIndex = torch ? slots.indexOf(torch.id) : -1;
    const activeCount = source?.uniforms.uLightCount.value ?? 0;
    const lampIntensity = params && index >= 0 && index < activeCount ? params[index * 4] : 0;
    const torchIntensity = params && torchIndex >= 0 && torchIndex < activeCount ? params[torchIndex * 4] : 0;
    const axis = dustTorchAxis(directions?.[torchIndex * 3] ?? 0, directions?.[torchIndex * 3 + 1] ?? -1);
    if (source) u.uSize.value.copy(source.uniforms.uSize.value);
    if (lamp) u.uLampPos.value.set(...lamp.position);
    u.uLampParams.value.set(lampIntensity, lamp?.radius ?? 0);
    if (colors && index >= 0) u.uLampColor.value.fromArray(colors, index * 3);
    if (pose) u.uTorchPos.value.set(...pose.tip);
    u.uTorchAxis.value.set(...axis);
    u.uTorchParams.value.set(torchIntensity, torch?.radius ?? 0, params?.[torchIndex * 4 + 2] ?? .475, params?.[torchIndex * 4 + 3] ?? .45);
    if (colors && torchIndex >= 0) u.uTorchColor.value.fromArray(colors, torchIndex * 3);
    clock.current.report += dt;
    if (clock.current.report > .12) {
      const activeTorch: SceneLight | null = torch && pose ? { ...torch, position: pose.tip, direction: axis, intensity: torchIntensity, angle: (params?.[torchIndex * 4 + 2] ?? .475) * 2, softness: params?.[torchIndex * 4 + 3] ?? .45 } : null;
      let light = 0, signature = 0;
      for (let i = 0; i < count; i++) { const p = dustAt(seeds[i], clock.current.time, emitter); light += dustIllumination(p.position, lamp ? { ...lamp, intensity: lampIntensity } : null, activeTorch) * p.life; signature += p.position[0] * (i + 1) + p.position[1]; }
      onSample({ count, time: clock.current.time, light: light / count, moving: !reduced && settings.dustSpeed > 0, signature });
      clock.current.report = 0;
    }
  });
  return <points ref={points} geometry={resources.geometry} material={resources.material} visible={settings.dust && settings.dustAmount > 0} renderOrder={emitter.center[2]} frustumCulled={false} dispose={null} raycast={() => null} />;
}
