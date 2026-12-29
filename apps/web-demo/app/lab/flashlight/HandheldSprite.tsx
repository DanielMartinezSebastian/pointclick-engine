"use client";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createPortal, useFrame, useLoader } from "@react-three/fiber";
import { Color, Mesh, MeshBasicMaterial, NearestFilter, PlaneGeometry, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector3, Vector4 } from "three";
import type { GameVec3, NpcFacing } from "@pointclick-engine/engine-core";
import { ART_PIXEL_SCALE, frameGrip, handLocal, imagePlacement, SPRITE_CANVAS } from "../../../lab-content/flashlight/sprites";

export type Attachment = { hand: GameVec3; tip: GameVec3; scale: number; order: number; actorOrder: number; frame: string; error: number };
type Props = { facing: RefObject<NpcFacing>; on: boolean; onPose: (pose: Attachment) => void };
const DIRECTIONS = ["east", "west", "south", "north"] as const;
export default function HandheldSprite({ facing, on, onPose }: Props) {
  const [actor, setActor] = useState<Mesh | null>(null);
  const object = useRef<Mesh>(null), fingers = useRef<Mesh>(null);
  const sources = useLoader(TextureLoader, DIRECTIONS.map((d) => `/assets/lab/flashlight/flashlight-${d}-v2.png`));
  const resources = useMemo(() => {
    const views = Object.fromEntries(DIRECTIONS.map((d, i) => {
      const texture = sources[i].clone(); texture.magFilter = texture.minFilter = NearestFilter; texture.colorSpace = SRGBColorSpace; texture.generateMipmaps = false; texture.needsUpdate = true;
      return [d, texture];
    })) as Record<NpcFacing, typeof sources[number]>;
    const fingers = new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { uMap: { value: null }, uTint: { value: new Color() }, uBox: { value: new Vector4() }, uOpacity: { value: 1 } },
      vertexShader: "varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uTint; uniform vec4 uBox; uniform float uOpacity; varying vec2 vUv;
        void main(){ if(vUv.x<uBox.x||vUv.y<uBox.y||vUv.x>uBox.z||vUv.y>uBox.w)discard;
          vec4 c=texture2D(uMap,vUv); if(c.a*uOpacity<0.05)discard; gl_FragColor=vec4(c.rgb*uTint,c.a*uOpacity);
          #include <colorspace_fragment>
        }` });
    return { views, material: new MeshBasicMaterial({ map: views.south, transparent: true, alphaTest: 0.05, depthTest: false, depthWrite: false, toneMapped: false }), fingers, object: new PlaneGeometry(SPRITE_CANVAS * ART_PIXEL_SCALE, SPRITE_CANVAS * ART_PIXEL_SCALE), hand: new PlaneGeometry(1, 1), point: new Vector3(), grip: new Vector3() };
  }, [sources]);
  useEffect(() => () => {
    for (const view of Object.values(resources.views)) view.dispose();
    resources.material.dispose(); resources.fingers.dispose(); resources.hand.dispose(); resources.object.dispose();
  }, [resources]);
  useEffect(() => {
    if (!actor || !object.current || !fingers.current) return;
    // Three reads this order when it builds its list, after updating the character. It does not depend on the order in which the useFrame subscribe,
    // and does not come a frame late.
    Object.defineProperty(object.current, "renderOrder", { configurable: true, get: () => actor.renderOrder + (facing.current === "north" ? -0.002 : 0.002) });
    Object.defineProperty(fingers.current, "renderOrder", { configurable: true, get: () => actor.renderOrder + 0.004 });
  }, [actor, facing]);
  useFrame(({ scene }) => {
    if (actor?.parent) return;
    let found: Mesh | null = null;
    scene.traverse((node) => {
      if (!(node instanceof Mesh) || node.userData.flashlightOverlay) return;
      const material = node.material as MeshBasicMaterial;
      if ((material.map?.image as HTMLImageElement | undefined)?.src?.includes("/assets/sprites/david/")) found = node;
    });
    if (found) setActor(found);
  });

  const current = () => {
    const material = actor?.material as MeshBasicMaterial | undefined;
    const image = material?.map?.image as HTMLImageElement | undefined;
    const frame = image?.src.split("/").at(-1)?.split("?")[0];
    const anchor = frame ? frameGrip(frame, facing.current) : null;
    return actor && material?.map && anchor && frame ? { actor, material, anchor, frame } : null;
  };
  // It runs on drawing, after the runtime has chosen the frame and updated the position. As a child of the mesh, the hand and the asset share its
  // exact matrix.
  const positionObject = () => {
    const state = current(), mesh = object.current; if (!state || !mesh) return;
    const { actor: parent, material, anchor, frame } = state;
    const direction = facing.current, view = resources.views[direction];
    const place = imagePlacement(direction, parent.scale.x < 0);
    const local = handLocal(anchor.uv, anchor.frame.width / anchor.frame.height);
    const paint = mesh.material as MeshBasicMaterial;
    Object.assign(paint, { map: view, opacity: anchor.visible || direction !== "north" ? 1 : 0 });
    paint.color.copy(material.color).multiplyScalar(on ? 1 : 0.72);
    mesh.position.set(local[0] + place.center[0], local[1] + place.center[1], direction === "north" ? -0.02 : 0.02);
    mesh.scale.set(place.flip, 1, 1);
    mesh.updateWorldMatrix(true, false);
    const hand = resources.point.set(...local).applyMatrix4(parent.matrixWorld).toArray() as GameVec3;
    const tip = resources.point.set(local[0] + place.tip[0], local[1] + place.tip[1], mesh.position.z).applyMatrix4(parent.matrixWorld).toArray() as GameVec3;
    const grip = resources.grip.set(0, 0, 0).applyMatrix4(mesh.matrixWorld);
    // The z offset is only the order of the layers; the error of the grip is measured on the plane of the sprite.
    const error = Math.hypot(grip.x - hand[0], grip.y - hand[1]);
    onPose({ hand, tip, order: mesh.renderOrder, actorOrder: parent.renderOrder, scale: Math.abs(parent.scale.y), frame, error });
  };
  const positionFingers = () => {
    const state = current(), mesh = fingers.current; if (!state || !mesh) return;
    const { actor: parent, anchor, material } = state;
    const [x0, y0, x1, y1] = anchor.box;
    const paint = mesh.material as ShaderMaterial;
    paint.uniforms.uBox.value.set(x0, 1 - y1, x1, 1 - y0);
    Object.assign(paint.uniforms.uMap, { value: material.map }); paint.uniforms.uTint.value.copy(material.color);
    Object.assign(paint.uniforms.uOpacity, { value: anchor.visible && facing.current !== "north" ? 1 : 0 });
    const geometry = parent.geometry as PlaneGeometry;
    mesh.scale.set(geometry.parameters.width, geometry.parameters.height, 1);
    mesh.updateWorldMatrix(true, false);
  };
  return actor ? createPortal(<>
    <mesh ref={object} geometry={resources.object} material={resources.material} frustumCulled={false} dispose={null} raycast={() => null} onBeforeRender={positionObject} userData={{ flashlightOverlay: true }} />
    <mesh ref={fingers} geometry={resources.hand} material={resources.fingers} frustumCulled={false} dispose={null} raycast={() => null} onBeforeRender={positionFingers} userData={{ flashlightOverlay: true }} />
  </>, actor) : null;
}
