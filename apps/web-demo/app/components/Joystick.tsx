"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { browserEnvironmentAdapter } from "../lib/platform-web";
import FloatingJoystick from "./FloatingJoystick";
import { aimAtScene } from "@pointclick-engine/engine-renderer-r3f";
import { useMobileInputStore } from "../store/mobileInputStore";

type JoystickMoveEvent = {
  data?: {
    vector?: {
      x: number;
      y: number;
    };
  };
};

type JoystickManager = {
  on: (eventName: string, handler: (event: JoystickMoveEvent) => void) => void;
  destroy: () => void;
};

/** A touch that does not move the joystick: how long the finger can stay still before it is a long press, and how much it can tremble. */
const HOLD_MS = 400, STILL_PX = 10;

/**
 * The joystick does not cover what is underneath: touching it without moving it, with something of the scene there, is touching that. Held down, the
 * right button.
 */
function useTouchThrough(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let press: { id: number; x: number; y: number; at: number; still: boolean } | null = null;
    const onDown = (e: PointerEvent) => { if (e.pointerType === "touch" && !press && ref.current?.contains(e.target as Node)) press = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), still: true }; };
    const onMove = (e: PointerEvent) => { if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > STILL_PX) press.still = false; };
    const onUp = (e: PointerEvent) => {
      if (press?.id !== e.pointerId) return;
      const { x, y, at, still } = press, canvas = document.elementsFromPoint(x, y).find((element) => element instanceof HTMLCanvasElement), aimed = canvas ? aimAtScene(x, y, canvas) : null;
      press = null;
      if (!still || !canvas || !aimed || e.type === "pointercancel") return;
      const button = performance.now() - at >= HOLD_MS ? 2 : 0;
      const init = { bubbles: true, cancelable: true, composed: true, clientX: aimed.x, clientY: aimed.y, pointerId: e.pointerId, pointerType: "mouse", isPrimary: true };
      canvas.dispatchEvent(new PointerEvent("pointermove", init));
      canvas.dispatchEvent(new PointerEvent("pointerdown", { ...init, button, buttons: button || 1 }));
      canvas.dispatchEvent(new PointerEvent("pointerup", { ...init, button }));
      canvas.dispatchEvent(new MouseEvent(button ? "contextmenu" : "click", { ...init, button }));
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onUp, true);
    return () => { window.removeEventListener("pointerdown", onDown, true); window.removeEventListener("pointermove", onMove, true); window.removeEventListener("pointerup", onUp, true); window.removeEventListener("pointercancel", onUp, true); };
  }, [ref, enabled]);
}

/**
 * Static virtual joystick with nipplejs (imported dynamically so that nipplejs does not touch `window` during SSR).
 *
 * Axes:
 * nipplejs vector.x  > 0  → right → gameX = +1 (east)
 * nipplejs vector.y  > 0  → up    → gameZ = -1 (north, away from the camera)
 * nipplejs vector.y  < 0  → down  → gameZ = +1 (south, towards the camera)
 */
export default function Joystick({ floating = true, centered = false }: {
  floating?: boolean;
  /**
   * Its base is in the middle of its area: the host fits the area (its container) to the size of the base, and the joystick only answers on it, not
   * on a bigger area that covers what is underneath.
   */
  centered?: boolean;
} = {}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<JoystickManager | null>(null);

  // window is guaranteed: this component only mounts on the client thanks to the dynamic import with ssr:false in GameTouchCanvas. Only `pointer:
  // coarse` tells real touch devices; `maxTouchPoints > 0` can be true on Windows/Chrome with a mouse.
  const [isTouchDevice] = useState(
    () => browserEnvironmentAdapter.matchMedia("(pointer: coarse)").matches,
  );

  useTouchThrough(containerRef, isTouchDevice);

  useEffect(() => {
    if (!isTouchDevice) return;
    const el = containerRef.current;
    if (!el) return;

    let cancelled = false;

    // Dynamic import: nipplejs touches `window` when the module loads, so it cannot be imported statically with SSR.
    void import("nipplejs").then(({ create }) => {
      if (cancelled || !containerRef.current) return;

      const manager = create({
        zone: containerRef.current,
        mode: "static",
        position: centered ? { left: "50%", top: "50%" } : { right: "20%", bottom: "20%" },
        color: "#84e6ff",
        size: 72,
        restJoystick: true,
        threshold: 0.08,
      });

      managerRef.current = manager as unknown as JoystickManager;

      const baseElement = containerRef.current.querySelector(".nipple .back");
      const nippleElement = containerRef.current.querySelector(".nipple .front");
      const nippleRoot = containerRef.current.querySelector(".nipple");

      if (baseElement instanceof HTMLElement) {
        baseElement.style.background = "radial-gradient(circle at 35% 35%, rgb(132 230 255 / 24%) 0%, rgb(10 29 45 / 10%) 45%, rgb(4 11 18 / 0%) 72%)";
        baseElement.style.border = "3px solid rgb(140 227 255 / 34%)";
        baseElement.style.boxShadow = "inset 0 0 0 2px rgb(255 255 255 / 8%), 0 0 0 4px rgb(4 11 18 / 55%)";
      }

      if (nippleElement instanceof HTMLElement) {
        nippleElement.style.background = "linear-gradient(180deg, rgb(255 255 255 / 88%) 0%, rgb(132 230 255 / 78%) 45%, rgb(42 132 175 / 100%) 100%)";
        nippleElement.style.border = "3px solid rgb(255 255 255 / 24%)";
        nippleElement.style.boxShadow = "0 0 0 3px rgb(10 29 45 / 60%), 0 6px 18px rgb(0 0 0 / 28%)";
      }

      if (nippleRoot instanceof HTMLElement) {
        nippleRoot.style.filter = "drop-shadow(0 0 8px rgb(132 230 255 / 18%))";
      }

      // trigger() calls the handler with { type, target, data: JoystickEventData }
      // JoystickEventData.vector: { x, y } normalised to [-1, 1]
      manager.on("move", (evt: JoystickMoveEvent) => {
        const vector = evt?.data?.vector;
        if (!vector) return;
        // nipplejs positive y = up the screen = north in the game = negative z
        useMobileInputStore.getState().setAxes(vector.x, -vector.y);
      });

      manager.on("end", () => {
        useMobileInputStore.getState().deactivate();
      });
    });

    return () => {
      cancelled = true;
      if (managerRef.current) {
        managerRef.current.destroy();
        managerRef.current = null;
      }
      useMobileInputStore.getState().deactivate();
    };
  }, [isTouchDevice, centered]);

  // Nothing to render if it is not a touch device
  if (!isTouchDevice) return null;

  return (
    <>
    {/* Besides the fixed one: a long press on the game brings it up under the finger (unless the game uses the press, `floating`). */}
    {floating && <FloatingJoystick />}
    <div
      ref={containerRef}
      style={{
        position: "fixed",
        bottom: "42px",
        right: "34px",
        width: "144px",
        height: "144px",
        zIndex: 100,
        // Keeps the browser from taking the touches of the joystick
        touchAction: "none",
      }}
    />
    </>
  );
}
