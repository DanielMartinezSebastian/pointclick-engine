import type { SceneOverlay } from "@pointclick-engine/engine-core";

/** Un reloj por montaje de escena; nunca depende de flags ni de renders React. */
export function overlayFrame(overlay: SceneOverlay, elapsedMs: number, reducedMotion = false): string {
  const clip = overlay.animation;
  if (reducedMotion || !clip?.frames.length || !Number.isFinite(clip.fps) || clip.fps <= 0) return overlay.image;
  return clip.frames[Math.floor(Math.max(0, elapsedMs) * clip.fps / 1000) % clip.frames.length]!;
}

export function overlayOpacity(overlay: SceneOverlay, elapsedMs: number, reducedMotion = false): number {
  const pulse = overlay.pulse;
  if (!pulse) return 1;
  if (reducedMotion) return (pulse.min + pulse.max) / 2;
  return pulse.min + (pulse.max - pulse.min) * (0.5 - 0.5 * Math.cos(elapsedMs * Math.PI * 2 / pulse.periodMs));
}

export function overlayPlacement(rect: SceneOverlay["rect"], width: number, height: number) {
  const [x, y, w, h] = rect ?? [0, 0, 1, 1];
  return { x: (x + w / 2 - 0.5) * width, y: (0.5 - y - h / 2) * height, width: w * width, height: h * height };
}
