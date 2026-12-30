// How the room is being looked at: from a point of the page to a pixel of the room. The part of the studio that is inside the canvas keeps it up to date.
import type { OrthographicCamera } from "three";
import { getSceneState } from "@pointclick-engine/engine-core";
import { getCameraFollowOffset, WORLD_VIEW_HEIGHT } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { gridOf } from "../stage/native";

let seen: { camera: OrthographicCamera; canvas: HTMLCanvasElement } | null = null;
export const look = (camera: OrthographicCamera | null, canvas?: HTMLCanvasElement) => { seen = camera && canvas ? { camera, canvas } : null; };

/** The pixel of the room under a point of the page, and how much a pixel of the room measures there. */
export function roomPoint(clientX: number, clientY: number): { x: number; y: number; pixel: number } | null {
  if (!seen) return null;
  const { camera, canvas } = seen, box = canvas.getBoundingClientRect(), { scene } = getSceneState(), [columns, rows] = gridOf(scene), unit = WORLD_VIEW_HEIGHT / rows;
  if (!box.width || !box.height) return null;
  const high = (camera.top - camera.bottom) / camera.zoom, wide = (camera.right - camera.left) / camera.zoom, middle = (scene.ground.minX + scene.ground.maxX) / 2;
  const right = camera.position.x - middle + ((clientX - box.left) / box.width - 0.5) * wide, up = getCameraFollowOffset()[1] + (0.5 - (clientY - box.top) / box.height) * high;
  return { x: columns / 2 + right / unit, y: rows / 2 - up / unit, pixel: (box.height * unit) / high };
}
