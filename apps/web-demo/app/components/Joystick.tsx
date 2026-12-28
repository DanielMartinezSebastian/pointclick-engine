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

/** Un toque que no mueve el joystick: lo más que dura el dedo quieto antes de ser una pulsación larga, y lo que puede temblar. */
const HOLD_MS = 400, STILL_PX = 10;

/**
 * El joystick no tapa lo que tiene debajo: tocarlo sin moverlo, con algo de la escena ahí, es tocar eso. Mantenido, el botón derecho.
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
 * Joystick virtual estático usando nipplejs (importado dinámicamente para
 * evitar que nipplejs acceda a `window` durante SSR).
 *
 * Convención de ejes:
 *   nipplejs vector.x  > 0  → derecha  → gameX = +1 (east)
 *   nipplejs vector.y  > 0  → arriba   → gameZ = -1 (north, lejos de cámara)
 *   nipplejs vector.y  < 0  → abajo    → gameZ = +1 (south, hacia cámara)
 */
export default function Joystick({ floating = true, centered = false }: {
  floating?: boolean;
  /**
   * Base en el centro de su zona: el host ajusta la zona (su contenedor) al tamaño de la base, y el joystick solo
   * responde sobre ella, no en un área mayor que tape lo que haya debajo.
   */
  centered?: boolean;
} = {}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<JoystickManager | null>(null);

  // window está garantizado: este componente solo se monta en cliente
  // gracias al dynamic import con ssr:false en GameTouchCanvas.
  // Solo `pointer: coarse` identifica dispositivos táctiles reales;
  // `maxTouchPoints > 0` puede ser true en Windows/Chrome con ratón.
  const [isTouchDevice] = useState(
    () => browserEnvironmentAdapter.matchMedia("(pointer: coarse)").matches,
  );

  useTouchThrough(containerRef, isTouchDevice);

  useEffect(() => {
    if (!isTouchDevice) return;
    const el = containerRef.current;
    if (!el) return;

    let cancelled = false;

    // Importación dinámica: nipplejs accede a `window` en module load,
    // por lo que no se puede importar estáticamente en un entorno SSR.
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

      // trigger() llama al handler con { type, target, data: JoystickEventData }
      // JoystickEventData.vector: { x, y } normalizados en [-1, 1]
      manager.on("move", (evt: JoystickMoveEvent) => {
        const vector = evt?.data?.vector;
        if (!vector) return;
        // nipplejs y positivo = pantalla arriba = norte en el juego = z negativo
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

  // Nada que renderizar si no es un dispositivo táctil
  if (!isTouchDevice) return null;

  return (
    <>
    {/* Ademas del fijo: una pulsacion larga sobre el juego lo saca bajo el dedo (salvo si el juego la usa, `floating`). */}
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
        // Evita que el navegador intercepte los toques del joystick
        touchAction: "none",
      }}
    />
    </>
  );
}
