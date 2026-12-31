// How the room is being looked at: from a point of the page to a pixel of the room. The part of the studio that is inside the canvas keeps it up to date.
import { Vector3, type OrthographicCamera, type Scene, type WebGLRenderer } from "three";
import { getSceneState } from "@pointclick-engine/engine-core";
import { getCameraFollowOffset, WORLD_VIEW_HEIGHT } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { gridOf } from "../stage/native";

let seen: { camera: OrthographicCamera; canvas: HTMLCanvasElement; gl: WebGLRenderer; scene: Scene } | null = null;
export const look = (camera: OrthographicCamera | null, gl?: WebGLRenderer, scene?: Scene) => { if (!camera) zoomTo(null); seen = camera && gl && scene ? { camera, canvas: gl.domElement, gl, scene } : null; };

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

/** The game, bigger: only the page changes, and the game does not know. */
let zoom = { scale: 1, x: 0, y: 0 };
const base = (canvas: HTMLCanvasElement) => { const box = canvas.getBoundingClientRect(); return { left: box.left - zoom.x, top: box.top - zoom.y, width: box.width / zoom.scale, height: box.height / zoom.scale }; };
function show(canvas: HTMLCanvasElement, scale: number, x: number, y: number) {
  const { left, top, width, height } = base(canvas), step = devicePixelRatio || 1;
  // It always fills its frame, and its corner is on a whole pixel of the screen.
  const inside = (at: number, size: number, corner: number) => Math.round((corner + Math.min(0, Math.max(size - size * scale, at))) * step) / step - corner;
  zoom = scale === 1 ? { scale, x: 0, y: 0 } : { scale, x: inside(x, width, left), y: inside(y, height, top) };
  Object.assign(canvas.style, scale === 1 ? { transform: "", transformOrigin: "", imageRendering: "" } : { transformOrigin: "0 0", transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${scale})`, imageRendering: "pixelated" });
}
/** How many pixels of the screen one of the room takes when the game is not enlarged. */
export function fitted(): number { const at = roomPoint(0, 0); return at ? (at.pixel / zoom.scale) * (devicePixelRatio || 1) : 0; }
/** `pixels` of the screen for each one of the room, a whole number; `null`, as the game wants. What is in the middle stays there. */
export function zoomTo(pixels: number | null): void {
  if (!seen) { zoom = { scale: 1, x: 0, y: 0 }; return; }
  const { canvas } = seen, own = fitted(), scale = pixels && own ? Math.max(1, pixels / own) : 1, { width, height } = base(canvas), k = scale / zoom.scale; show(canvas, scale, width / 2 - (width / 2 - zoom.x) * k, height / 2 - (height / 2 - zoom.y) * k);
}
export function moveZoom(dx: number, dy: number): void { if (seen && zoom.scale > 1) show(seen.canvas, zoom.scale, zoom.x + dx, zoom.y + dy); }

/** The pixel of the room under a point of the page, and how much a pixel of the room measures there. */
export function roomPoint(clientX: number, clientY: number): { x: number; y: number; pixel: number } | null {
  if (!seen) return null;
  const { camera, canvas } = seen, box = canvas.getBoundingClientRect(), { scene } = getSceneState(), [columns, rows] = gridOf(scene), unit = WORLD_VIEW_HEIGHT / rows;
  if (!box.width || !box.height) return null;
  const high = (camera.top - camera.bottom) / camera.zoom, wide = (camera.right - camera.left) / camera.zoom, middle = (scene.ground.minX + scene.ground.maxX) / 2;
  const right = camera.position.x - middle + ((clientX - box.left) / box.width - 0.5) * wide, up = getCameraFollowOffset()[1] + (0.5 - (clientY - box.top) / box.height) * high;
  return { x: columns / 2 + right / unit, y: rows / 2 - up / unit, pixel: (box.height * unit) / high };
}
