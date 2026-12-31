// How the room is being looked at: from a point of the page to a pixel of the room. The part of the studio that is inside the canvas keeps it up to date.
import { Vector3, type OrthographicCamera, type Scene, type WebGLRenderer } from "three";
import { getSceneState } from "@pointclick-engine/engine-core";
import { getCameraFollowOffset, WORLD_VIEW_HEIGHT } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { gridOf } from "../stage/native";

let seen: { camera: OrthographicCamera; canvas: HTMLCanvasElement; gl: WebGLRenderer; scene: Scene } | null = null;
export const look = (camera: OrthographicCamera | null, gl?: WebGLRenderer, scene?: Scene) => { seen = camera && gl && scene ? { camera, canvas: gl.domElement, gl, scene } : null; };

const point = new Vector3();
/** What is seen, at the size of the canvas; where each pixel of the room falls in it (`at`), and each point of the world (`of`). */
export async function picture(): Promise<{ png: string; width: number; height: number; at(x: number, y: number): [number, number]; of(place: readonly [number, number, number]): [number, number] } | null> {
  // The game paints first: what an order has just changed takes a frame to be there.
  await new Promise((painted) => requestAnimationFrame(() => requestAnimationFrame(painted)));
  if (!seen) return null;
  const { camera, canvas, gl, scene } = seen; gl.render(scene, camera);
  const png = canvas.toDataURL("image/png"), { width, height } = canvas, { scene: room } = getSceneState(), [columns, rows] = gridOf(room), unit = WORLD_VIEW_HEIGHT / rows;
  const high = (camera.top - camera.bottom) / camera.zoom, wide = (camera.right - camera.left) / camera.zoom, middle = (room.ground.minX + room.ground.maxX) / 2, right = camera.position.x - middle, up = getCameraFollowOffset()[1];
  return { png, width, height, of: (place) => { point.set(...place).project(camera); return [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height]; }, at: (x, y) => [((((x - columns / 2) * unit - right) / wide) + 0.5) * width, (0.5 - ((rows / 2 - y) * unit - up) / high) * height] };
}

/** The pixel of the room under a point of the page, and how much a pixel of the room measures there. */
export function roomPoint(clientX: number, clientY: number): { x: number; y: number; pixel: number } | null {
  if (!seen) return null;
  const { camera, canvas } = seen, box = canvas.getBoundingClientRect(), { scene } = getSceneState(), [columns, rows] = gridOf(scene), unit = WORLD_VIEW_HEIGHT / rows;
  if (!box.width || !box.height) return null;
  const high = (camera.top - camera.bottom) / camera.zoom, wide = (camera.right - camera.left) / camera.zoom, middle = (scene.ground.minX + scene.ground.maxX) / 2;
  const right = camera.position.x - middle + ((clientX - box.left) / box.width - 0.5) * wide, up = getCameraFollowOffset()[1] + (0.5 - (clientY - box.top) / box.height) * high;
  return { x: columns / 2 + right / unit, y: rows / 2 - up / unit, pixel: (box.height * unit) / high };
}
