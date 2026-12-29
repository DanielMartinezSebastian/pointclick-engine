"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Box3, Matrix4, Ray, Vector3 } from "three";

import { useVisibleHotspots } from "@pointclick-engine/engine-renderer-r3f";
import { setRayFromCamera } from "@pointclick-engine/engine-renderer-r3f/advanced";
import type { GameSceneHotspot } from "@pointclick-engine/engine-core";

type CursorName = "hand" | "look";

const UI = "/assets/adventure/ui";

/**
 * `cursor` values from most to least modern: `image-set` with the @2x, the WebKit prefix and a single image, all with the tip at the top left (0 0)
 * and `auto` as a fallback.
 */
export function cursorCandidates(name: CursorName): string[] {
  const x1 = `url("${UI}/cursor-${name}.png")`;
  const x2 = `url("${UI}/cursor-${name}@2x.png")`;
  return [
    `image-set(${x1} 1x, ${x2} 2x) 0 0, auto`,
    `-webkit-image-set(${x1} 1x, ${x2} 2x) 0 0, auto`,
    `${x1} 0 0, auto`,
  ];
}

/** Applies the first `cursor` value the browser takes. */
function applyCursor(el: HTMLElement, name: CursorName): void {
  for (const value of cursorCandidates(name)) {
    el.style.cursor = "";
    el.style.cursor = value;
    if (el.style.cursor) return;
  }
}

const box = new Box3();
const local = new Ray();
const inverse = new Matrix4();
const hit = new Vector3();

/** Whether the ray touches the box of the hotspot (NPCs already come as hotspots). */
function rayHitsHotspot(ray: Ray, h: GameSceneHotspot): boolean {
  const [x, y, z] = h.position;
  const [hx, hy, hz] = h.halfSize;
  inverse.makeRotationY(h.rotationY ?? 0).setPosition(x, y, z).invert();
  local.copy(ray).applyMatrix4(inverse);
  box.min.set(-hx, -hy, -hz);
  box.max.set(hx, hy, hz);
  return local.intersectBox(box, hit) !== null;
}

/**
 * Cursor of /adventure (it goes in `canvasChildren`): the hand over the game and the magnifier over the visible hotspots and NPCs. The renderer does
 * not tell when the pointer passes over a hotspot, so a ray is cast from the pointer against their boxes, once per frame and only if the pointer has
 * moved.
 */
export function AdventureCursor() {
  const { gl, camera, raycaster, pointer } = useThree();
  const hotspots = useVisibleHotspots();
  const current = useRef<CursorName | null>(null);
  const lastPointer = useRef({ x: NaN, y: NaN, count: -1 });

  useEffect(() => {
    const el = gl.domElement;
    applyCursor(el, "hand");
    current.current = "hand";
    return () => {
      el.style.cursor = "";
      current.current = null;
    };
  }, [gl]);

  useFrame(() => {
    const last = lastPointer.current;
    if (last.x === pointer.x && last.y === pointer.y && last.count === hotspots.length) return;
    lastPointer.current = { x: pointer.x, y: pointer.y, count: hotspots.length };
    setRayFromCamera(raycaster, pointer, camera);
    const over = hotspots.some((h) => rayHitsHotspot(raycaster.ray, h));
    const next: CursorName = over ? "look" : "hand";
    if (next !== current.current) {
      applyCursor(gl.domElement, next);
      current.current = next;
    }
  });

  return null;
}
