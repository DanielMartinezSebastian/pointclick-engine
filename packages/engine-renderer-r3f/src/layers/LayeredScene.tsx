"use client";

import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrthographicCamera, PerspectiveCamera } from "@react-three/drei";
import { MathUtils, Vector3, type Mesh, type OrthographicCamera as Ortho } from "three";
import { PackedTextureLoader } from "../scene/imagePacks";
import { createLightUniformData } from "../lighting/backgroundLights";
import { BLUR_QUALITY } from "../lighting/cameraEffects";
import { createLightingMaterial, createSharedLightingUniforms } from "../lighting/lightingMaterial";
import {
  effectiveLayerDistance, layerFocusBlur, layerPaintOrder, layerPlacement, orthographicParallax,
  LAYER_CAMERA_DISTANCE, LAYER_CAMERA_FOV, LAYER_VIEW_HEIGHT,
  type DepthLayer, type DepthLayerState, type LayerViewSettings,
} from "./layerDepth";

export interface DepthLayerTelemetry {
  id: string;
  x: number;
  y: number;
  blur: number;
  distance: number;
  width: number;
}
export interface LayeredSceneTelemetry {
  fps: number;
  camera: [number, number, number];
  layers: DepthLayerTelemetry[];
}
export interface LayeredSceneProps {
  layers: readonly DepthLayer[];
  states: Record<string, DepthLayerState>;
  view: LayerViewSettings;
  pointer: RefObject<{ x: number; y: number }>;
  reducedMotion?: boolean;
  onSelect?: (id: string) => void;
  onReady?: () => void;
  onFrame?: (frame: LayeredSceneTelemetry) => void;
}

function ViewCamera({ view, pointer, reducedMotion }: Pick<LayeredSceneProps, "view" | "pointer" | "reducedMotion">) {
  const { camera, size } = useThree();
  useFrame(({ clock }, delta) => {
    const time = clock.elapsedTime;
    const automatic = view.travel && !reducedMotion;
    const driftX = automatic ? Math.sin(time * 0.32) * 1.15 : 0;
    const driftY = automatic ? Math.cos(time * 0.23) * 0.23 : 0;
    const x = view.panX + (view.pointer ? pointer.current.x * 0.9 : 0) + driftX;
    const y = view.panY + (view.pointer ? pointer.current.y * 0.5 : 0) + driftY;
    const ease = reducedMotion ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) * 9);
    camera.position.lerp(new Vector3(view.exploded ? 22 : x, view.exploded ? 9 : y,
      view.exploded ? 31 : LAYER_CAMERA_DISTANCE + view.dolly), ease);
    if (view.exploded) camera.lookAt(0, 0, 2);
    else camera.rotation.set(MathUtils.degToRad(view.pitch), MathUtils.degToRad(view.yaw), MathUtils.degToRad(view.roll));
    const ortho = camera as Ortho;
    if (ortho.isOrthographicCamera) ortho.zoom = size.height / LAYER_VIEW_HEIGHT * view.zoom;
    else {
      const perspective = camera as import("three").PerspectiveCamera;
      perspective.fov = view.exploded ? 46 : LAYER_CAMERA_FOV;
      perspective.zoom = view.zoom;
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  });
  return view.projection === "perspective" || view.exploded
    ? <PerspectiveCamera makeDefault position={[0, 0, LAYER_CAMERA_DISTANCE]} fov={LAYER_CAMERA_FOV} near={0.1} far={120} />
    : <OrthographicCamera makeDefault position={[0, 0, LAYER_CAMERA_DISTANCE]} near={0.1} far={120} />;
}

function ImageLayer({ layer, state, view, reducedMotion, telemetry, onSelect }: {
  layer: DepthLayer; state: DepthLayerState; view: LayerViewSettings; reducedMotion?: boolean;
  telemetry: RefObject<Record<string, DepthLayerTelemetry>>; onSelect?: (id: string) => void;
}) {
  const source = useLoader(PackedTextureLoader, layer.image);
  const texture = useMemo(() => source.clone(), [source]);
  useEffect(() => () => texture.dispose(), [texture]);
  const material = useMemo(() => {
    const imageMaterial = createLightingMaterial(createSharedLightingUniforms(createLightUniformData()), {
      lit: texture, transparent: true, blur: true,
    });
    // Own opacity uniform: the experimental compositor does not depend on overlay animation.
    imageMaterial.uniforms.uDepthOpacity = { value: 1 };
    imageMaterial.fragmentShader = `uniform float uDepthOpacity;\n${imageMaterial.fragmentShader}`.replace(
      "#include <tonemapping_fragment>", "gl_FragColor.a *= uDepthOpacity;\n#include <tonemapping_fragment>",
    );
    return imageMaterial;
  }, [texture]);
  useEffect(() => () => material.dispose(), [material]);
  const mesh = useRef<Mesh>(null);
  const marker = useRef<Mesh>(null);
  const focusDistance = useRef(view.focus);
  const placement = layerPlacement(layer, state, view);
  // A small alpha mask makes clicking through empty areas of foreground PNG/SVGs work.
  const alpha = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256; canvas.height = 144;
    const context = canvas.getContext("2d")!;
    context.drawImage(source.image as CanvasImageSource, 0, 0, 256, 144);
    return context.getImageData(0, 0, 256, 144).data;
  }, [source]);

  useFrame(({ camera, clock }, delta) => {
    const object = mesh.current;
    if (!object) return;
    const distance = effectiveLayerDistance(state.distance, view.depth);
    let x = placement.x;
    if (layer.id === "david") {
      const actorX = view.actorWalk && !reducedMotion ? 0.5 + Math.sin(clock.elapsedTime * 0.65) * 0.31 : view.actorX;
      const compensation = view.projection === "perspective" ? effectiveLayerDistance(layer.distance, view.depth) / LAYER_CAMERA_DISTANCE : 1;
      x = (actorX - 0.5) * 16 * compensation;
    }
    let y = placement.y;
    if (view.projection === "orthographic" && !view.exploded) {
      x += orthographicParallax(camera.position.x, distance);
      y += orthographicParallax(camera.position.y, distance);
    }
    object.position.set(x, y, placement.z);
    object.renderOrder = layerPaintOrder(distance, layer.id === "david", view.occlusion);
    object.visible = state.visible;
    if (marker.current) {
      marker.current.position.copy(object.position);
      marker.current.position.z += 0.001;
      marker.current.visible = state.visible && (view.outlines || view.exploded);
    }
    const dolly = camera.position.z - LAYER_CAMERA_DISTANCE;
    focusDistance.current = MathUtils.lerp(focusDistance.current, view.focus,
      reducedMotion ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) * 8));
    const focus = effectiveLayerDistance(focusDistance.current, view.depth);
    const blur = view.depth === 0 || view.exploded ? 0 : layerFocusBlur(distance + dolly, focus + dolly, view.aperture, state.blur);
    const [,, width, height] = layer.rect;
    material.uniforms.uBlur.value.set(blur / (1920 * width), blur / (1080 * height));
    material.uniforms.uBlurTaps.value = BLUR_QUALITY[view.quality].taps;
    material.uniforms.uBlurBias.value = BLUR_QUALITY[view.quality].bias;
    material.uniforms.uDepthOpacity.value = state.opacity;
    const projected = object.position.clone().project(camera);
    const left = object.position.clone().add(new Vector3(-placement.width / 2, 0, 0)).project(camera);
    const right = object.position.clone().add(new Vector3(placement.width / 2, 0, 0)).project(camera);
    telemetry.current[layer.id] = { id: layer.id, x: projected.x, y: projected.y, blur, distance, width: Math.abs(right.x - left.x) };
  });

  function select(event: ThreeEvent<MouseEvent>) {
    if (event.delta > 5 || !event.uv || state.opacity <= 0.02) return;
    const x = Math.min(255, Math.max(0, Math.floor(event.uv.x * 256)));
    const y = Math.min(143, Math.max(0, Math.floor((1 - event.uv.y) * 144)));
    if (alpha[(y * 256 + x) * 4 + 3] < 30) return;
    event.stopPropagation();
    onSelect?.(layer.id);
  }

  return <>
    <mesh ref={mesh} onClick={select}>
      <planeGeometry args={[placement.width, placement.height]} />
      <primitive object={material} attach="material" />
    </mesh>
    <mesh ref={marker} raycast={() => null} renderOrder={2000}>
      <planeGeometry args={[placement.width, placement.height]} />
      <meshBasicMaterial wireframe color={layer.color} transparent opacity={0.65} depthTest={false} depthWrite={false} />
    </mesh>
  </>;
}

function SceneContent(props: LayeredSceneProps) {
  const telemetry = useRef<Record<string, DepthLayerTelemetry>>({});
  const meter = useRef({ elapsed: 0, frames: 0 });
  useEffect(() => { props.onReady?.(); }, [props.onReady]);
  useFrame(({ camera }, delta) => {
    meter.current.elapsed += delta;
    meter.current.frames++;
    if (meter.current.elapsed < 0.25) return;
    props.onFrame?.({ fps: Math.round(meter.current.frames / meter.current.elapsed),
      camera: [camera.position.x, camera.position.y, camera.position.z], layers: Object.values(telemetry.current) });
    meter.current = { elapsed: 0, frames: 0 };
  });
  return <>
    <ViewCamera {...props} />
    {props.layers.map((layer) => <ImageLayer key={layer.id} layer={layer} state={props.states[layer.id]}
      view={props.view} reducedMotion={props.reducedMotion} telemetry={telemetry} onSelect={props.onSelect} />)}
  </>;
}

/** Image planes with independent distances, painter occlusion, parallax and depth-driven blur. */
export function LayeredScene(props: LayeredSceneProps) {
  return <Canvas gl={{ antialias: false, alpha: false }} dpr={props.view.quality === "high" ? [1, 2] : 1}
    camera={{ position: [0, 0, LAYER_CAMERA_DISTANCE] }} style={{ position: "absolute", inset: 0 }}>
    <color attach="background" args={["#0d1d2b"]} />
    <Suspense fallback={null}><SceneContent {...props} /></Suspense>
  </Canvas>;
}
