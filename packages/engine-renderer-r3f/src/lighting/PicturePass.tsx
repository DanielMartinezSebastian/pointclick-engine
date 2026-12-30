"use client";

import { useMemo, useRef } from "react";
import { Mesh, PlaneGeometry, type ShaderMaterial, type Vector2 } from "three";
import type { RootState } from "@react-three/fiber";
import { useEffect, useFrame } from "../game";

export const PASS_VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";

/**
 * A light, or whatever a shader draws over the whole picture: one mesh for each material, one right after the other from `renderOrder` on. They share
 * their uniforms (`lightPasses`); `onFrame` changes them before each frame. If there is a `uSize`, it gets the size of the canvas in pixels. It lets go of the materials
 * when it leaves.
 */
export function PicturePass({ materials, renderOrder, onFrame, name }: { materials: readonly ShaderMaterial[]; renderOrder: number; onFrame?: (uniforms: ShaderMaterial["uniforms"], state: RootState, delta: number) => void; name?: string }) {
  const first = useRef<Mesh>(null), geometry = useMemo(() => new PlaneGeometry(2, 2), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);
  useFrame((state, delta) => {
    if (!first.current) return;
    const { uniforms } = first.current.material as ShaderMaterial;
    if (uniforms.uSize) state.gl.getDrawingBufferSize(uniforms.uSize.value as Vector2);
    onFrame?.(uniforms, state, delta);
  });
  return <>{materials.map((material, i) => <mesh key={material.uuid} ref={i ? undefined : first} name={name} geometry={geometry} material={material} renderOrder={renderOrder + i * 1e-7} frustumCulled={false} raycast={() => null} />)}</>;
}
