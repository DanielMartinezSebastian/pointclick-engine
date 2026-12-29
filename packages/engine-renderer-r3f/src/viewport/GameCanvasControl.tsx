import { scoped } from "@pointclick-engine/engine-core/advanced";
import { useThree, type RootState } from "@react-three/fiber";
import { usePauseStore } from "@pointclick-engine/engine-core";
import { useEffect } from "../game";

import { disposeSpriteTextures } from "../sprite/characterTextures";

/** Estado de R3F del visor montado de cada juego. */
const canvases = scoped<RootState | null>(() => null);

/**
 * Dentro del `<Canvas>`: lo registra para `captureGameImage` y, en pausa, vuelve a pintar el fotograma detenido si
 * cambia el tamaño (redimensionar un canvas lo borra, y parado no hay bucle que lo pinte).
 */
export function GameCanvasControl() {
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const paused = usePauseStore((s) => s.paused);
  useEffect(() => {
    const state = get();
    canvases.set(state);
    return () => {
      if (canvases.get() === state) canvases.set(null);
      disposeSpriteTextures();
    };
  }, [get]);
  useEffect(() => {
    if (!paused) return;
    const frame = requestAnimationFrame(() => { const { gl, scene, camera } = get(); gl.render(scene, camera); });
    return () => cancelAnimationFrame(frame);
  }, [paused, size, dpr, get]);
  return null;
}

/** El lienzo ya mide lo que su hueco: al cambiar de tamaño la sala tarda unos fotogramas. Sin lienzo o sin hueco, sí. */
export function gameCanvasFits(): boolean {
  const canvas = canvases.get()?.gl.domElement, space = canvas?.parentElement?.parentElement;
  return !canvas || !space?.clientWidth || (Math.abs(canvas.clientWidth - space.clientWidth) < 2 && Math.abs(canvas.clientHeight - space.clientHeight) < 2);
}
/** Lo que ocupa el lienzo en pantalla. */
export const gameCanvasRect = () => canvases.get()?.gl.domElement.getBoundingClientRect() ?? null;

/** Copia lo que se ve ahora en `target` (con su tamaño real). Devuelve si ha podido. */
export function copyGameFrame(target: HTMLCanvasElement): boolean {
  const current = canvases.get();
  if (!current) return false;
  const { gl, scene, camera } = current;
  const source = gl.domElement, ctx = target.getContext("2d");
  if (!ctx || !source.width || !source.height) return false;
  target.width = source.width;
  target.height = source.height;
  gl.render(scene, camera);
  ctx.drawImage(source, 0, 0);
  return true;
}

export interface CaptureGameImageOptions {
  /** Ancho en píxeles; el alto guarda la proporción del canvas. Por defecto, 160. */
  width?: number;
  /** Por defecto `image/jpeg`, a calidad 0,7: unos pocos KB. */
  type?: string;
  quality?: number;
}

/** Imagen de lo que se ve en el juego (sin la interfaz HTML), como `data:` URL: la miniatura de una partida. */
export function captureGameImage({ width = 160, type = "image/jpeg", quality = 0.7 }: CaptureGameImageOptions = {}): string | null {
  const current = canvases.get();
  if (!current) return null;
  const { gl, scene, camera } = current;
  const source = gl.domElement;
  if (!source.width || !source.height) return null;
  try {
    // El canvas no conserva su dibujo entre fotogramas: se pinta y se copia en el mismo instante.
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
