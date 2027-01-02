import { scoped } from "@pointclick-engine/engine-core/advanced";
import { useThree, type RootState } from "@react-three/fiber";
import { usePauseStore } from "@pointclick-engine/engine-core";
import { useEffect } from "../game";

import { disposeSpriteTextures } from "../sprite/characterTextures";

/**
 * Paints what is seen now, out of turn. Whoever has taken over the painting (the effects of the camera, a pass of the game: `useFrame` with a priority) does it, as in any other frame,
 * with no time gone by.
 */
export function paintGame(state: RootState): void {
  const { gl, scene, camera, internal } = state;
  if (internal.priority === 0) { gl.render(scene, camera); return; }
  for (const { ref, priority, store } of internal.subscribers) if (priority > 0) ref.current(store.getState(), 0);
}

/** R3F state of the mounted viewport of each game. It is asked for each time: a scene can bring another camera. */
const canvases = scoped<(() => RootState) | null>(() => null);

/**
 * Inside the `<Canvas>`: it registers it for `captureGameImage` and, while paused, paints the stopped frame again if the size changes (resizing a
 * canvas clears it, and while stopped there is no loop to paint it).
 */
export function GameCanvasControl() {
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const paused = usePauseStore((s) => s.paused);
  useEffect(() => {
    canvases.set(get);
    return () => {
      if (canvases.get() === get) canvases.set(null);
      disposeSpriteTextures();
    };
  }, [get]);
  useEffect(() => {
    if (!paused) return;
    const frame = requestAnimationFrame(() => { paintGame(get()); });
    return () => cancelAnimationFrame(frame);
  }, [paused, size, dpr, get]);
  return null;
}

/** The canvas already measures what its space does: on a change of size the room takes a few frames. Without a canvas or a space, yes. */
export function gameCanvasFits(): boolean {
  const canvas = canvases.get()?.().gl.domElement, space = canvas?.parentElement?.parentElement;
  return !canvas || !space?.clientWidth || (Math.abs(canvas.clientWidth - space.clientWidth) < 2 && Math.abs(canvas.clientHeight - space.clientHeight) < 2);
}
/** What the canvas takes up on the screen. */
export const gameCanvasRect = () => canvases.get()?.().gl.domElement.getBoundingClientRect() ?? null;

/** Copies what is seen now into `target` (at its real size). Returns whether it could. */
export function copyGameFrame(target: HTMLCanvasElement): boolean {
  const current = canvases.get()?.();
  if (!current) return false;
  const { gl } = current;
  const source = gl.domElement, ctx = target.getContext("2d");
  if (!ctx || !source.width || !source.height) return false;
  target.width = source.width;
  target.height = source.height;
  paintGame(current);
  ctx.drawImage(source, 0, 0);
  return true;
}

export interface CaptureGameImageOptions {
  /** Width in pixels; the height keeps the proportions of the canvas. 160 by default. */
  width?: number;
  /** `image/jpeg` by default, at quality 0.7: a few KB. */
  type?: string;
  quality?: number;
}

/** Picture of what is seen in the game (without the HTML interface), as a `data:` URL: the thumbnail of a saved game. */
export function captureGameImage({ width = 160, type = "image/jpeg", quality = 0.7 }: CaptureGameImageOptions = {}): string | null {
  const current = canvases.get()?.();
  if (!current) return null;
  const { gl, scene, camera } = current;
  const source = gl.domElement;
  if (!source.width || !source.height) return null;
  try {
    // The canvas does not keep its drawing between frames: it is painted and copied at the same instant.
    gl.render(scene, camera);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = Math.max(1, Math.round((width * source.height) / source.width));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(type, quality);
  } catch {
    return null;
  }
}
