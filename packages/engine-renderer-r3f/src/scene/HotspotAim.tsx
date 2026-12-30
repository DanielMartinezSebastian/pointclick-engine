"use client";

import { useRef, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import type { GameSceneHotspot } from "@pointclick-engine/engine-core";
import { useEffect } from "../game";

import { aimAt, setSceneAim, setSceneLook, type AimRect } from "../adapters/touchAim";

const corner = new Vector3();
export type FindHotspot = (x: number, y: number) => { hotspot: GameSceneHotspot; x: number; y: number } | null;

/** Inside the Canvas: where each hotspot is seen, to aim with a finger (`aimAt`) and to know what is under the mouse (`usePointedHotspot`). */
export function HotspotAim({ hotspots, find }: { hotspots: readonly GameSceneHotspot[]; find: RefObject<FindHotspot | null> }) {
  const { camera, gl } = useThree(), latest = useRef(hotspots);
  useEffect(() => { latest.current = hotspots; });
  useEffect(() => {
    const seen = (x: number, y: number, size?: number) => {
      const box = gl.domElement.getBoundingClientRect();
      const rects = latest.current.map(({ position: [px, py, pz], halfSize: [hx, hy], rotationY = 0 }): AimRect => {
        const rect = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
        for (const sx of [-hx, hx]) for (const sy of [-hy, hy]) {
          corner.set(px + sx * Math.cos(rotationY), py + sy, pz - sx * Math.sin(rotationY)).project(camera);
          const cx = box.left + ((corner.x + 1) / 2) * box.width, cy = box.top + ((1 - corner.y) / 2) * box.height;
          rect.left = Math.min(rect.left, cx); rect.right = Math.max(rect.right, cx); rect.top = Math.min(rect.top, cy); rect.bottom = Math.max(rect.bottom, cy);
        }
        return rect;
      });
      const hit = aimAt([x, y], rects, size);
      return hit && { hotspot: latest.current[hit.index]!, x: hit.at[0], y: hit.at[1] };
    };
    const look: FindHotspot = (x, y) => seen(x, y);
    find.current = look;
    // The mouse needs no help: only what is right under it.
    const offLook = setSceneLook((x, y) => seen(x, y, 0)?.hotspot ?? null);
    const off = setSceneAim((x, y, target) => (target === null || target === gl.domElement ? look(x, y) : null));
    return () => { off(); offLook(); if (find.current === look) find.current = null; };
  }, [camera, gl, find]);
  return null;
}
