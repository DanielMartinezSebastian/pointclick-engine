"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { exceedsSlop, FLOATING_JOYSTICK, floatingAxes } from "../lib/floatingJoystick";
import { useMobileInputStore } from "../store/mobileInputStore";

type Shown = { x: number; y: number; knob: [number, number] };

const BASE_PX = FLOATING_JOYSTICK.radiusPx * 2 + 24;
const KNOB_PX = 48;

/**
 * Joystick that shows up under the finger with a long press on the game (see `floatingJoystick.ts`). It only listens to touches that start on the
 * canvas: the inventory, its drags and the fixed joystick do not come through here. It writes to the same store as the fixed one.
 */
export default function FloatingJoystick() {
  const [shown, setShown] = useState<Shown | null>(null);
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    timer: ReturnType<typeof setTimeout> | null;
    active: boolean;
  } | null>(null);

  useEffect(() => {
    const clear = () => {
      const g = gesture.current;
      if (g?.timer) clearTimeout(g.timer);
      gesture.current = null;
    };
    const finish = () => {
      if (gesture.current?.active) {
        useMobileInputStore.getState().deactivate();
        setShown(null);
      }
      clear();
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !(e.target instanceof HTMLCanvasElement)) return;
      // A second finger (or the fixed joystick in use) does not open another.
      if (gesture.current || useMobileInputStore.getState().active) return;
      const g = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: null as ReturnType<typeof setTimeout> | null, active: false };
      g.timer = setTimeout(() => {
        g.timer = null;
        g.active = true;
        // The press may have opened the verb menu of a hotspot: it is closed (Escape).
        const focused = document.activeElement;
        if (focused instanceof HTMLElement && focused.closest('[role="menu"]')) {
          focused.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        }
        // Stops the walk the touch may have started: the joystick rules from now on.
        useMobileInputStore.getState().setAxes(0, 0);
        setShown({ x: g.x, y: g.y, knob: [0, 0] });
      }, FLOATING_JOYSTICK.holdMs);
      gesture.current = g;
    };

    const onMove = (e: PointerEvent) => {
      const g = gesture.current;
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (!g.active) {
        // It moves too soon: it is a normal drag, not a joystick.
        if (exceedsSlop(dx, dy)) clear();
        return;
      }
      e.stopPropagation();
      const axes = floatingAxes(dx, dy);
      if (axes.active) useMobileInputStore.getState().setAxes(axes.x, axes.z);
      else useMobileInputStore.getState().setAxes(0, 0);
      setShown({ x: g.x, y: g.y, knob: axes.knob });
    };

    const onUp = (e: PointerEvent) => {
      const g = gesture.current;
      if (!g || e.pointerId !== g.id) return;
      // With the joystick active, letting go is not a tap: it does not reach the game (neither hotspot nor floor).
      if (g.active) e.stopPropagation();
      finish();
    };

    // The click that follows a long press must not reach the game either.
    let swallowClick = false;
    const onUpCapture = (e: PointerEvent) => {
      if (gesture.current?.active && e.pointerId === gesture.current.id) swallowClick = true;
      onUp(e);
    };
    const onClick = (e: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.stopPropagation();
      e.preventDefault();
    };
    // Without the browser's context menu on holding the finger down on the game.
    const onContextMenu = (e: Event) => {
      if (e.target instanceof HTMLCanvasElement && (gesture.current || swallowClick)) e.preventDefault();
    };

    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUpCapture, true);
    window.addEventListener("pointercancel", onUpCapture, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("contextmenu", onContextMenu, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUpCapture, true);
      window.removeEventListener("pointercancel", onUpCapture, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("contextmenu", onContextMenu, true);
      finish();
    };
  }, []);

  if (!shown) return null;
  // In a portal: the container of the fixed joystick has size and position styles for its children.
  return createPortal(
    <div
      data-testid="floating-joystick"
      aria-hidden
      style={{
        position: "fixed",
        left: shown.x - BASE_PX / 2,
        top: shown.y - BASE_PX / 2,
        width: BASE_PX,
        height: BASE_PX,
        borderRadius: "50%",
        border: "2px solid #8ce3ff88",
        background: "radial-gradient(circle at 35% 35%, rgb(132 230 255 / 24%) 0%, rgb(10 29 45 / 45%) 70%)",
        boxShadow: "0 0 0 4px rgb(4 11 18 / 45%)",
        pointerEvents: "none",
        zIndex: 120,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: BASE_PX / 2 - KNOB_PX / 2 + shown.knob[0],
          top: BASE_PX / 2 - KNOB_PX / 2 + shown.knob[1],
          width: KNOB_PX,
          height: KNOB_PX,
          borderRadius: "50%",
          background: "linear-gradient(#e8f7ff, #2a84af)",
          boxShadow: "0 0 0 3px rgb(10 29 45 / 60%), 0 6px 18px rgb(0 0 0 / 28%)",
        }}
      />
    </div>,
    document.body,
  );
}
