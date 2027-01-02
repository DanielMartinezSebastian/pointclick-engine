// How the room is being looked at: from a point of the page to a pixel of the room. The part of the studio that is inside the canvas keeps it up to date.
import { Vector3, type OrthographicCamera, type Scene, type WebGLRenderer } from "three";
import { getSceneState } from "@pointclick-engine/engine-core";
import { getCameraLookState } from "@pointclick-engine/engine-core/advanced";
import { getCameraFollowOffset, WORLD_VIEW_HEIGHT } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { authoringOf, gridOf } from "../stage/native";

let seen: { camera: OrthographicCamera; canvas: HTMLCanvasElement; gl: WebGLRenderer; scene: Scene } | null = null;
export const look = (camera: OrthographicCamera | null, gl?: WebGLRenderer, scene?: Scene) => { if (!camera) zoomTo(null); seen = camera && gl && scene ? { camera, canvas: gl.domElement, gl, scene } : null; };

/** The fixed camera of the painted rooms: only with it do the pixels of the room mean something. */
const fixed = () => (seen?.camera.isOrthographicCamera ? seen : null);
/** What the game draws, and from where. */
export const sceneSeen = () => seen;
/** Whether the game is seen in perspective. */
export const inPerspective = (): boolean => seen !== null && !seen.camera.isOrthographicCamera;

const point = new Vector3();
/** What is seen, at the size of the canvas; where each pixel of the room falls in it (`at`), and each point of the world (`of`). */
export async function picture(): Promise<{ png: string; width: number; height: number; at(x: number, y: number): [number, number]; of(place: readonly [number, number, number]): [number, number] } | null> {
  // The game paints first: what an order has just changed takes a frame to be there.
  await new Promise((painted) => requestAnimationFrame(() => requestAnimationFrame(painted)));
  if (!seen) return null;
  const { camera, canvas, gl, scene } = seen; gl.render(scene, camera);
  if (!fixed()) { const { scene: room } = getSceneState(), { projection } = authoringOf(room), of = (place: readonly [number, number, number]): [number, number] => { point.set(...place).project(camera); return [((point.x + 1) / 2) * canvas.width, ((1 - point.y) / 2) * canvas.height]; }; return { png: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height, of, at: (x, y) => of(projection.pixelToWorld([x, y], projection.floorZ(y, room.ground.y + 0.2))) }; }
  const png = canvas.toDataURL("image/png"), { width, height } = canvas, { scene: room } = getSceneState(), [columns, rows] = gridOf(room), unit = WORLD_VIEW_HEIGHT / rows;
  const high = (camera.top - camera.bottom) / camera.zoom, wide = (camera.right - camera.left) / camera.zoom, middle = (room.ground.minX + room.ground.maxX) / 2, right = camera.position.x - middle, up = getCameraFollowOffset()[1];
  return { png, width, height, of: (place) => { point.set(...place).project(camera); return [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height]; }, at: (x, y) => [((((x - columns / 2) * unit - right) / wide) + 0.5) * width, (0.5 - ((rows / 2 - y) * unit - up) / high) * height] };
}

/** The room as it is now without one of its pieces, in that canvas; and which rectangle of it that is, in its pixels. `null`, it cannot be seen so. */
export function roomBehind(target: HTMLCanvasElement, piece: string): { x: number; y: number; width: number; height: number } | null {
  const now = fixed(), pen = target.getContext("2d"); if (!now || !pen) return null; const { camera, canvas, gl, scene } = now, box = canvas.getBoundingClientRect(), at = roomPoint(box.left, box.top); if (!at || !canvas.width) return null;
  const mesh = scene.getObjectByName(`scene-sprite:studio:${piece}`), was = mesh?.visible ?? false; if (mesh) mesh.visible = false; try { gl.render(scene, camera); target.width = canvas.width; target.height = canvas.height; pen.drawImage(canvas, 0, 0); } finally { if (mesh) mesh.visible = was; }
  return { x: at.x, y: at.y, width: box.width / at.pixel, height: box.height / at.pixel };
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

/** The middle of what is seen of the room, between the panels. */
function middleSeen(): { x: number; y: number; wide: number; high: number; pixel: number } | null {
  if (!seen) return null; const box = seen.canvas.getBoundingClientRect(), size = (name: string) => parseFloat(document.documentElement.style.getPropertyValue(`--pce-editor-${name}`)) || 0;
  const left = Math.max(box.left, size("left")), right = Math.min(box.right, innerWidth - size("right")), top = Math.max(box.top, size("bar")), bottom = Math.min(box.bottom, innerHeight), at = roomPoint((left + right) / 2, (top + bottom) / 2); return at && { ...at, wide: (right - left) / at.pixel, high: (bottom - top) / at.pixel };
}
/** The camera of the game goes to a pixel of the room, that may be far from who is played; `null`, back to whom it follows. */
export function lookAtPixel(at: readonly [number, number] | null, ms = 0): void {
  const { sceneId, scene } = getSceneState(), [columns, rows] = gridOf(scene), part = (n: number, all: number) => Math.min(1, Math.max(0, n / all)); if (at || getCameraLookState().look?.at) getCameraLookState().order({ sceneId, at: at && [part(at[0], columns), part(at[1], rows)], ms });
}
/** Where the camera is, to drag it from there. */
export const lookingAt = (): [number, number] | null => { const now = middleSeen(); return now && [now.x, now.y]; };
/** Goes to a place of the room only if it is not seen. */
export function bringInSight([x, y]: readonly [number, number]): void { const now = middleSeen(); if (now && (Math.abs(x - now.x) > now.wide / 2 - 6 || Math.abs(y - now.y) > now.high / 2 - 6)) lookAtPixel([x, y], 300); }

/** The pixel of the room under a point of the page, and how much a pixel of the room measures there. */
export function roomPoint(clientX: number, clientY: number): { x: number; y: number; pixel: number } | null {
  const now = fixed(); if (!now) return null;
  const { camera, canvas } = now, box = canvas.getBoundingClientRect(), { scene } = getSceneState(), [columns, rows] = gridOf(scene), unit = WORLD_VIEW_HEIGHT / rows;
  if (!box.width || !box.height) return null;
  const high = (camera.top - camera.bottom) / camera.zoom, wide = (camera.right - camera.left) / camera.zoom, middle = (scene.ground.minX + scene.ground.maxX) / 2;
  const right = camera.position.x - middle + ((clientX - box.left) / box.width - 0.5) * wide, up = getCameraFollowOffset()[1] + (0.5 - (clientY - box.top) / box.height) * high;
  return { x: columns / 2 + right / unit, y: rows / 2 - up / unit, pixel: (box.height * unit) / high };
}
