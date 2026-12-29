"use client";

import { useCallback, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { useEffect } from "../game";

import { useTouchMouseButtons, type PinchStep, type TouchMouseButtons } from "../adapters/useTouchMouseButtons";
import { createPixelCamera, type PixelCamera, type PixelCameraOptions, type PixelCameraTarget, type PixelCameraView } from "./pixelCamera";

export interface PixelStageOptions extends Omit<PixelCameraOptions, "grid"> {
  /** Columns and rows of the room, in pixels of the game. */
  grid: [number, number];
  /** What a pixel of the game measures in the art (CSS px of the room without scaling). */
  pixel: [number, number];
  /** Before measuring the space, on every frame. If it returns `false`, that frame is left alone: React has not changed room yet. */
  before?: (now: number) => boolean | void;
  /** Who to follow on this frame, given what is seen now. With nobody, the camera stays where it is. */
  follow: (now: number, view: PixelCameraView | null) => PixelCameraTarget | undefined;
  /** What is left in sight, on every frame: to place texts and controls. */
  onView?: (view: PixelCameraView, space: { width: number; height: number; dpr: number }) => void;
  /** Starting zoom (1 covers the space, 0 shows the whole room). When it changes, it goes there. */
  zoom?: number;
  /** The wheel zooms in and out towards the pointer; the pinch of a touchpad does too. */
  wheel?: boolean;
  /** The gestures (`useTouchMouseButtons`): the window brings the drag and the pinch. `pinch: false` leaves only the drag. */
  touch?: Omit<NonNullable<Parameters<typeof useTouchMouseButtons>[1]>, "onDrag" | "onPinch"> & { pinch?: boolean };
  /** Where they are touched, if it is not the whole space. */
  touchRef?: RefObject<HTMLElement | null>;
  /** The view has been moved or zoomed by hand. */
  onMove?: () => void;
}

export interface PixelStage<Fit extends HTMLElement = HTMLDivElement, Room extends HTMLElement = HTMLDivElement> {
  /** The space there is for the game. It may have padding: it does not count. */
  fitRef: RefObject<Fit | null>;
  /** Optional: an element that will measure what is seen, to hang a frame from. Whoever puts it there centres it. */
  windowRef: RefObject<HTMLDivElement | null>;
  /** The room, with `roomStyle` and everything of its own inside (the game, the texts). It has to be able to leave its parent, which cuts it. */
  roomRef: RefObject<Room | null>;
  roomStyle: CSSProperties;
  camera: PixelCamera;
  /** A pixel of the game on the screen (CSS px). It changes when a gesture ends, not at every step. */
  pixel: [number, number];
  /** Long press under way. */
  press: TouchMouseButtons["press"];
}

/**
 * How much each pixel of wheel zooms (the pinch of a touchpad arrives as a wheel with Ctrl and turns much less), and what part of what is pending is
 * done on each frame.
 */
const WHEEL = 0.0016, WHEEL_PINCH = 0.01, WHEEL_EASE = 0.3, WHEEL_LINE_PX = 33, WHEEL_REST = 0.002;

/**
 * The window of a pixel art room: it fits it in its space, follows someone, and moves with the fingers, the mouse and the wheel.
 *
 * The room always measures the same (`roomStyle`) and is scaled whole with `transform`. If the canvas changed size with the zoom it would be cleared
 * and painted a frame late, and the picture would jump. Size and position are written together, once per frame, without going through React.
 */
export function usePixelStage<Fit extends HTMLElement = HTMLDivElement, Room extends HTMLElement = HTMLDivElement>(options: PixelStageOptions): PixelStage<Fit, Room> {
  const { grid: [columns, rows], pixel: [pixelWidth, pixelHeight], maxZoom, holdMs, smoothing, deadZone, zoom, wheel = false, touch: { pinch = true, ...touch } = {}, touchRef } = options;
  const fitRef = useRef<Fit>(null), windowRef = useRef<HTMLDivElement>(null), roomRef = useRef<Room>(null), latest = useRef(options), turn = useRef({ left: 0, x: 0, y: 0 }), padding = useRef({ left: 0, top: 0, x: 0, y: 0 });
  latest.current = options;
  const camera = useMemo(() => createPixelCamera({ grid: [columns, rows], maxZoom, holdMs, smoothing, deadZone }), [columns, rows, maxZoom, holdMs, smoothing, deadZone]);
  const [pixel, setPixel] = useState<[number, number]>([0, 0]);

  /** From the screen to the space, without its padding. */
  const inside = useCallback((x: number, y: number) => { const box = fitRef.current!.getBoundingClientRect(); return { x: x - box.left - padding.current.left, y: y - box.top - padding.current.top }; }, []);
  const onDrag = useCallback((dx: number, dy: number) => { camera.drag(dx, dy, performance.now()); latest.current.onMove?.(); }, [camera]);
  const onPinch = useCallback((step: PinchStep) => { if (!fitRef.current) return; camera.pinch({ ...step, ...inside(step.x, step.y) }, performance.now()); latest.current.onMove?.(); }, [camera, inside]);
  const { press } = useTouchMouseButtons(touchRef ?? fitRef, { ...touch, onDrag, onPinch: pinch ? onPinch : undefined });

  useEffect(() => { if (zoom !== undefined) camera.setZoom(zoom); }, [camera, zoom]);
  useEffect(() => {
    const fit = fitRef.current;
    if (!fit || !wheel) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault(); // nor the zoom of the page
      const turned = e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE_PX : 1);
      turn.current = { left: turn.current.left - turned * (e.ctrlKey ? WHEEL_PINCH : WHEEL), ...inside(e.clientX, e.clientY) };
      latest.current.onMove?.();
    };
    fit.addEventListener("wheel", onWheel, { passive: false });
    return () => { fit.removeEventListener("wheel", onWheel); turn.current.left = 0; };
  }, [wheel, inside]);

  useEffect(() => {
    const fit = fitRef.current;
    if (!fit) return;
    const measure = () => { const s = getComputedStyle(fit), of = (v: string) => parseFloat(v) || 0; padding.current = { left: of(s.paddingLeft), top: of(s.paddingTop), x: of(s.paddingLeft) + of(s.paddingRight), y: of(s.paddingTop) + of(s.paddingBottom) }; };
    const watch = new ResizeObserver(measure);
    watch.observe(fit);
    measure();
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    let frame = 0, painted = "", settled = "";
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const fit = fitRef.current, room = roomRef.current, { before, follow, onView } = latest.current;
      if (!fit || !room || before?.(now) === false) return;
      const box = fit.getBoundingClientRect(), width = box.width - padding.current.x, height = box.height - padding.current.y, dpr = window.devicePixelRatio || 1;
      camera.resize([columns * pixelWidth, rows * pixelHeight], [width, height], dpr);
      const { left, x, y } = turn.current;
      if (left) { const step = Math.abs(left) < WHEEL_REST ? left : left * WHEEL_EASE; turn.current.left -= step; camera.pinch({ scale: Math.exp(step), x, y, dx: 0, dy: 0 }, now); }
      camera.update(now, follow(now, camera.view()));
      const view = camera.view();
      if (!view) return;
      const frameOf = windowRef.current;
      // Without a window of its own, a room smaller than the space goes in the middle.
      const device = (value: number) => Math.round(value * dpr) / dpr, moved = frameOf ? view.transform : `translate(${-device(view.x * view.pixel[0] - (width - view.width) / 2)}px, ${-device(view.y * view.pixel[1] - (height - view.height) / 2)}px) scale(${view.scale})`;
      const next = `${view.width} ${view.height} ${moved}`;
      if (next !== painted) {
        painted = next;
        if (frameOf) { frameOf.style.width = `${view.width}px`; frameOf.style.height = `${view.height}px`; }
        room.style.transform = moved;
      }
      const size = view.pixel.join();
      if (size !== settled && !camera.pinching(now)) { settled = size; setPixel(view.pixel); }
      onView?.(view, { width, height, dpr });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [camera, columns, rows, pixelWidth, pixelHeight]);

  const roomStyle = useMemo<CSSProperties>(() => ({ width: columns * pixelWidth, height: rows * pixelHeight, transformOrigin: "0 0" }), [columns, rows, pixelWidth, pixelHeight]);
  return { fitRef, windowRef, roomRef, roomStyle, camera, pixel, press };
}
